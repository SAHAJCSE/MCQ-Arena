import { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWA';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#7C3AED] hover:text-[#7C3AED] dark:border-zinc-700 dark:bg-[#14141A] dark:text-zinc-200 dark:hover:border-[#A855F7] dark:hover:text-[#C4B5FD]"
      >
        <Download className="h-3 w-3" aria-hidden="true" />
        Install offline app
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#7C3AED] hover:text-[#7C3AED] dark:border-zinc-700 dark:bg-[#14141A] dark:text-zinc-200"
        >
          <Download className="h-3 w-3" aria-hidden="true" />
          Install offline app
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          >
            <div className="w-full max-w-xs rounded-xl border border-slate-200 bg-white p-5 text-left dark:border-zinc-800 dark:bg-[#14141A]">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Install MCQ Arena offline
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Select <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-[#7C3AED] py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
