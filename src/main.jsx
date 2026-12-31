// Entry point: mounts the React app into <div id="root"> in index.html.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Ask the browser to keep our IndexedDB data even when disk space is low
// (installed PWAs usually get this automatically).
if (navigator.storage?.persist) {
  navigator.storage.persist().catch(() => {})
}
