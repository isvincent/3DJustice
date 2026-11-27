// PWA 註冊、離線狀態偵測與「安裝至桌面／主畫面」管理模組

(function () {
  let deferredInstallPrompt = null;

  function canRegisterServiceWorker() {
    if (!('serviceWorker' in navigator)) return false;
    const proto = window.location.protocol;
    const host = window.location.hostname;
    return proto === 'https:' || host === 'localhost' || host === '127.0.0.1';
  }

  function initPWA() {
    const installBtn = document.getElementById('btn-pwa-install');
    const toastEl = document.getElementById('pwa-toast');
    const toastTextEl = document.getElementById('pwa-toast-text');
    const toastActionBtn = document.getElementById('pwa-toast-action');
    const toastCloseBtn = document.getElementById('pwa-toast-close');

    function showToast(message, actionLabel, onAction) {
      if (!toastEl || !toastTextEl) return;
      toastTextEl.textContent = message;
      if (actionLabel && toastActionBtn) {
        toastActionBtn.textContent = actionLabel;
        toastActionBtn.hidden = false;
        toastActionBtn.onclick = () => {
          toastEl.hidden = true;
          if (onAction) onAction();
        };
      } else if (toastActionBtn) {
        toastActionBtn.hidden = true;
      }
      toastEl.hidden = false;
    }

    if (toastCloseBtn && toastEl) {
      toastCloseBtn.addEventListener('click', () => {
        toastEl.hidden = true;
      });
    }

    // 攔截瀏覽器 PWA 安裝事件 (Chrome / Edge / Android)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (installBtn) {
        installBtn.hidden = false;
      }
    });

    // iOS Safari 獨立偵測：若尚未加入主畫面，點擊按鈕提供引導提示
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    if (isIOS && !isStandalone && installBtn) {
      installBtn.hidden = false;
    }

    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          const { outcome } = await deferredInstallPrompt.userChoice;
          if (outcome === 'accepted') {
            installBtn.hidden = true;
          }
          deferredInstallPrompt = null;
        } else if (isIOS && !isStandalone) {
          showToast('iOS 請點選瀏覽器下方「分享」圖示，再選擇「加入主畫面」即可安裝全螢幕 App。');
        }
      });
    }

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (installBtn) installBtn.hidden = true;
      showToast('已成功安裝「正義3D知識星球」應用程式！');
    });

    // 離線與恢復連線狀態提示
    window.addEventListener('offline', () => {
      showToast('目前處於離線模式，已切換為本機快取繼續探索。');
    });

    window.addEventListener('online', () => {
      if (toastEl && !toastEl.hidden) {
        toastEl.hidden = true;
      }
    });

    // 註冊 Service Worker（file:// 直接開啟時自動略過不報錯）
    if (canRegisterServiceWorker()) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('./sw.js', { scope: './' })
          .then((reg) => {
            reg.addEventListener('updatefound', () => {
              const newWorker = reg.installing;
              if (!newWorker) return;
              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  showToast('發現新版本內容，是否立即更新？', '立即更新', () => {
                    newWorker.postMessage({ type: 'SKIP_WAITING' });
                    window.location.reload();
                  });
                }
              });
            });
          })
          .catch((err) => {
            console.warn('Service Worker 註冊失敗:', err);
          });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPWA);
  } else {
    initPWA();
  }
})();
