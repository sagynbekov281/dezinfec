import fs from 'node:fs'

// Tiny .env loader (no dependency). Real environment variables win.
if (fs.existsSync('.env')) {
  for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (match && !(match[1] in process.env)) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '')
  }
}

const { createApp } = await import('./app.js')
const app = await createApp()
const port = Number(process.env.PORT) || 3000
app.listen(port, () => {
  console.log('Site and API on http://localhost:' + port)
  console.log(process.env.ADMIN_PASSWORD ? 'Admin panel: http://localhost:' + port + '/admin' : 'Set ADMIN_PASSWORD to enable the admin panel at /admin')
})
