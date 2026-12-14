import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/eb-garamond/wght.css';
import './styles.css';
import { App } from './App';
import { sound } from './sound/engine';
import { registerServiceWorker } from './sw-register';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

sound.start();
// For checking by hand in development.
if (import.meta.env.DEV) (window as unknown as { sound: typeof sound }).sound = sound;

if (import.meta.env.PROD) registerServiceWorker();
