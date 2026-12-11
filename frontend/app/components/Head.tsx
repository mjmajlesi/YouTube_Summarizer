export default function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-white/70 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/70">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-rose-600 to-red-500 shadow-lg shadow-rose-600/30">
            <svg className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5v14l11-7Z" />
            </svg>
          </span>
          <span>
            <span className="block text-base font-black leading-5">یادداشت‌یار یوتیوب</span>
            <span className="mt-0.5 block text-[11px] font-medium tracking-wide text-zinc-500">YouTube Notes</span>
          </span>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-600 ring-1 ring-rose-200/70 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20 sm:inline-flex">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" />
          یادگیری سریع، بدون تماشای ویدیو
        </span>
      </div>
    </header>
  );
}
