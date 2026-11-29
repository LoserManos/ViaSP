import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './tokens/tokens.css'
import './index.css'
import App from './App.jsx'
import { ativarModoQuiosque } from './quiosque'

if (import.meta.env.PROD) ativarModoQuiosque()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)
