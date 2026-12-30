// Blog, reviews with moderation, mini CRM and newsletter. Stored in data/extras.json
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import express from 'express'

export function registerExtras(app, { env, here, limit, admin, db }) {
  const file = env.EXTRAS_FILE || 'data/extras.json'
  let store = { posts: [], reviews: [], clients: {} }
  if (fs.existsSync(file)) store = JSON.parse(fs.readFileSync(file, 'utf8'))
  const save = () => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file + '.tmp', JSON.stringify(store)); fs.renameSync(file + '.tmp', file) }
  const json = express.json({ limit: '100kb' })
  const text = (v, n) => String(v ?? '').trim().slice(0, n)
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const page = (title, body) => '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + title + '</title><style>body{font-family:system-ui;max-width:680px;margin:40px auto;padding:0 16px;line-height:1.6}article{border-bottom:1px solid #ddd;padding:12px 0;white-space:pre-wrap}input,textarea,select{font:inherit;padding:8px;width:100%;box-sizing:border-box;margin:4px 0}button{font:inherit;padding:8px 16px}</style><a href="/">← На сайт</a><h1>' + title + '</h1>' + body

  app.get('/blog', (_req, res) => res.send(page('Блог', store.posts.map(p => '<article><h2>' + esc(p.title) + '</h2><small>' + p.date + '</small>\n' + esc(p.body) + '</article>').join('') || '<p>Статей пока нет.</p>')))
  app.get('/reviews', (req, res) => res.send(page('Отзывы', (req.query.sent ? '<p><b>Спасибо! Отзыв появится после проверки.</b></p>' : '') +
    store.reviews.filter(r => r.ok).map(r => '<article>' + '★'.repeat(r.stars) + ' <b>' + esc(r.name) + '</b>\n' + esc(r.body) + '</article>').join('') +
    '<h2>Оставить отзыв</h2><form method="post" action="/reviews"><input name="name" placeholder="Имя" required><select name="stars"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select><textarea name="body" placeholder="Отзыв" required></textarea><button>Отправить</button></form>')))
  app.post('/reviews', limit(5, 'reviews'), express.urlencoded({ extended: false, limit: '20kb' }), (req, res) => {
    const name = text(req.body?.name, 80), body = text(req.body?.body, 2000)
    if (!name || !body || store.reviews.length >= 2000) return res.redirect('/reviews')
    store.reviews.unshift({ id: crypto.randomUUID(), name, body, stars: Math.min(5, Math.max(1, parseInt(req.body.stars) || 5)), ok: false }); save()
    res.redirect('/reviews?sent=1')
  })

  app.get('/kitchen', (_req, res) => res.sendFile(path.join(here, 'kitchen.html')))
  app.get('/api/kitchen', admin, async (_req, res) => res.json((await db.listSubmissions()).filter(s => (s.form === 'menu' || s.form === 'waiter') && !(store.done || []).includes(s.id)).reverse()))
  app.post('/api/kitchen/:id', admin, (req, res) => { store.done = [...(store.done || []), Number(req.params.id)].slice(-2000); save(); res.json({ ok: true }) })
  app.get('/api/widgets', (_req, res) => res.json(store.widgets || {}))
  app.get('/api/widgets.js', (_req, res) => res.sendFile(path.join(here, 'widgets.js')))
  app.post('/api/manage/widgets', admin, express.json({ limit: '1mb' }), (req, res) => {
    const b = req.body || {}, photo = v => (/^data:image\/jpeg;base64,/.test(v) ? String(v).slice(0, 450000) : '')
    store.widgets = { hours: text(b.hours, 30), promo: text(b.promo, 200), promoEnd: text(b.promoEnd, 30), calc: text(b.calc, 5000), before: photo(b.before), after: photo(b.after), waiter: !!b.waiter }
    save(); res.json({ ok: true })
  })
  // Loyalty card: every 6th visit is free
  app.post('/api/manage/loyalty', admin, json, (req, res) => {
    const phone = text(req.body?.phone, 30).replace(/\D/g, '')
    if (phone.length < 9) return res.status(400).json({ error: 'Укажите телефон' })
    const card = (store.loyalty ||= {}), count = (card[phone] || 0) + 1
    card[phone] = count; save(); res.json({ count, free: count % 6 === 0 })
  })
  // Order status and gift certificates: the guest checks a code on /status
  app.get('/status', (req, res) => {
    const code = text(req.query.code, 40).toUpperCase(), item = (store.codes || []).find(c => c.code === code)
    res.send(page('Проверить заказ или сертификат', '<form><input name="code" placeholder="Номер" required><button>Проверить</button></form>' + (code ? '<p><b>' + (item ? esc(item.status) : 'Номер не найден') + '</b></p>' : '')))
  })
  app.post('/api/manage/codes', admin, json, (req, res) => {
    const code = text(req.body?.code, 40).toUpperCase() || crypto.randomBytes(4).toString('hex').toUpperCase(), status = text(req.body?.status, 200)
    if (!status) return res.status(400).json({ error: 'Укажите статус' })
    store.codes = [{ code, status }, ...(store.codes || []).filter(c => c.code !== code)].slice(0, 2000); save(); res.json({ code })
  })
  app.get('/manage', (_req, res) => res.sendFile(path.join(here, 'manage.html')))
  app.get('/api/manage', admin, async (_req, res) => {
    const clients = {}
    for (const s of await db.listSubmissions()) {
      const key = s.data.phone || s.data.email
      if (!key) continue
      const c = (clients[key] ||= { key, name: s.data.name || '', requests: 0, ...store.clients[key] })
      c.requests++
    }
    res.json({ codes: store.codes || [], widgets: store.widgets || {}, posts: store.posts, reviews: store.reviews, clients: Object.values(clients) })
  })
  app.post('/api/manage/posts', admin, json, (req, res) => {
    const title = text(req.body?.title, 200), body = text(req.body?.body, 50000)
    if (!title || !body) return res.status(400).json({ error: 'Нужны заголовок и текст' })
    store.posts.unshift({ id: crypto.randomUUID(), title, body, date: new Date().toISOString().slice(0, 10) }); save(); res.json({ ok: true })
  })
  app.delete('/api/manage/:kind/:id', admin, (req, res) => {
    const { kind, id } = req.params
    if (kind !== 'posts' && kind !== 'reviews') return res.status(404).json({ error: 'Не найдено' })
    store[kind] = store[kind].filter(x => x.id !== id); save(); res.json({ ok: true })
  })
  app.post('/api/manage/reviews/:id', admin, (req, res) => { const r = store.reviews.find(x => x.id === req.params.id); if (r) { r.ok = true; save() } res.json({ ok: true }) })
  app.post('/api/manage/client', admin, json, (req, res) => {
    const key = text(req.body?.key, 200)
    if (!key || key === '__proto__') return res.status(400).json({ error: 'Нет клиента' })
    store.clients[key] = { status: text(req.body.status, 40), note: text(req.body.note, 2000) }; save(); res.json({ ok: true })
  })
  app.post('/api/manage/newsletter', admin, json, async (req, res) => {
    const subject = text(req.body?.subject, 200), body = text(req.body?.body, 20000)
    if (!env.RESEND_API_KEY) return res.status(503).json({ error: 'Впишите RESEND_API_KEY в .env' })
    if (!subject || !body) return res.status(400).json({ error: 'Нужны тема и текст' })
    let sent = 0, failed = 0
    for (const s of (await db.listSubscribers()).slice(0, 100)) {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM || 'onboarding@resend.dev', to: s.email, subject, text: body }) }).catch(() => null)
      r?.ok ? sent++ : failed++
      await new Promise(done => setTimeout(done, 600))
    }
    res.json({ sent, failed })
  })
}
