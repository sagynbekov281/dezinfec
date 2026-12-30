// Owner widgets, set up on /manage: opening hours, promo timer, before/after, price calculator, waiter call
(async () => {
  const w = await fetch('/api/widgets').then(r => r.json()).catch(() => null)
  if (!w) return
  const h = (tag, css, text = '') => { const el = document.createElement(tag); el.style.cssText = css; el.textContent = text; return el }
  const btn = 'font:600 14px system-ui;padding:12px 16px;border:0;border-radius:999px;background:#111;color:#fff;cursor:pointer;box-shadow:0 4px 14px #0004'
  const dock = h('div', 'position:fixed;left:16px;bottom:16px;z-index:60;display:flex;flex-direction:column;gap:8px;align-items:flex-start')
  document.body.append(dock)
  const modal = (title, ...content) => {
    const back = h('div', 'position:fixed;inset:0;z-index:70;background:#000a;display:grid;place-items:center;padding:16px')
    const box = h('div', 'background:#fff;color:#111;border-radius:16px;padding:20px;width:min(520px,100%);max-height:90vh;overflow:auto;font:16px system-ui')
    const close = h('button', btn + ';float:right', 'Закрыть'); close.onclick = () => back.remove()
    box.append(close, h('h2', 'font-size:22px;margin:0 0 16px', title), ...content); back.append(box); document.body.append(back)
  }
  const add = (label, open) => { const b = h('button', btn, label); b.onclick = open; dock.append(b) }

  // Hours like 09:00-20:00, Bishkek time (UTC+6); closing after midnight works too
  const m = /^(\d\d):(\d\d)\D+(\d\d):(\d\d)$/.exec(w.hours || '')
  if (m) {
    const now = new Date(Date.now() + 6 * 3600e3), t = now.getUTCHours() * 60 + now.getUTCMinutes(), from = m[1] * 60 + +m[2], to = m[3] * 60 + +m[4]
    const open = from <= to ? t >= from && t < to : t >= from || t < to
    dock.append(h('div', btn + ';cursor:default;background:' + (open ? '#15803d' : '#b91c1c'), (open ? 'Открыто' : 'Закрыто') + ' · ' + w.hours))
  }
  const end = Date.parse(w.promoEnd ? w.promoEnd + '+06:00' : '')
  if (w.promo && end > Date.now()) {
    const bar = h('div', 'background:#b91c1c;color:#fff;text-align:center;padding:10px;font:600 15px system-ui')
    const tick = () => { const s = Math.floor((end - Date.now()) / 1000); if (s <= 0) return bar.remove(); bar.textContent = w.promo + ' · осталось ' + Math.floor(s / 86400) + ' д ' + new Date(s * 1000).toISOString().slice(11, 19) }
    document.body.prepend(bar); tick(); setInterval(tick, 1000)
  }
  if (w.before && w.after) add('До и после', () => {
    const wrap = h('div', 'position:relative'), a = h('img', 'width:100%;display:block'), b = h('img', 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;clip-path:inset(0 50% 0 0)')
    a.src = w.after; b.src = w.before; wrap.append(a, b)
    const range = h('input', 'width:100%'); range.type = 'range'; range.oninput = () => { b.style.clipPath = 'inset(0 ' + (100 - range.value) + '% 0 0)' }
    modal('До и после', wrap, range)
  })
  const items = String(w.calc || '').split('\n').map(l => l.split('|')).filter(x => x[0].trim() && +x[1] >= 0)
  if (items.length) add('Калькулятор', () => {
    const total = h('p', 'font-weight:700;font-size:20px', 'Итого: 0 сом')
    const rows = items.map(([name, price]) => { const label = h('label', 'display:flex;gap:10px;padding:8px 0'), box = h('input', ''); box.type = 'checkbox'; box.value = +price; label.append(box, h('span', 'flex:1', name), h('span', '', +price + ' сом')); return label })
    const list = h('div', ''); list.append(...rows)
    list.onchange = () => { total.textContent = 'Итого: ' + [...list.querySelectorAll(':checked')].reduce((s, x) => s + +x.value, 0) + ' сом' }
    modal('Калькулятор стоимости', list, total)
  })
  const table = new URLSearchParams(location.search).get('table')
  if (w.waiter && table) {
    const call = h('button', btn, 'Вызвать официанта')
    call.onclick = async () => {
      call.disabled = true
      const r = await fetch('/api/forms/waiter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ table }) }).catch(() => null)
      call.textContent = r && r.ok ? 'Официант скоро подойдёт' : 'Не получилось, повторите'
      setTimeout(() => { call.disabled = false; call.textContent = 'Вызвать официанта' }, r && r.ok ? 30000 : 3000)
    }
    dock.append(call)
  }
})()
