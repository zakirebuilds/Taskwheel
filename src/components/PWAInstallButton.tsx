import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'panel';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'panel'
            ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 active:scale-[0.98] transition whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs font-medium hover:bg-amber-500/20 transition whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS || variant === 'panel') {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'panel'
              ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#2A3346] bg-[#1A2130] text-slate-100 font-medium text-sm hover:bg-[#222B3E] transition whitespace-nowrap shrink-0'
              : 'inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#263042] text-slate-300 text-xs font-medium hover:text-white hover:border-[#37455E] transition whitespace-nowrap shrink-0'
          }
        >
          <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{isIOS ? 'Install on iOS' : 'Add to Home Screen'}</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-guide-title"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#141923] border border-[#242D3F] p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <h3
                  id="install-guide-title"
                  className="text-lg font-semibold text-[#F3F5F8]"
                >
                  {isIOS ? 'Install on iPhone or iPad' : 'Install on Android'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-[#1E2534] transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {isIOS ? (
                <ol className="mt-3 space-y-2 text-sm text-slate-300 list-decimal list-inside leading-relaxed">
                  <li>Tap the <strong>Share</strong> button in Safari.</li>
                  <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                  <li>Tap <strong>Add</strong> to launch Outspin like a native app.</li>
                </ol>
              ) : (
                <ol className="mt-3 space-y-2 text-sm text-slate-300 list-decimal list-inside leading-relaxed">
                  <li>Open this page in <strong>Chrome</strong> on your Android phone.</li>
                  <li>Tap the <strong>three-dot menu</strong> in the top-right corner.</li>
                  <li>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</li>
                </ol>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#1F2737] text-sm font-medium text-[#F3F5F8] hover:bg-[#283246] transition"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
