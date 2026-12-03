import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/light.css'
import './styles/feedback.css'
import './styles/app.css'
import './styles/licences.css'
import './styles/features.css'
import './styles/schemes.css'
import App from './App'
import { installButtonFx } from './lib/buttonFx'

installButtonFx()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
