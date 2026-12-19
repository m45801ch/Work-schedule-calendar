import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { registerSW } from 'virtual:pwa-register';
import { Capacitor } from '@capacitor/core';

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
// Android App 內不註冊 SW，避免 WebView 快取舊版程式；並清掉先前註冊的
if (Capacitor.isNativePlatform() && 'serviceWorker' in navigator && navigator.serviceWorker.controller) {
  // 舊版 SW 可能讓 WebView 一直跑舊程式：註銷、清快取、重載一次
  Promise.all([
    navigator.serviceWorker.getRegistrations().then(regs => Promise.all(regs.map(r => r.unregister()))),
    'caches' in window ? caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))) : Promise.resolve()
  ]).then(() => window.location.reload()).catch(() => {});
}
try {
  if (Capacitor.isNativePlatform()) throw new Error('native app: skip SW');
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