import React from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import './custom.css'

const root = document.getElementById('root')!
const app = (
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

// The build prerenders every page, so the browser hydrates real HTML
if (root.hasChildNodes()) hydrateRoot(root, app)
else createRoot(root).render(app)
