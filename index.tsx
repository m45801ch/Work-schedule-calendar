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
  const updateSW = registerSW({
    immediate: true,
    onOfflineReady() {
      console.log('PWA: offline ready');
    },
    onNeedRefresh() {
      // 有新版本時立即啟用並重新整理
      updateSW(true);
    }
  });

  // 當新版本的 Service Worker 接管時自動重新整理一次，避免看到舊頁面
  if ('serviceWorker' in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    let refreshed = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshed) return;
      refreshed = true;
      window.location.reload();
    });
  }
} catch (e) {
  // Registration may fail in environments without the plugin installed
}