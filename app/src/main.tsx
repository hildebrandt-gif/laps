import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { weckeTon } from './app/ton';

// iPad und iPhone spielen Ton erst nach einer Berührung: beim ersten Tipp aufwecken
window.addEventListener('pointerdown', weckeTon, { once: true, capture: true });

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
