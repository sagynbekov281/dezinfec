import { useEffect } from 'react'
import { site } from './data/site'
import { useRoute } from './lib/useRoute'
import NotFound from './pages/NotFound'
import PagePage from './pages/Page'
import Page2Page from './pages/Page2'

import Disinfection from './pages/services/Disinfection'
import Pests from './pages/services/Pests'

const routes: Record<string, () => JSX.Element> = {
  '/': PagePage,
  '/contact': Page2Page,
  '/dezinfekciya': Disinfection,
  '/vrediteli': Pests,
}

export default function App({ path: ssrPath }: { path?: string }) {
  const path = useRoute(ssrPath)
  const Page = routes[path] ?? NotFound
  useEffect(() => {
    const current = site.pages.find(page => page.path === path)
    document.documentElement.lang = current?.lang || site.lang
    document.title = current ? `${current.title || current.name} | ${site.name}` : `Not found | ${site.name}`
    document.querySelector('meta[name="description"]')?.setAttribute('content', current?.description || site.description)
  }, [path])
  return (
    <>
      <a
        href="#main"
        onClick={event => { event.preventDefault(); document.getElementById('main')?.focus() }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <Page />
    </>
  )
}
