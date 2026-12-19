import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App, { loadSaved } from './App'
import { DEFAULT_SAVE, type Saved } from './game/useGame'
import './styles.css'

function start(hot: Partial<Saved> = {}) {
  const saved: Saved = { ...DEFAULT_SAVE, ...loadSaved(), ...hot }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App saved={saved} />
    </StrictMode>,
  )
}

// When hosted as a Claude artifact, keep the player's state across republishes.
const hot = window.claude?.hot
if (hot?.ready) hot.ready((data) => start((data ?? {}) as Partial<Saved>))
else start((hot?.data ?? {}) as Partial<Saved>)
