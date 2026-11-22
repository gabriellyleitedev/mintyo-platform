import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { createQueryClient } from './api/queryClient'
import App from './App'
import './styles/index.css'

async function iniciar() {
  // Modo demonstração (?demo=1 / ?demo=0).
  if (import.meta.env.DEV) {
    const { aplicarModoDemo } = await import('./dev/modoDemo')
    aplicarModoDemo()
  }

  const root = document.getElementById('root')
  if (!root) throw new Error('Elemento #root não encontrado no index.html')

  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </StrictMode>
  )
}

void iniciar()
