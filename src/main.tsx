import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './shared.css'
import './components/exercises/exercises.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { watchForUpdates } from './utils/update.ts'

/* Une nouvelle version vient d'être publiée : un onglet resté ouvert demande
   un fichier qui n'existe plus. On recharge, une seule fois par minute pour ne
   pas boucler quand c'est la connexion qui manque. */
window.addEventListener('vite:preloadError', (event) => {
  const key = 'arabiti-recharge'
  if (Date.now() - Number(sessionStorage.getItem(key) ?? 0) < 60_000) return
  sessionStorage.setItem(key, String(Date.now()))
  event.preventDefault()
  window.location.reload()
})

if (import.meta.env.PROD) watchForUpdates()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
