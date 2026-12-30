import { site } from '../data/site'

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="min-h-screen flex flex-col items-center justify-center gap-4 text-center px-6 outline-none">
      <h1 className="text-5xl font-bold">404</h1>
      <h2 className="text-xl font-semibold">{"Страница не найдена"}</h2>
      <p className="opacity-70">{"Такой страницы нет."}</p>
      <div className="flex flex-wrap justify-center gap-4">
        {site.pages.map(page => (
          <a key={page.path} href={page.path} className="text-[color:var(--accent)] underline">{page.name}</a>
        ))}
      </div>
    </main>
  )
}
