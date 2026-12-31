import { CircleHelp, Moon, Snowflake, Sun } from 'lucide-react';
import type { AppScreen } from '../types';
import type { ThemeMode } from '../lib/storage';
import { BrandLogo } from './BrandLogo';

interface TopBarProps {
  screen: AppScreen;
  historyCount: number;
  theme: ThemeMode;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  onToggleTheme: () => void;
  onOpenTutorial: () => void;
  onNavigate: (screen: 'home' | 'challenge' | 'history') => void;
}

export function TopBar({
  screen,
  historyCount,
  theme,
  snowEnabled,
  onToggleSnow,
  onToggleTheme,
  onOpenTutorial,
  onNavigate,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-zinc-800 dark:bg-[#0B0B0F]/95">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="-ml-1 shrink-0 rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
        >
          <BrandLogo variant="navbar" />
        </button>

        <nav className="flex items-center gap-3.5 text-sm font-medium sm:gap-5">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`min-h-[36px] shrink-0 whitespace-nowrap border-b-2 px-0.5 text-xs transition-colors sm:text-[13px] ${
              screen === 'home'
                ? 'border-[#7C3AED] text-slate-900 dark:border-[#A855F7] dark:text-white'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            Upload
          </button>
          <button
            type="button"
            data-tour="challenge"
            onClick={() => onNavigate('challenge')}
            className={`min-h-[36px] shrink-0 whitespace-nowrap border-b-2 px-0.5 text-xs transition-colors sm:text-[13px] ${
              screen === 'challenge' || screen === 'challenge_room'
                ? 'border-[#7C3AED] text-slate-900 dark:border-[#A855F7] dark:text-white'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            Challenge
          </button>
          <button
            type="button"
            data-tour="history"
            onClick={() => onNavigate('history')}
            className={`min-h-[36px] shrink-0 whitespace-nowrap border-b-2 px-0.5 text-xs tabular-nums transition-colors sm:px-1 sm:text-[13px] ${
              screen === 'history'
                ? 'border-[#7C3AED] text-slate-900 dark:border-[#A855F7] dark:text-white'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            <span className="sm:hidden">History</span>
            <span className="hidden sm:inline">
              {historyCount > 0 ? `History (${historyCount})` : 'History'}
            </span>
          </button>
        </nav>

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            aria-label={snowEnabled ? 'Turn off snow effect' : 'Turn on snow effect'}
            aria-pressed={snowEnabled}
            title={snowEnabled ? 'Snow on' : 'Snow off'}
            onClick={onToggleSnow}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors active:scale-[0.95] sm:h-9 sm:w-9 ${
              snowEnabled
                ? 'text-[#2563EB] hover:bg-blue-50 dark:text-[#60A5FA] dark:hover:bg-blue-950/40'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <Snowflake className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Open app tutorial"
            title="How to use"
            onClick={onOpenTutorial}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 active:scale-[0.95] sm:h-9 sm:w-9 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <CircleHelp className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-tour="theme-toggle"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            onClick={onToggleTheme}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 active:scale-[0.95] sm:h-9 sm:w-9 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            {theme === 'dark' ? (
              <Sun className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
            ) : (
              <Moon className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
