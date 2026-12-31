import { useEffect, useRef, useState } from 'react';
import { History, Home, Info, Moon, Settings, Sun, Trophy } from 'lucide-react';
import type { AppScreen } from '../types';
import type { ThemeMode } from '../lib/storage';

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
  onToggleTheme,
  onOpenTutorial,
  onNavigate,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const tabClass = (active: boolean) =>
    `inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-all duration-150 active:scale-[0.97] sm:px-4 sm:text-[13px] ${
      active
        ? 'bg-[#F2EDFF] text-[#6D28D9] dark:bg-[#7C3AED]/25 dark:text-[#D8B4FE]'
        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-300 dark:hover:bg-zinc-800/80 dark:hover:text-white'
    }`;

  return (
    <header className="pointer-events-none sticky top-0 z-30 flex w-full justify-center px-3 pt-3 sm:px-6 sm:pt-4">
      <div
        ref={menuRef}
        className="pointer-events-auto relative flex w-full max-w-[440px] items-center justify-between gap-1 rounded-full border border-[#E6DFFF] bg-white/95 px-1.5 py-1.5 shadow-[0_10px_30px_-14px_rgba(109,40,217,0.22)] backdrop-blur-md sm:w-auto sm:max-w-none sm:gap-1.5 sm:px-2 dark:border-zinc-800 dark:bg-[#14141A]/95 dark:shadow-[0_12px_30px_-14px_rgba(0,0,0,0.65)]"
      >
        <nav aria-label="Primary navigation" className="flex flex-1 items-center justify-around gap-0.5 sm:flex-initial sm:justify-start sm:gap-1">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onNavigate('home');
            }}
            className={tabClass(screen === 'home')}
          >
            <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Home</span>
          </button>

          <button
            type="button"
            data-tour="history"
            onClick={() => {
              setMenuOpen(false);
              onNavigate('history');
            }}
            className={tabClass(screen === 'history')}
          >
            <History className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>History</span>
          </button>

          <button
            type="button"
            data-tour="challenge"
            onClick={() => {
              setMenuOpen(false);
              onNavigate('challenge');
            }}
            className={tabClass(screen === 'challenge' || screen === 'challenge_room')}
          >
            <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Challenge</span>
          </button>
        </nav>

        <span
          aria-hidden="true"
          className="mx-0.5 h-5 w-px shrink-0 bg-[#EDE9FE] dark:bg-zinc-800"
        />

        <button
          type="button"
          data-tour="theme-toggle"
          aria-label="Open settings menu"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          title="Settings"
          onClick={() => setMenuOpen((open) => !open)}
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-150 active:scale-[0.95] ${
            menuOpen
              ? 'bg-[#6D28D9] text-white shadow-sm dark:bg-[#7C3AED]'
              : 'text-slate-600 hover:bg-[#F2EDFF] hover:text-[#6D28D9] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-[#C4B5FD]'
          }`}
        >
          <Settings
            className={`h-[18px] w-[18px] transition-transform duration-200 ${
              menuOpen ? 'rotate-45' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {/* Settings Card Popover with History, Info/Tutorial, and Theme Mode */}
        {menuOpen && (
          <div
            role="menu"
            aria-label="Settings"
            className="animate-panel-in absolute top-[calc(100%+10px)] right-0 z-40 w-52 rounded-2xl border border-[#E6DFFF] bg-white p-2 shadow-[0_20px_44px_-16px_rgba(15,23,42,0.22)] dark:border-zinc-800 dark:bg-[#14141A] dark:shadow-[0_20px_44px_-16px_rgba(0,0,0,0.7)]"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onNavigate('history');
              }}
              className="flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold text-slate-700 transition-colors hover:bg-[#F5F3FF] hover:text-[#6D28D9] dark:text-zinc-200 dark:hover:bg-[#7C3AED]/20 dark:hover:text-[#D8B4FE]"
            >
              <span className="inline-flex items-center gap-2.5">
                <History className="h-4 w-4 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
                <span>History</span>
              </span>
              {historyCount > 0 && (
                <span className="font-mono text-[11px] font-bold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
                  {historyCount}
                </span>
              )}
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onOpenTutorial();
              }}
              className="mt-0.5 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold text-slate-700 transition-colors hover:bg-[#F5F3FF] hover:text-[#6D28D9] dark:text-zinc-200 dark:hover:bg-[#7C3AED]/20 dark:hover:text-[#D8B4FE]"
            >
              <Info className="h-4 w-4 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
              <span>Tutorial &amp; Info</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onToggleTheme();
              }}
              className="mt-0.5 flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold text-slate-700 transition-colors hover:bg-[#F5F3FF] hover:text-[#6D28D9] dark:text-zinc-200 dark:hover:bg-[#7C3AED]/20 dark:hover:text-[#D8B4FE]"
            >
              <span className="inline-flex items-center gap-2.5">
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
                )}
                <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
