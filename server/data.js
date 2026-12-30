
// Fills every [data-table] block with cards from a public table
/* global document, MutationObserver */

const boxes = () => document.querySelectorAll('[data-table]:not([data-done])')

async function fill(box) {
  box.dataset.done = '1'
  const name = box.dataset.table
  const r = await fetch('/api/data/' + encodeURIComponent(name)).catch(() => null)
  if (!r || !r.ok) { box.textContent = 'Нет данных. Таблица должна быть «видна всем».'; return }
  const rows = await r.json()
  const search = Object.assign(document.createElement('input'), { placeholder: 'Поиск…', style: 'grid-column:1/-1;padding:12px;border:1px solid #8886;border-radius:8px;background:transparent' })
  const cards = rows.map(row => {
    const card = Object.assign(document.createElement('article'), { style: 'border:1px solid #8884;border-radius:12px;overflow:hidden;padding-bottom:12px' })
    for (const [key, value] of Object.entries(row)) {
      if (key === 'id' || !value || /^[0-9a-f-]{36}$/.test(value)) continue
      const photo = /photo|image/i.test(key)
      const el = document.createElement(photo ? 'img' : 'p')
      if (photo) Object.assign(el, { src: value, alt: '' })
      else el.textContent = key === 'price' ? value + ' сом' : value
      el.style.cssText = photo ? 'width:100%;height:180px;object-fit:cover' : 'padding:6px 14px 0' + (/title|name/.test(key) ? ';font-weight:600' : '')

      if (photo) {
        card.prepend(el)
      } else {
        card.append(el)
      }
    }
    return card
  })
  search.oninput = () => cards.forEach(c => { c.hidden = !c.textContent.toLowerCase().includes(search.value.toLowerCase()) })
  box.replaceChildren(search, ...cards)
}

const run = () => boxes().forEach(fill)
new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true })
run()
