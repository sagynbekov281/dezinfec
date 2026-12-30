# Мой сайт

Generated with Visual Website Builder: React + TypeScript + Tailwind CSS + Vite.

## Run

    npm install
    npm run dev      # development server
    npm run build    # type-check and build into dist/
    npm run preview  # serve the production build
    npm run lint     # ESLint
    npm test         # Vitest: every page renders
    npm run format   # Prettier

## Structure

    src/pages        one file per page (/, /contact)
    src/components   sections used by the pages (shared ones are reused)
    src/data         site.ts (name, pages) and forms.ts (where forms are sent)
    src/lib          router hook and form hook
    src/index.css    Tailwind and the theme (CSS variables)
    src/custom.css   your own CSS
    public           favicon, robots.txt, public/assets for images

## Forms

Forms are sent with the "backend" provider (see src/data/forms.ts).

## Backend

The project ships with its own Node.js server (Express) in server/. One process serves the built site and the API:

- Forms (contact, newsletter, booking, anything from the Form builder) are stored in a database and can be read at /admin
- Newsletter sign-ups become a subscriber list with a CSV export
- Shop: orders are created on the server with prices from the catalog (never from the browser); with Stripe the server creates the Checkout session and /api/stripe/webhook marks the order paid
- /admin: messages, subscribers, orders (change status), CSV downloads. Set ADMIN_PASSWORD to enable it
- Notifications for new messages and orders: webhook (Slack, Discord, Zapier, Make) or email through Resend
- Honeypot and rate limits against spam, security headers, signed admin sessions

Run it:

    cp .env.example .env     # set ADMIN_PASSWORD and SESSION_SECRET
    npm run build
    npm start                # http://localhost:3000, admin at /admin

During development: npm run dev:full (server on :3000 and Vite with live reload on :5173).
Storage is SQLite in data/site.db (falls back to data/site.json if SQLite cannot be installed). server/db.js is the only file you need to replace to use Postgres or MongoDB.
Tests: npm test also runs server/app.test.js against both storage drivers.

## Deploy

Backend mode needs a host that runs Node.js, not only static files.

- Docker (Fly.io, Railway, any VPS): a Dockerfile and docker-compose.yml are included. `docker compose up --build` serves the site on port 3000. Keep the data/ folder on a volume so the database survives restarts.
- Render: render.yaml is included. Add a persistent disk mounted at /opt/render/project/src/data (paid plan) or the database is lost on every deploy.
- Set ADMIN_PASSWORD (and STRIPE_* for a paid shop) in the host's environment settings.
- Only want static hosting? Switch Site settings > Backend to "None" in the builder and export again.

## SEO

Every page is prerendered to static HTML during npm run build and React hydrates it in the browser, so search engines and link previews see the real content.

Add a page: create a file in src/pages and register its path in src/App.tsx and src/data/site.ts.
