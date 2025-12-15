import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { registerSW } from 'virtual:pwa-register';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Register service worker for PWA (vite-plugin-pwa virtual module)
try {
  registerSW({
    onOfflineReady() {
      console.log('PWA: offline ready');
    },
    onNeedRefresh() {
      console.log('PWA: update available');
    }
  });
} catch (e) {
  // Registration may fail in environments without the plugin installed
}