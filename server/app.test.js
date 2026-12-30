// @vitest-environment node
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { config } from './config.js'
import { createApp } from './app.js'

const json = { 'Content-Type': 'application/json' }
const realFetch = globalThis.fetch

// Every test runs against both storage drivers
for (const driver of ['sqlite', 'json']) {
  describe('backend (' + driver + ')', () => {
    let server, base, dir

    async function start(env = {}) {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'))
      fs.writeFileSync(path.join(dir, 'index.html'), '<h1>home</h1>')
      fs.writeFileSync(path.join(dir, '404.html'), '<h1>missing</h1>')
      const app = await createApp({ dist: dir, dbFile: path.join(dir, 'test.db'), env: { DB_DRIVER: driver, ADMIN_PASSWORD: 'secret-pass', SESSION_SECRET: 'test-secret', STRIPE_SECRET_KEY: 'sk_test', STRIPE_WEBHOOK_SECRET: 'whsec_test', ...env } })
      await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
      base = 'http://127.0.0.1:' + server.address().port
    }
    const stop = async () => { vi.unstubAllGlobals(); await new Promise(resolve => server.close(resolve)); fs.rmSync(dir, { recursive: true, force: true }) }
    beforeEach(() => start())
    afterEach(stop)

    const post = (url, body, headers = json) => fetch(base + url, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) })
    const login = async () => (await (await post('/api/admin/login', { password: 'secret-pass' })).json()).token
    const asAdmin = token => ({ ...json, Authorization: 'Bearer ' + token })

    it('serves the site, a 404 page and JSON errors for unknown API paths', async () => {
      expect(await (await fetch(base + '/')).text()).toContain('home')
      const missing = await fetch(base + '/nope')
      expect(missing.status).toBe(config.routing === 'hash' ? 200 : 404)
      const api = await fetch(base + '/api/nope')
      expect(api.status).toBe(404)
      expect((await api.json()).error).toBeTruthy()
      expect((await (await fetch(base + '/api/health')).json()).ok).toBe(true)
    })

    it('stores form submissions, ignores bots and rejects empty or invalid bodies', async () => {
      expect((await post('/api/forms/contact', { name: 'Ann', email: 'ann@example.com', message: 'Hello', form: 'x' })).status).toBe(200)
      expect((await post('/api/forms/contact', { name: 'bot', _gotcha: 'filled' })).status).toBe(200)
      expect((await post('/api/forms/contact', {})).status).toBe(400)
      expect((await post('/api/forms/contact', 'not json')).status).toBe(400)
      const form = await post('/api/forms/booking', 'name=Bob&guests=4', { 'Content-Type': 'application/x-www-form-urlencoded' })
      expect(form.status).toBe(200)
      const { submissions } = await (await fetch(base + '/api/admin/data', { headers: asAdmin(await login()) })).json()
      expect(submissions.length).toBe(2)
      expect(submissions.map(s => s.form).sort()).toEqual(['booking', 'contact'])
      expect(submissions.find(s => s.form === 'contact').data).toEqual({ name: 'Ann', email: 'ann@example.com', message: 'Hello' })
    })

    it('keeps one subscriber per email address', async () => {
      await post('/api/forms/newsletter', { email: 'Reader@Example.com' })
      await post('/api/forms/newsletter', { email: 'reader@example.com' })
      const data = await (await fetch(base + '/api/admin/data', { headers: asAdmin(await login()) })).json()
      expect(data.subscribers.map(s => s.email)).toEqual(['reader@example.com'])
      expect(data.submissions.length).toBe(2)
    })

    it('limits how often one visitor can post', async () => {
      const codes = []
      for (let i = 0; i < 35; i++) codes.push((await post('/api/forms/contact', { message: 'spam ' + i })).status)
      expect(codes.filter(c => c === 429).length).toBeGreaterThan(0)
      expect(codes[0]).toBe(200)
    })

    it('protects the admin: disabled without a password, wrong password, token required', async () => {
      expect((await fetch(base + '/api/admin/data')).status).toBe(401)
      expect((await fetch(base + '/api/admin/data', { headers: { Authorization: 'Bearer forged.token' } })).status).toBe(401)
      expect((await post('/api/admin/login', { password: 'wrong' })).status).toBe(401)
      expect(await login()).toContain('.')
      expect((await fetch(base + '/admin')).status).toBe(200)
      await stop(); await start({ ADMIN_PASSWORD: '' })
      expect((await post('/api/admin/login', { password: '' })).status).toBe(503)
    })

    it('lets the admin delete entries and download a safe CSV', async () => {
      await post('/api/forms/contact', { name: '=HYPERLINK("http://evil")', message: 'a "quoted" line' })
      const headers = asAdmin(await login())
      const csv = await (await fetch(base + '/api/admin/export/submissions', { headers })).text()
      expect(csv.split('\n')[0]).toContain('"id","form","date"')
      expect(csv).toContain("\"'=HYPERLINK(")
      expect(csv).toContain('a ""quoted"" line')
      const { submissions } = await (await fetch(base + '/api/admin/data', { headers })).json()
      expect((await (await fetch(base + '/api/admin/submissions/' + submissions[0].id, { method: 'DELETE', headers })).json()).ok).toBe(true)
      expect((await (await fetch(base + '/api/admin/data', { headers })).json()).submissions.length).toBe(0)
      expect((await fetch(base + '/api/admin/export/unknown', { headers })).status).toBe(404)
    })

    it('sends a notification to the webhook when a message arrives', async () => {
      await stop(); await start({ NOTIFY_WEBHOOK_URL: 'https://hooks.example/test' })
      const calls = []
      vi.stubGlobal('fetch', async (url, init) => { if (String(url).startsWith('https://hooks.example')) { calls.push(JSON.parse(init.body)); return new Response('ok') } return realFetch(url, init) })
      await post('/api/forms/contact', { name: 'Ann', message: 'Hi' })
      await vi.waitFor(() => expect(calls.length).toBe(1))
      expect(calls[0].title).toContain('contact')
      expect(calls[0].lines).toContain('name: Ann')
    })

    if (config.catalog.length) {
      const product = config.catalog[0]
      const cents = Math.round(product.price * 100)

      it('creates orders with server-side prices and clamps quantities', async () => {
        const stripeBodies = []
        vi.stubGlobal('fetch', async (url, init) => {
          if (String(url).startsWith('https://api.stripe.com')) { stripeBodies.push(new URLSearchParams(init.body)); return new Response(JSON.stringify({ id: 'cs_test_1', url: 'https://checkout.stripe.com/pay/cs_test_1' })) }
          return realFetch(url, init)
        })
        const res = await post('/api/checkout', { items: [{ id: product.id, qty: 500, price: 1 }, { id: 'unknown-id', qty: 1 }], customer: { name: 'Ann', email: 'ann@example.com' } })
        expect(res.status).toBe(200)
        const body = await res.json()
        const { orders } = await (await fetch(base + '/api/admin/data', { headers: asAdmin(await login()) })).json()
        expect(orders.length).toBe(1)
        expect(orders[0].items).toEqual([{ id: product.id, title: product.title, price: cents, qty: 99 }])
        expect(orders[0].total).toBe(cents * 99)
        if (config.shopMode === 'stripe') {
          expect(body.url).toContain('checkout.stripe.com')
          expect(stripeBodies[0].get('line_items[0][price_data][unit_amount]')).toBe(String(cents))
          expect(orders[0].status).toBe('pending')
        } else {
          expect(body.ok).toBe(true)
          expect(orders[0].status).toBe('new')
        }
        expect((await post('/api/checkout', { items: [{ id: 'unknown-id', qty: 1 }] })).status).toBe(400)
        expect((await post('/api/checkout', {})).status).toBe(400)
      })

      if (config.shopMode === 'stripe') {
        it('marks an order paid only for a correctly signed Stripe webhook', async () => {
          vi.stubGlobal('fetch', async (url, init) => (String(url).startsWith('https://api.stripe.com') ? new Response(JSON.stringify({ id: 'cs_1', url: 'https://checkout.stripe.com/x' })) : realFetch(url, init)))
          await post('/api/checkout', { items: [{ id: product.id, qty: 1 }] })
          const raw = JSON.stringify({ type: 'checkout.session.completed', data: { object: { client_reference_id: '1', customer_details: { email: 'buyer@example.com' } } } })
          const t = Math.floor(Date.now() / 1000)
          const sign = (secret, stamp = t) => 't=' + stamp + ',v1=' + crypto.createHmac('sha256', secret).update(stamp + '.' + raw).digest('hex')
          const send = signature => post('/api/stripe/webhook', raw, { 'Content-Type': 'application/json', 'Stripe-Signature': signature })
          expect((await send(sign('wrong-secret'))).status).toBe(400)
          expect((await send(sign('whsec_test', t - 3600))).status).toBe(400)
          const status = async () => (await (await fetch(base + '/api/admin/data', { headers: asAdmin(await login()) })).json()).orders[0]
          expect((await status()).status).toBe('pending')
          expect((await send(sign('whsec_test'))).status).toBe(200)
          const order = await status()
          expect(order.status).toBe('paid')
          expect(order.email).toBe('buyer@example.com')
        })
      }
    }
  })
}
