// Accounts, roles and data tables. Stored in data/app.json
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import express from 'express'

const ROLES = ['user', 'manager', 'admin']

export function registerAuth(app, { env, here, limit, admin }) {
  const file = env.APP_DATA_FILE || 'data/app.json'
  let store = { users: [], rows: {} }
  if (fs.existsSync(file)) store = JSON.parse(fs.readFileSync(file, 'utf8'))
  const save = () => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file + '.tmp', JSON.stringify(store)); fs.renameSync(file + '.tmp', file) }
  const schemaFile = path.join(here, 'schema.json')
  const schema = fs.existsSync(schemaFile) ? JSON.parse(fs.readFileSync(schemaFile, 'utf8')) : []
  const secret = env.AUTH_SECRET || crypto.randomBytes(32).toString('hex')
  const siteUrl = (env.SITE_URL || 'http://localhost:' + (env.PORT || 3000)).replace(/\/$/, '')
  const json = express.json({ limit: '1mb' })

  const mac = text => crypto.createHmac('sha256', secret).update(text).digest('base64url')
  const sign = (user, use, hours) => {
    const body = [{ alg: 'HS256', typ: 'JWT' }, { sub: user.id, use, v: user.v, exp: Math.floor(Date.now() / 1000) + hours * 3600 }].map(x => Buffer.from(JSON.stringify(x)).toString('base64url')).join('.')
    return body + '.' + mac(body)
  }
  const verify = (token, use) => {
    const [h, p, s] = String(token || '').split('.')
    if (!s) return null
    const good = Buffer.from(mac(h + '.' + p)), got = Buffer.from(s)
    if (good.length !== got.length || !crypto.timingSafeEqual(good, got)) return null
    const data = JSON.parse(Buffer.from(p, 'base64url').toString())
    if (data.use !== use || data.exp * 1000 < Date.now()) return null
    return store.users.find(u => u.id === data.sub && u.v === data.v) || null
  }
  const scrypt = (password, salt) => crypto.scryptSync(password, salt, 64).toString('hex')
  const setPassword = (user, password) => { user.salt = crypto.randomBytes(16).toString('hex'); user.hash = scrypt(password, user.salt) }
  const goodPassword = p => typeof p === 'string' && p.length >= 8 && p.length <= 200
  const clean = e => String(e || '').trim().toLowerCase().slice(0, 200)
  const view = u => ({ id: u.id, email: u.email, role: u.role, verified: u.verified })
  const current = req => verify((req.get('authorization') || '').slice(7), 'session')
  const session = user => ({ token: sign(user, 'session', 24 * 7), user: view(user) })
  const create = email => { const user = { id: crypto.randomUUID(), email, role: 'user', verified: false, v: 1 }; store.users.push(user); return user }

  async function mail(to, subject, link) {
    if (!env.RESEND_API_KEY) return console.log(subject + ' for ' + to + ': ' + link)
    await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM || 'onboarding@resend.dev', to, subject, text: link }) }).catch(() => {})
  }

  app.get('/account', (_req, res) => res.sendFile(path.join(here, 'account.html')))
  app.get('/api/data.js', (_req, res) => res.sendFile(path.join(here, 'data.js')))
  app.get('/api/auth/config', (_req, res) => res.json({ google: env.GOOGLE_CLIENT_ID || '' }))

  app.post('/api/auth/register', limit(10, 'register'), json, async (req, res) => {
    const email = clean(req.body?.email), password = req.body?.password
    if (!/^\S+@\S+\.\S+$/.test(email) || !goodPassword(password)) return res.status(400).json({ error: 'Нужен email и пароль от 8 символов' })
    if (store.users.some(u => u.email === email)) return res.status(409).json({ error: 'Такой email уже зарегистрирован' })
    const user = create(email)
    setPassword(user, password); save()
    await mail(email, 'Подтвердите email', siteUrl + '/account#verify=' + sign(user, 'verify', 24))
    res.json(session(user))
  })
  app.post('/api/auth/login', limit(10, 'auth-login'), json, (req, res) => {
    const user = store.users.find(u => u.email === clean(req.body?.email)), password = req.body?.password
    if (!user?.hash || !goodPassword(password) || !crypto.timingSafeEqual(Buffer.from(user.hash), Buffer.from(scrypt(password, user.salt)))) return res.status(401).json({ error: 'Неверный email или пароль' })
    res.json(session(user))
  })
  // Ends every session of this account
  app.post('/api/auth/logout', (req, res) => { const user = current(req); if (user) { user.v++; save() } res.json({ ok: true }) })
  app.get('/api/auth/me', (req, res) => { const user = current(req); user ? res.json(view(user)) : res.status(401).json({ error: 'Войдите' }) })
  app.post('/api/auth/verify', limit(20, 'verify'), json, (req, res) => {
    const user = verify(req.body?.token, 'verify')
    if (!user) return res.status(400).json({ error: 'Ссылка устарела' })
    user.verified = true; save(); res.json({ ok: true })
  })
  app.post('/api/auth/forgot', limit(5, 'forgot'), json, (req, res) => {
    const user = store.users.find(u => u.email === clean(req.body?.email))
    if (user) mail(user.email, 'Сброс пароля', siteUrl + '/account#reset=' + sign(user, 'reset', 1))
    res.json({ ok: true })
  })
  app.post('/api/auth/reset', limit(10, 'reset'), json, (req, res) => {
    const user = verify(req.body?.token, 'reset')
    if (!user || !goodPassword(req.body?.password)) return res.status(400).json({ error: 'Ссылка устарела или пароль короче 8 символов' })
    setPassword(user, req.body.password); user.verified = true; user.v++; save(); res.json(session(user))
  })
  app.post('/api/auth/google', limit(10, 'google'), json, async (req, res) => {
    if (!env.GOOGLE_CLIENT_ID) return res.status(503).json({ error: 'Вход через Google не настроен' })
    const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(req.body?.credential || '')).catch(() => null)
    const info = r?.ok ? await r.json() : null
    if (!info || info.aud !== env.GOOGLE_CLIENT_ID || String(info.email_verified) !== 'true') return res.status(401).json({ error: 'Google не подтвердил вход' })
    const user = store.users.find(u => u.email === clean(info.email)) || create(clean(info.email))
    // Someone else may have registered this email without proving it: drop that password and its sessions
    if (!user.verified) { delete user.hash; delete user.salt; user.v++; user.verified = true }
    save(); res.json(session(user))
  })

  // User management: the site owner (ADMIN_PASSWORD) assigns roles
  app.get('/api/admin/users', admin, (_req, res) => res.json(store.users.map(view)))
  app.patch('/api/admin/users/:id', admin, json, (req, res) => {
    const user = store.users.find(u => u.id === req.params.id)
    if (!user || !ROLES.includes(req.body?.role)) return res.status(400).json({ error: 'Неверные данные' })
    user.role = req.body.role; save(); res.json(view(user))
  })
  app.delete('/api/admin/users/:id', admin, (req, res) => { store.users = store.users.filter(u => u.id !== req.params.id); save(); res.json({ ok: true }) })

  // Data tables. Staff (manager, admin) can edit; everyone can read only tables marked public
  const staff = req => ['manager', 'admin'].includes(current(req)?.role)
  const table = req => schema.find(t => t.name === req.params.table)
  const pick = (t, body) => Object.fromEntries(t.fields.map(f => [f.name, String(body?.[f.name] ?? '').slice(0, /photo|image/i.test(f.name) ? 600000 : 5000)]))
  app.get('/api/tables', (req, res) => res.json(schema.filter(t => t.public || staff(req))))
  app.get('/api/data/:table', (req, res) => {
    const t = table(req)
    if (!t) return res.status(404).json({ error: 'Нет такой таблицы' })
    if (!t.public && !staff(req)) return res.status(403).json({ error: 'Нет доступа' })
    res.json(store.rows[t.name] || [])
  })
  app.post('/api/data/:table', json, (req, res) => {
    const t = table(req)
    if (!t || !staff(req)) return res.status(403).json({ error: 'Нет доступа' })
    const row = { id: crypto.randomUUID(), ...pick(t, req.body) }
    ;(store.rows[t.name] ||= []).push(row); save(); res.json(row)
  })
  app.put('/api/data/:table/:id', json, (req, res) => {
    const t = table(req), row = t && (store.rows[t.name] || []).find(r => r.id === req.params.id)
    if (!row || !staff(req)) return res.status(403).json({ error: 'Нет доступа' })
    Object.assign(row, pick(t, req.body)); save(); res.json(row)
  })
  app.delete('/api/data/:table/:id', (req, res) => {
    const t = table(req)
    if (!t || !staff(req)) return res.status(403).json({ error: 'Нет доступа' })
    store.rows[t.name] = (store.rows[t.name] || []).filter(r => r.id !== req.params.id); save(); res.json({ ok: true })
  })
}
