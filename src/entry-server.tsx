import { renderToString } from 'react-dom/server'
import App from './App'
import { site } from './data/site'

export const pages = site.pages.map(page => ({
  path: page.path,
  lang: page.lang || site.lang,
  title: (page.title || page.name) + ' | ' + site.name,
  description: page.description || site.description,
}))

export const render = (path: string) => renderToString(<App path={path} />)
