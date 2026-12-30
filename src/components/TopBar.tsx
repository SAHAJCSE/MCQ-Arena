import { CircleHelp, Moon, Sun } from 'lucide-react';
import type { AppScreen } from '../types';
import type { ThemeMode } from '../lib/storage';
import { BrandLogo } from './BrandLogo';

interface TopBarProps {
  screen: AppScreen;
  historyCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenTutorial: () => void;
  onNavigate: (screen: 'home' | 'history') => void;
}

export function TopBar({
  screen,
  historyCount,
  theme,
  onToggleTheme,
  onOpenTutorial,
  onNavigate,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-zinc-800 dark:bg-[#0B0B0F]/95">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="rounded-md px-1 py-0.5 -ml-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
        >
          <BrandLogo variant="navbar" />
        </button>

        <nav className="flex items-center gap-5 text-sm font-medium">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`min-h-[36px] whitespace-nowrap shrink-0 border-b-2 px-0.5 text-[13px] transition-colors ${
              screen === 'home'
                ? 'border-[#7C3AED] text-slate-900 dark:border-[#A855F7] dark:text-white'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            Upload
          </button>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className={`min-h-[36px] whitespace-nowrap shrink-0 border-b-2 px-0.5 text-[13px] transition-colors tabular-nums ${
              screen === 'history'
                ? 'border-[#7C3AED] text-slate-900 dark:border-[#A855F7] dark:text-white'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            {historyCount > 0 ? `History (${historyCount})` : 'History'}
          </button>
        </nav>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="Open app tutorial"
            title="How to use"
            onClick={onOpenTutorial}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 active:scale-[0.95] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <CircleHelp className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            onClick={onToggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 active:scale-[0.95] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            {theme === 'dark' ? (
              <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
            ) : (
              <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
