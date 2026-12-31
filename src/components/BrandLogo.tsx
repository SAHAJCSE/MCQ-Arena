export const LOGO_ASSET_PATH =
  '/assets/aistudio/file_00000000728892119ee82564e3ebe0d5_97b4bcdd.png';

interface BrandLogoProps {
  variant: 'navbar' | 'main' | 'mark';
}

export function BrandLogo({ variant }: BrandLogoProps) {
  if (variant === 'navbar') {
    return (
      <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap">
        <span className="relative inline-flex h-8 w-9 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-white dark:border-transparent">
          <img
            src={LOGO_ASSET_PATH}
            alt="MCQ Arena"
            className="pointer-events-none absolute left-1/2 -top-[13px] h-[72px] w-[72px] max-w-none -translate-x-1/2 select-none"
          />
        </span>
        <span className="hidden font-display text-[15px] font-bold tracking-tight text-slate-900 sm:inline dark:text-white">
          MCQ <span className="text-[#6D28D9] dark:text-[#A855F7]">Arena</span>
        </span>
      </span>
    );
  }

  if (variant === 'mark') {
    return (
      <span className="relative mx-auto inline-flex h-[74px] w-[86px] shrink-0 overflow-hidden rounded-2xl bg-white shadow-[0_8px_24px_-12px_rgba(109,40,217,0.35)] dark:ring-1 dark:ring-white/10">
        <img
          src={LOGO_ASSET_PATH}
          alt="MCQ Arena"
          className="pointer-events-none absolute left-1/2 -top-[30px] h-[164px] w-[164px] max-w-none -translate-x-1/2 select-none"
        />
      </span>
    );
  }

  return (
    <div className="relative mx-auto h-[128px] w-[204px] overflow-hidden rounded-lg bg-white">
      <img
        src={LOGO_ASSET_PATH}
        alt="MCQ Arena logo"
        className="pointer-events-none absolute left-1/2 -top-[44px] h-[216px] w-[216px] max-w-none -translate-x-1/2 select-none"
      />
    </div>
  );
}
