const links = [['/dezinfekciya', 'Дезинфекция'], ['/vrediteli', 'Вредители'], ['/#about', 'О нас'], ['/#faq', 'Вопросы'], ['/contact', 'Контакты']]

export default function Navbar1() {
  const items = links.map(([href, label]) => <a key={href} href={href} className="py-3 hover:text-[color:var(--accent)] lg:py-0">{label}</a>)
  return (
    <header className="sticky top-0 z-30 bg-white shadow-sm">
      <div className="bg-[var(--dark)] text-white">
        <div className="wrap flex items-center justify-between gap-4 py-3">
          <a href="/" className="text-xl font-extrabold">Таза</a>
          <a href="tel:+996700000000" className="text-sm font-semibold">+996 700 000 000</a>
        </div>
      </div>
      <div className="wrap flex items-center justify-between gap-3 py-3 text-sm font-semibold">
        <nav className="hidden gap-8 lg:flex">{items}</nav>
        <details className="lg:hidden"><summary className="cursor-pointer list-none py-2">☰ Меню</summary><nav className="absolute inset-x-0 top-full grid border-t border-[color:var(--line)] bg-white px-5 py-2 text-base shadow-lg">{items}</nav></details>
        <a href="/#booking" className="rounded-full border border-[color:var(--accent)] px-5 py-2 text-[color:var(--accent)] hover:bg-[var(--accent)] hover:text-white">Оставить заявку</a>
      </div>
    </header>
  )
}