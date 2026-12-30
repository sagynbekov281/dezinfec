import fs from 'node:fs'
import path from 'node:path'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS submissions (id INTEGER PRIMARY KEY AUTOINCREMENT, form TEXT NOT NULL, data TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS subscribers (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, status TEXT NOT NULL, items TEXT NOT NULL, total INTEGER NOT NULL, currency TEXT NOT NULL, name TEXT, email TEXT, notes TEXT, session_id TEXT, created_at INTEGER NOT NULL);
`

// SQLite: one file, real SQL, safe for concurrent requests
async function openSqlite(file) {
  const { default: Database } = await import('better-sqlite3')
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
  const db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.exec(SCHEMA)
  const row = r => (r ? { ...r, ...(r.data ? { data: JSON.parse(r.data) } : {}), ...(r.items ? { items: JSON.parse(r.items) } : {}) } : null)
  return {
    driver: 'sqlite',
    addSubmission: (form, data) => Number(db.prepare('INSERT INTO submissions (form, data, created_at) VALUES (?, ?, ?)').run(form, JSON.stringify(data), Date.now()).lastInsertRowid),
    listSubmissions: () => db.prepare('SELECT * FROM submissions ORDER BY id DESC LIMIT 1000').all().map(row),
    deleteSubmission: id => db.prepare('DELETE FROM submissions WHERE id = ?').run(id).changes > 0,
    addSubscriber: email => db.prepare('INSERT OR IGNORE INTO subscribers (email, created_at) VALUES (?, ?)').run(email, Date.now()).changes > 0,
    listSubscribers: () => db.prepare('SELECT * FROM subscribers ORDER BY id DESC LIMIT 5000').all(),
    deleteSubscriber: id => db.prepare('DELETE FROM subscribers WHERE id = ?').run(id).changes > 0,
    createOrder: o => Number(db.prepare('INSERT INTO orders (status, items, total, currency, name, email, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(o.status, JSON.stringify(o.items), o.total, o.currency, o.name ?? '', o.email ?? '', o.notes ?? '', Date.now()).lastInsertRowid),
    updateOrder: (id, patch) => {
      for (const key of ['status', 'email', 'session_id']) if (patch[key] !== undefined) db.prepare(`UPDATE orders SET ${key} = ? WHERE id = ?`).run(patch[key], id)
    },
    getOrder: id => row(db.prepare('SELECT * FROM orders WHERE id = ?').get(id)),
    listOrders: () => db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 1000').all().map(row),
  }
}

// JSON file: no native module needed. Fine for small sites; replace this file to use Postgres or MongoDB.
function openJson(file) {
  const memory = file === ':memory:'
  const load = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return {} } }
  const db = Object.assign({ seq: 0, submissions: [], subscribers: [], orders: [] }, memory ? {} : load())
  const save = () => {
    if (memory) return
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file + '.tmp', JSON.stringify(db))
    fs.renameSync(file + '.tmp', file)
  }
  const remove = (list, id) => { const i = db[list].findIndex(x => x.id === id); if (i < 0) return false; db[list].splice(i, 1); save(); return true }
  return {
    driver: 'json',
    addSubmission: (form, data) => { const id = ++db.seq; db.submissions.unshift({ id, form, data, created_at: Date.now() }); save(); return id },
    listSubmissions: () => db.submissions.slice(0, 1000),
    deleteSubmission: id => remove('submissions', id),
    addSubscriber: email => { if (db.subscribers.some(s => s.email === email)) return false; db.subscribers.unshift({ id: ++db.seq, email, created_at: Date.now() }); save(); return true },
    listSubscribers: () => db.subscribers.slice(0, 5000),
    deleteSubscriber: id => remove('subscribers', id),
    createOrder: o => { const id = ++db.seq; db.orders.unshift({ id, status: o.status, items: o.items, total: o.total, currency: o.currency, name: o.name ?? '', email: o.email ?? '', notes: o.notes ?? '', session_id: null, created_at: Date.now() }); save(); return id },
    updateOrder: (id, patch) => { const order = db.orders.find(x => x.id === id); if (!order) return; for (const key of ['status', 'email', 'session_id']) if (patch[key] !== undefined) order[key] = patch[key]; save() },
    getOrder: id => db.orders.find(x => x.id === id) ?? null,
    listOrders: () => db.orders.slice(0, 1000),
  }
}

export async function openDb(file, driver) {
  if (driver !== 'json') {
    try { return await openSqlite(file) } catch (error) { console.warn('SQLite is not available (' + error.message + '): using a JSON file instead.') }
  }
  return openJson(file === ':memory:' ? file : file.replace(/\.db$/, '') + '.json')
}
