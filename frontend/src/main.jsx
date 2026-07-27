import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Register PWA Service Worker for Instant Load & Offline/Slow-Network Caching
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      console.log('ChatInd PWA ServiceWorker registered with scope:', reg.scope);
    }).catch((err) => {
      console.error('ServiceWorker registration error:', err);
    });
  });
} else if ('serviceWorker' in navigator) {
  // In development mode, also enable SW registration for testing
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

