const links = [['/dezinfekciya', 'Дезинфекция'], ['/vrediteli', 'Вредители'], ['/#about', 'О нас'], ['/#faq', 'Вопросы'], ['/contact', 'Контакты']]

export default function Navbar1() {
  const items = links.map(([href, label]) => <a key={href} href={href} className="py-2 hover:text-[color:var(--accent)]">{label}</a>)
  return (
    <header className="sticky top-0 z-30 border-b border-[color:var(--line)] bg-white">
      <div className="wrap flex items-center justify-between gap-4 py-3 text-sm font-medium">
        <a href="/" className="text-xl font-extrabold text-[color:var(--dark)]">Таза</a>
        <nav className="hidden gap-7 lg:flex">{items}</nav>
        <a href="tel:+996700000000" className="hidden font-bold lg:block">+996 700 000 000</a>
        <details className="lg:hidden"><summary className="cursor-pointer list-none rounded-full border border-[color:var(--line)] px-4 py-2">Меню</summary><nav className="absolute inset-x-0 top-full grid border-b border-[color:var(--line)] bg-white px-5 py-3 text-base shadow-lg">{items}</nav></details>
      </div>
    </header>
  )
}
