import React, { useEffect, useState } from 'react';
import { Smartphone, X, Share } from 'lucide-react';

function isRunningStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function isIosSafari() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(ua);
  const isWebkit = /webkit/.test(ua);
  const isOther = /crios|fxios|edgios|opios/.test(ua);
  return isIos && isWebkit && !isOther;
}

export default function InstallAppButton({ variant = 'header' }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installed, setInstalled] = useState(isRunningStandalone);
  const [showTip, setShowTip] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowTip(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (installed) return null;

  async function handleClick() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setInstalled(true);
        }
      } finally {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowTip(true);
  }

  const ios = isIosSafari();

  return (
    <>
      {variant === 'modal' ? (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-xs font-semibold text-emerald-300 transition"
        >
          <Smartphone className="h-3.5 w-3.5" /> Install App
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] font-semibold text-emerald-300 transition shrink-0"
          title="Install Fitessian App"
          aria-label="Install Fitessian App"
        >
          <Smartphone className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Install App</span>
        </button>
      )}

      {showTip && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setShowTip(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-obsidian-900 border border-white/10 p-4 space-y-3 shadow-2xl animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-zinc-100">
                <Share className="h-4 w-4 text-emerald-400" />
                Install Fitessian
              </div>
              <button
                type="button"
                onClick={() => setShowTip(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-obsidian-800 transition"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {ios
                ? "Tap the Share icon in your browser, then select 'Add to Home Screen' to install Fitessian."
                : "Open your browser menu (⋮) and select 'Add to Home Screen' or 'Install app' to install Fitessian."}
            </p>
            <button
              type="button"
              onClick={() => setShowTip(false)}
              className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 text-xs font-semibold transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
