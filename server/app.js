import fs from 'node:fs'
import crypto from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { config } from './config.js'
import { openDb } from './db.js'
import { registerExtras } from './extras.js'
import { registerAuth } from './auth.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const sha = text => crypto.createHash('sha256').update(String(text)).digest()
const safeEqual = (a, b) => crypto.timingSafeEqual(sha(a), sha(b))
const clip = (value, max) => String(value ?? '').slice(0, max)
const STATUSES = ['new', 'pending', 'paid', 'shipped', 'done', 'cancelled', 'failed']
const jsonBody = express.json({ limit: '50kb' })

export async function createApp({ env = process.env, dist = 'dist', dbFile = env.DB_FILE || 'data/site.db' } = {}) {
  const db = await openDb(dbFile, env.DB_DRIVER)
  const app = express()
  app.disable('x-powered-by')
  if (env.TRUST_PROXY) app.set('trust proxy', /^\d+$/.test(env.TRUST_PROXY) ? Number(env.TRUST_PROXY) : env.TRUST_PROXY)
  const secret = env.SESSION_SECRET || crypto.randomBytes(32).toString('hex')

  app.use((_req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' })
    next()
  })

  // Simple per-IP rate limit (use a reverse proxy or a shared store if you run several instances)
  const buckets = new Map()
  const limit = (max, name) => (req, res, next) => {
    if (buckets.size > 5000) buckets.clear()
    const key = name + ':' + req.ip, now = Date.now(), hits = (buckets.get(key) || []).filter(t => now - t < 60000)
    if (hits.length >= max) return res.status(429).json({ error: 'Too many requests, please try again in a minute' })
    hits.push(now); buckets.set(key, hits); next()
  }

  // New messages and orders can be sent to a webhook (Slack, Discord, Zapier, Make) and/or by email through Resend
  async function notify(title, lines) {
    const tasks = []
    if (env.NOTIFY_WEBHOOK_URL) tasks.push(fetch(env.NOTIFY_WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ site: config.siteName, title, lines, text: title + '\n' + lines.join('\n') }) }))
    if (env.RESEND_API_KEY && env.NOTIFY_EMAIL) tasks.push(fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: env.FROM_EMAIL || 'onboarding@resend.dev', to: [env.NOTIFY_EMAIL], subject: '[' + config.siteName + '] ' + title, text: lines.join('\n') }) }))
    if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) tasks.push(fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/sendMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: (title + '\n' + lines.join('\n')).slice(0, 4000) }) }))
    await Promise.allSettled(tasks)
  }

  // Page views per day, and the "coming soon" switch
  const statsFile = env.STATS_FILE || 'stats.json'
  let stats = {}
  try { stats = JSON.parse(fs.readFileSync(statsFile, 'utf8')) } catch { /* first run */ }
  app.use((req, res, next) => {
    const page = req.method === 'GET' && !req.path.startsWith('/api') && req.path !== '/admin' && String(req.headers.accept || '').includes('text/html')
    if (!page) return next()
    if (env.COMING_SOON === '1') return res.status(503).send('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><body style="font-family:system-ui;text-align:center;padding:20vh 20px"><h1>Скоро открытие</h1><p>Сайт готовится. Загляните позже.</p>')
    const day = new Date().toISOString().slice(0, 10)
    stats[day] = (stats[day] || 0) + 1
    fs.writeFile(statsFile, JSON.stringify(stats), () => {})
    next()
  })

  app.get('/api/health', (_req, res) => res.json({ ok: true, site: config.siteName, database: db.driver }))

  // ---- Forms: contact, newsletter, bookings ... every form is stored and can be read in /admin ----
  app.post('/api/forms/:name', limit(30, 'forms'), jsonBody, express.urlencoded({ extended: false, limit: '50kb' }), async (req, res) => {
    const body = req.body
    if (!body || typeof body !== 'object') return res.status(400).json({ error: 'Invalid submission' })
    if (body._gotcha) return res.json({ ok: true })   // honeypot: bots get a fake success
    const data = Object.fromEntries(Object.entries(body).filter(([key]) => key !== '_gotcha' && key !== 'form').slice(0, 40).map(([key, value]) => [clip(key, 60), clip(value, 5000)]))
    if (!Object.keys(data).length) return res.status(400).json({ error: 'Empty submission' })
    const name = clip(req.params.name, 60)
    if (name === 'booking' && (await db.listSubmissions()).some(s => s.form === 'booking' && s.data.date === data.date && s.data.time === data.time && s.data.service === data.service)) return res.status(409).json({ error: 'Это время уже занято' })
    await db.addSubmission(name, data)
    if (name === 'newsletter' && /^\S+@\S+\.\S+$/.test(data.email || '')) await db.addSubscriber(data.email.toLowerCase())
    notify('New message: ' + name, Object.entries(data).map(([key, value]) => key + ': ' + value))
    res.json({ ok: true })
  })

  // ---- Shop: prices always come from the catalog on the server, never from the browser ----
  app.post('/api/checkout', limit(20, 'checkout'), jsonBody, async (req, res) => {
    const { items, customer } = req.body ?? {}
    const lines = []
    let total = 0
    for (const item of Array.isArray(items) ? items : []) {
      const product = config.catalog.find(entry => entry.id === item?.id)
      const qty = Math.min(Math.max(parseInt(item?.qty, 10) || 0, 0), 99)
      if (!product || !qty) continue
      const price = Math.round(product.price * 100)
      lines.push({ id: product.id, title: product.title, price, qty })
      total += price * qty
    }
    if (!lines.length) return res.status(400).json({ error: 'Your cart is empty' })
    const who = { name: clip(customer?.name, 200), email: clip(customer?.email, 200), notes: clip(customer?.notes, 1000) }
    const id = await db.createOrder({ status: 'new', items: lines, total, currency: config.currency, ...who })
    const summary = lines.map(l => l.qty + ' x ' + l.title).join(', ')

    if (config.shopMode === 'stripe') {
      if (!env.STRIPE_SECRET_KEY) { await db.updateOrder(id, { status: 'failed' }); return res.status(500).json({ error: 'STRIPE_SECRET_KEY is not set' }) }
      const origin = env.PUBLIC_URL || req.protocol + '://' + req.get('host')
      const params = new URLSearchParams({ mode: 'payment', success_url: origin + '/?paid=1', cancel_url: origin + '/', client_reference_id: String(id) })
      lines.forEach((line, n) => {
        params.set('line_items[' + n + '][quantity]', String(line.qty))
        params.set('line_items[' + n + '][price_data][currency]', config.currency)
        params.set('line_items[' + n + '][price_data][unit_amount]', String(line.price))
        params.set('line_items[' + n + '][price_data][product_data][name]', line.title)
      })
      try {
        const response = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { Authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'Content-Type': 'application/x-www-form-urlencoded' }, body: params })
        const session = await response.json()
        if (!response.ok || !session.url) throw new Error('stripe ' + response.status)
        await db.updateOrder(id, { status: 'pending', session_id: session.id })
        return res.json({ url: session.url })
      } catch {
        await db.updateOrder(id, { status: 'failed' })
        return res.status(502).json({ error: 'Payment provider error' })
      }
    }
    notify('New order #' + id, [summary, 'Total: ' + (total / 100).toFixed(2) + ' ' + config.currency.toUpperCase(), 'Name: ' + who.name, 'Email: ' + who.email, 'Notes: ' + who.notes])
    res.json({ ok: true, orderId: id })
  })

  // Stripe tells us when a payment went through. The signature proves the call really comes from Stripe.
  app.post('/api/stripe/webhook', express.raw({ type: '*/*', limit: '1mb' }), async (req, res) => {
    if (!env.STRIPE_WEBHOOK_SECRET) return res.status(503).json({ error: 'STRIPE_WEBHOOK_SECRET is not set' })
    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : ''
    const parts = String(req.get('stripe-signature') || '').split(',').map(part => part.split('='))
    const t = parts.find(([k]) => k === 't')?.[1] ?? ''
    const expected = crypto.createHmac('sha256', env.STRIPE_WEBHOOK_SECRET).update(t + '.' + raw).digest('hex')
    const ok = parts.some(([k, v]) => k === 'v1' && v && v.length === expected.length && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(expected)))
    if (!ok || Math.abs(Date.now() / 1000 - Number(t)) > 300) return res.status(400).json({ error: 'Invalid signature' })
    let event
    try { event = JSON.parse(raw) } catch { return res.status(400).json({ error: 'Invalid payload' }) }
    if (event.type === 'checkout.session.completed') {
      const session = event.data?.object ?? {}, id = Number(session.client_reference_id)
      if (id && await db.getOrder(id)) {
        await db.updateOrder(id, { status: 'paid', email: session.customer_details?.email || undefined })
        notify('Order #' + id + ' was paid', ['Email: ' + (session.customer_details?.email ?? '')])
      }
    }
    res.json({ received: true })
  })

  // ---- Admin: /admin. Disabled until ADMIN_PASSWORD is set. ----
  const sign = payload => crypto.createHmac('sha256', secret).update(payload).digest('base64url')
  const makeToken = () => { const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 12 * 3600 * 1000 })).toString('base64url'); return payload + '.' + sign(payload) }
  const validToken = token => {
    const [payload, signature] = String(token).split('.')
    if (!payload || !signature) return false
    const expected = sign(payload)
    if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return false
    try { return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > Date.now() } catch { return false }
  }
  const admin = (req, res, next) => (validToken((req.get('authorization') || '').slice(7)) ? next() : res.status(401).json({ error: 'Sign in required' }))

  registerAuth(app, { env, here, limit, admin })
  registerExtras(app, { env, here, limit, admin, db })
  app.get('/admin', (_req, res) => res.sendFile(path.join(here, 'admin.html')))
  app.post('/api/admin/login', limit(10, 'login'), jsonBody, (req, res) => {
    if (!env.ADMIN_PASSWORD) return res.status(503).json({ error: 'Admin is disabled. Set ADMIN_PASSWORD on the server.' })
    if (!safeEqual(req.body?.password ?? '', env.ADMIN_PASSWORD)) return res.status(401).json({ error: 'Wrong password' })
    res.json({ token: makeToken() })
  })
  app.get('/api/admin/data', admin, async (_req, res) => res.json({ stats, site: config.siteName, currency: config.currency, submissions: await db.listSubmissions(), subscribers: await db.listSubscribers(), orders: await db.listOrders() }))
  app.delete('/api/admin/:kind/:id', admin, async (req, res) => {
    const id = Number(req.params.id), kinds = { submissions: db.deleteSubmission, subscribers: db.deleteSubscriber }
    if (!kinds[req.params.kind]) return res.status(404).json({ error: 'Not found' })
    res.json({ ok: await kinds[req.params.kind](id) })
  })
  app.patch('/api/admin/orders/:id', admin, jsonBody, async (req, res) => {
    if (!STATUSES.includes(req.body?.status)) return res.status(400).json({ error: 'Unknown status' })
    await db.updateOrder(Number(req.params.id), { status: req.body.status })
    res.json({ ok: true })
  })
  const safeCell = value => { const text = String(value ?? ''); return /^[=+\-@]/.test(text) ? "'" + text : text }
  const csv = rows => rows.map(r => r.map(cell => '"' + safeCell(cell).replace(/"/g, '""') + '"').join(',')).join('\n')
  app.get('/api/admin/export/:kind', admin, async (req, res) => {
    let rows
    if (req.params.kind === 'submissions') {
      const list = await db.listSubmissions(), keys = [...new Set(list.flatMap(s => Object.keys(s.data)))]
      rows = [['id', 'form', 'date', ...keys], ...list.map(s => [s.id, s.form, new Date(s.created_at).toISOString(), ...keys.map(k => s.data[k])])]
    } else if (req.params.kind === 'subscribers') {
      rows = [['id', 'email', 'date'], ...(await db.listSubscribers()).map(s => [s.id, s.email, new Date(s.created_at).toISOString()])]
    } else if (req.params.kind === 'orders') {
      rows = [['id', 'status', 'total', 'currency', 'name', 'email', 'items', 'date'], ...(await db.listOrders()).map(o => [o.id, o.status, (o.total / 100).toFixed(2), o.currency, o.name, o.email, o.items.map(i => i.qty + ' x ' + i.title).join('; '), new Date(o.created_at).toISOString()])]
    } else return res.status(404).json({ error: 'Not found' })
    res.type('text/csv').send(csv(rows))
  })

  // ---- The built site ----
  const root = path.resolve(dist)
  app.use(express.static(root, { setHeaders: (res, file) => res.set('Cache-Control', file.endsWith('.html') ? 'no-cache' : file.includes(path.sep + 'assets' + path.sep) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600') }))
  app.use((req, res) => {
    if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' })
    const hash = config.routing === 'hash'
    res.status(hash ? 200 : 404).sendFile(path.join(root, hash ? 'index.html' : '404.html'), error => { if (error && !res.headersSent) res.status(404).type('text').send('Not found') })
  })
  // Express recognises error handlers by their four arguments
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((error, _req, res, _next) => {
    const status = error.status && error.status < 500 ? error.status : 500
    if (status === 500) console.error(error)
    res.status(status).json({ error: status === 500 ? 'Server error' : 'Invalid request' })
  })
  return app
}
