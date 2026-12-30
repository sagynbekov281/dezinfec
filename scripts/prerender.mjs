// Renders every page to static HTML after the build, so search engines and link previews see real content.
// The browser then hydrates the same HTML with React.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pages, render } from '../dist-server/entry-server.js'

const template = readFileSync('dist/index.html', 'utf8')
const esc = text => String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

for (const page of pages) {
  const html = template
    .replace('<div id="root"></div>', () => '<div id="root">' + render(page.path) + '</div>')
    .replace(/<html lang="[^"]*"/, () => '<html lang="' + esc(page.lang) + '"')
    .replace(/<title>[^<]*<\/title>/, () => '<title>' + esc(page.title) + '</title>')
    .replace(/(<meta name="description" content=")[^"]*/, (_, start) => start + esc(page.description))
  const dir = page.path === '/' ? 'dist' : 'dist' + page.path
  mkdirSync(dir, { recursive: true })
  writeFileSync(dir + '/index.html', html)
}
writeFileSync('dist/404.html', template)
console.log('Prerendered ' + pages.length + ' pages')
