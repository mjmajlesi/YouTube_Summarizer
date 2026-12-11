"use client";
import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Header from "./components/Head";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const HISTORY_KEY = "ytsummarizer:history:v1";

type ApiResult = {
  video_id: string;
  title: string | null;
  author: string | null;
  transcript_language: string;
  is_generated: boolean;
  segment_count: number;
  duration: number;
  mode: "notes" | "extractive";
  cached: boolean;
  visual?: boolean;
  warnings?: string[];
  notes: string;
};

type HistoryItem = ApiResult & { url: string; lang: string; style: string; ts: number };

function fmt(sec: number): string {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return h ? `${h}:${mm}:${String(ss).padStart(2, "0")}` : `${mm}:${String(ss).padStart(2, "0")}`;
}

function langLabel(code: string): string {
  if (code.startsWith("fa")) return "فارسی";
  if (code.startsWith("en")) return "English";
  return code;
}

// Bare [mm:ss] / [h:mm:ss] in the notes become seek links to that moment in the video.
function linkifyTimestamps(md: string, videoId: string): string {
  return md.replace(/\[(\d{1,2}:\d{2}(?::\d{2})?)\](?!\()/g, (_, t: string) => {
    const p = t.split(":").map(Number);
    const sec = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
    return `[${t}](https://www.youtube.com/watch?v=${videoId}&t=${sec}s)`;
  });
}

function loadHistory(): HistoryItem[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]") as HistoryItem[];
  } catch {
    return [];
  }
}

/* ---------- tiny inline icons (stroke paths, lucide-style) ---------- */
const P = {
  link: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
  sparkles: "M12 3l1.9 5.9L20 11l-6.1 2.1L12 19l-1.9-5.9L4 11l6.1-2.1L12 3Z",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z",
  refresh: "M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6",
  copy: "M9 9h11v11H9Z M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1",
  check: "M20 6 9 17l-5-5",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
  external: "M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 6v6l4 2",
  alert: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3ZM12 9v4M12 17h.01",
  trash: "M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
  history: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5M12 7v5l4 2",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z M14 2v6h6 M9 13h6M9 17h6",
};

function I({ d, className = "h-4 w-4", circle = false }: { d: string; className?: string; circle?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
      {circle && <circle cx="12" cy="12" r="3" />}
    </svg>
  );
}

function Badge({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${className}`}>
      {children}
    </span>
  );
}

function Seg<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div>
      <span className="mb-1.5 block text-xs font-bold text-zinc-500 dark:text-zinc-400">{label}</span>
      <div className="flex rounded-2xl bg-zinc-100/90 p-1 ring-1 ring-black/5 dark:bg-zinc-800/80 dark:ring-white/5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 ${
              value === o.value
                ? "bg-white text-zinc-900 shadow-sm ring-1 ring-black/5 dark:bg-zinc-900 dark:text-white dark:ring-white/10"
                : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  title,
  desc,
  badge,
  icon,
  disabled = false,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title: string;
  desc: string;
  badge?: string;
  icon: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`flex items-center gap-3 rounded-2xl border p-3.5 text-start transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 disabled:cursor-not-allowed disabled:opacity-45 ${
        checked
          ? "border-rose-500/40 bg-rose-50/80 dark:border-rose-400/30 dark:bg-rose-500/10"
          : "border-zinc-200 bg-white/60 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/40 dark:hover:border-zinc-700"
      }`}
    >
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition ${
          checked ? "bg-gradient-to-br from-rose-600 to-red-500 text-white shadow-md shadow-rose-600/25" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-300"
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
          {title}
          {badge && (
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-rose-600 ring-1 ring-rose-200 dark:bg-zinc-900 dark:text-rose-300 dark:ring-rose-400/30">
              {badge}
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-xs leading-5 text-zinc-500 dark:text-zinc-400">{desc}</span>
      </span>
      <span dir="ltr" className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-rose-500" : "bg-zinc-300 dark:bg-zinc-700"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`} />
      </span>
    </button>
  );
}

const actionCls =
  "inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-bold text-zinc-700 transition hover:border-rose-300 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-rose-400/50 dark:hover:text-rose-300";

export default function Home() {
  const [url, setUrl] = useState("");
  const [lang, setLang] = useState<"fa" | "en">("fa");
  const [style, setStyle] = useState<"notes" | "short">("notes");
  const [mode, setMode] = useState<"notes" | "extractive">("notes");
  const [refresh, setRefresh] = useState(false);
  const [visual, setVisual] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ApiResult | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [copied, setCopied] = useState(false);
  const [selectedTs, setSelectedTs] = useState<number | null>(null);

  useEffect(() => setHistory(loadHistory()), []);

  function saveHistory(item: HistoryItem) {
    setHistory((prev) => {
      const next = [
        item,
        ...prev.filter(
          (h) =>
            !(
              h.video_id === item.video_id &&
              h.mode === item.mode &&
              Boolean(h.visual) === Boolean(item.visual)
            )
        ),
      ].slice(0, 20);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        /* quota exceeded — history is best-effort */
      }
      return next;
    });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);
    setCopied(false);
    setSelectedTs(null);
    try {
      const r = await fetch(`${API}/summarize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, lang, style, mode, refresh, visual }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.detail ?? "خطایی رخ داد");
      const data = j as ApiResult;
      const ts = Date.now();
      setResult(data);
      setSelectedTs(ts);
      saveHistory({ ...data, url, lang, style, ts });
    } catch (err: unknown) {
      setError(
        err instanceof TypeError
          ? "ارتباط با سرور برقرار نشد؛ مطمئن شو بک‌اند روی پورت ۸۰۰۰ در حال اجراست."
          : err instanceof Error
            ? err.message
            : "خطا در ارتباط با سرور"
      );
    } finally {
      setLoading(false);
    }
  }

  function copyNotes() {
    if (!result) return;
    navigator.clipboard.writeText(result.notes).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function downloadMd() {
    if (!result) return;
    const blob = new Blob([result.notes], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${result.video_id}-notes.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function openHistory(item: HistoryItem) {
    setResult(item);
    setUrl(item.url);
    setError("");
    setCopied(false);
    setSelectedTs(item.ts);
  }

  function deleteHistory(ts: number) {
    setHistory((prev) => {
      const next = prev.filter((h) => h.ts !== ts);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      return next;
    });
    if (selectedTs === ts) setSelectedTs(null);
  }

  return (
    <div className="relative min-h-screen overflow-x-clip text-zinc-900 dark:text-zinc-50">
      <div aria-hidden="true" className="pointer-events-none absolute -top-36 right-[18%] -z-0 h-80 w-80 rounded-full bg-rose-500/15 blur-3xl dark:bg-rose-500/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-[12%] -z-0 h-72 w-72 rounded-full bg-violet-500/15 blur-3xl dark:bg-violet-500/10" />
      <Header />

      <main className="relative mx-auto w-full max-w-6xl px-4 pb-10 sm:px-6">
        {/* Hero */}
        <section className="pt-12 text-center sm:pt-16">
          <Badge className="bg-white/80 text-rose-600 ring-rose-200/80 backdrop-blur dark:bg-zinc-900/80 dark:text-rose-300 dark:ring-rose-400/25">
            <I d={P.sparkles} className="h-3.5 w-3.5" />
            بدون نیاز به تماشای ویدیو
          </Badge>
          <h1 className="mx-auto mt-5 max-w-2xl text-4xl font-black leading-[1.25] sm:text-5xl sm:leading-[1.2]">
            از ویدیو تا{" "}
            <span className="bg-gradient-to-l from-rose-600 via-red-500 to-violet-600 bg-clip-text text-transparent">
              یادداشت کامل
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-8 text-zinc-500 dark:text-zinc-400 sm:text-base sm:leading-9">
            لینک یوتیوب را بده؛ گفتار ویدیو به یک جزوه‌ی ساخت‌یافته‌ی فارسی تبدیل می‌شود —
            با تایم‌استمپ‌هایی که با یک کلیک تو را به همان لحظه‌ی ویدیو می‌برند.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-zinc-600 dark:text-zinc-300">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-black/5 backdrop-blur dark:bg-zinc-900/70 dark:ring-white/10">
              <I d={P.clock} className="h-3.5 w-3.5 text-rose-500" /> تایم‌استمپ کلیک‌پذیر
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-black/5 backdrop-blur dark:bg-zinc-900/70 dark:ring-white/10">
              <I d={P.eye} className="h-3.5 w-3.5 text-violet-500" circle /> پوشش بصری اختیاری
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-black/5 backdrop-blur dark:bg-zinc-900/70 dark:ring-white/10">
              <I d={P.download} className="h-3.5 w-3.5 text-emerald-500" /> خروجی Markdown
            </span>
          </div>
        </section>

        {/* Composer */}
        <form
          onSubmit={onSubmit}
          className="mx-auto mt-9 max-w-3xl rounded-[28px] border border-white/60 bg-white/75 p-4 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.35)] ring-1 ring-black/5 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-900/70 dark:ring-white/5 sm:p-6"
        >
          <label htmlFor="yt-url" className="sr-only">
            لینک ویدیوی یوتیوب
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div dir="ltr" className="relative flex-1">
              <I d={P.link} className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-zinc-400" />
              <input
                id="yt-url"
                dir="ltr"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                autoFocus
                className="h-[52px] w-full rounded-2xl border-0 bg-zinc-100/90 pl-12 pr-4 text-left text-sm text-zinc-900 outline-none ring-1 ring-transparent transition placeholder:text-zinc-400 focus:bg-white focus:ring-2 focus:ring-rose-500/70 dark:bg-zinc-800 dark:text-white dark:focus:bg-zinc-800"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !url.trim()}
              className="inline-flex h-[52px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-rose-600 to-red-500 px-6 text-sm font-extrabold text-white shadow-lg shadow-rose-600/25 transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  در حال ساخت…
                </>
              ) : (
                <>
                  <I d={P.sparkles} className="h-4 w-4" />
                  یادداشت بساز
                </>
              )}
            </button>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className={mode === "extractive" ? "sm:col-span-2" : ""}>
              <Seg
                label="نوع خروجی"
                value={mode}
                onChange={(v) => {
                  setMode(v);
                  if (v === "extractive") setVisual(false);
                }}
                options={[
                  { value: "notes", label: "یادداشت آموزشی" },
                  { value: "extractive", label: "خلاصه آفلاین" },
                ]}
              />
            </div>
            {mode === "notes" && (
              <Seg
                label="عمق یادداشت"
                value={style}
                onChange={setStyle}
                options={[
                  { value: "notes", label: "یادداشت کامل" },
                  { value: "short", label: "خلاصه کوتاه" },
                ]}
              />
            )}
            <Seg
              label="زبان خروجی"
              value={lang}
              onChange={setLang}
              options={[
                { value: "fa", label: "فارسی" },
                { value: "en", label: "English" },
              ]}
            />
          </div>
          <p className="mt-2 text-[11px] leading-5 text-zinc-400 dark:text-zinc-500">
            {mode === "notes"
              ? "یادداشت آموزشی با مدل زبانی ساخته می‌شود؛ روی کل گفتار ویدیو و با ارجاع تایم‌استمپ."
              : "خلاصه‌ی آفلاین بدون مدل زبانی و فقط با TF-IDF ساخته می‌شود؛ سریع و بدون کلید API."}
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Toggle
              checked={visual}
              onChange={setVisual}
              disabled={mode === "extractive"}
              title="پوشش محتوای بصری"
              desc="خواندن اسلاید، کد روی صفحه و نمودار از فریم‌های ویدیو"
              badge="کندتر • دقیق‌تر"
              icon={<I d={P.eye} className="h-5 w-5" circle />}
            />
            <Toggle
              checked={refresh}
              onChange={setRefresh}
              title="ساخت دوباره"
              desc="نادیده‌گرفتن کش و تولید تازه‌ی یادداشت"
              icon={<I d={P.refresh} className="h-5 w-5" />}
            />
          </div>
        </form>

        {error && (
          <div role="alert" className="mx-auto mt-5 flex max-w-3xl items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-7 text-red-700 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300">
            <I d={P.alert} className="mt-1 h-4.5 w-4.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading && (
          <section role="status" aria-live="polite" className="mx-auto mt-6 max-w-3xl rounded-[24px] border border-zinc-200/80 bg-white/70 p-5 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/60 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              {["دریافت زیرنویس", mode === "notes" && visual ? "تحلیل گفتار و فریم‌ها" : "تحلیل گفتار", "ساخت یادداشت نهایی"].map((s, i) => (
                <span key={s} className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600 ring-1 ring-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" style={{ animationDelay: `${i * 0.25}s` }} />
                  {s}
                </span>
              ))}
            </div>
            <p className="mt-4 text-sm leading-7 text-zinc-500 dark:text-zinc-400">
              در حال دریافت زیرنویس و ساخت یادداشت… برای ویدیوهای طولانی ممکن است چند دقیقه طول بکشد.
              {mode === "notes" && visual && " حالت بصری فعال است: ویدیو دانلود و فریم‌هایش تحلیل می‌شوند، پس کمی بیشتر صبر کن."}
            </p>
            <div aria-hidden="true" className="mt-5 space-y-3">
              {["w-3/4", "w-full", "w-5/6", "w-2/3"].map((w, i) => (
                <div key={w} className={`h-3.5 animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-800 ${w}`} style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </div>
          </section>
        )}

        {result && (
          <section aria-live="polite" className="mx-auto mt-8 max-w-4xl overflow-hidden rounded-[28px] border border-zinc-200/80 bg-white/80 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.35)] ring-1 ring-black/5 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/70 dark:ring-white/5">
            <div className="grid sm:grid-cols-[300px_1fr]">
              <div className="relative aspect-video bg-zinc-100 dark:bg-zinc-800 sm:aspect-auto sm:min-h-[218px]">
                <Image
                  src={`https://i.ytimg.com/vi/${result.video_id}/hqdefault.jpg`}
                  alt={result.title ?? "بندانگشتی ویدیو"}
                  fill
                  sizes="(max-width: 640px) 100vw, 300px"
                  className="object-cover"
                />
                <span dir="ltr" className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
                  <I d={P.clock} className="h-3 w-3" />
                  {fmt(result.duration)}
                </span>
              </div>
              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge className={result.mode === "notes" ? "bg-violet-100 text-violet-700 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-400/25" : "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700"}>
                    <I d={result.mode === "notes" ? P.sparkles : P.file} className="h-3 w-3" />
                    {result.mode === "notes" ? "یادداشت هوش مصنوعی" : "خلاصه آفلاین TF-IDF"}
                  </Badge>
                  {result.visual && (
                    <Badge className="bg-rose-100 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25">
                      <I d={P.eye} className="h-3 w-3" circle /> با محتوای بصری
                    </Badge>
                  )}
                  {result.is_generated && (
                    <Badge className="bg-amber-100 text-amber-700 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25">
                      زیرنویس خودکار
                    </Badge>
                  )}
                  {result.cached && (
                    <Badge className="bg-emerald-100 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25">
                      <I d={P.check} className="h-3 w-3" /> از کش
                    </Badge>
                  )}
                </div>
                {result.title && <h2 className="mt-3 text-xl font-extrabold leading-9">{result.title}</h2>}
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs leading-6 text-zinc-500 dark:text-zinc-400">
                  {result.author && <span>کانال: <span className="font-bold text-zinc-700 dark:text-zinc-200">{result.author}</span></span>}
                  <span>زبان زیرنویس: {langLabel(result.transcript_language)}</span>
                  <span>{result.segment_count.toLocaleString("fa-IR")} بخش گفتار</span>
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button onClick={copyNotes} className={actionCls + (copied ? " border-emerald-300 text-emerald-600 dark:border-emerald-400/40 dark:text-emerald-300" : "")}>
                    <I d={copied ? P.check : P.copy} className="h-3.5 w-3.5" />
                    {copied ? "کپی شد" : "کپی متن"}
                  </button>
                  <button onClick={downloadMd} className={actionCls}>
                    <I d={P.download} className="h-3.5 w-3.5" />
                    دانلود فایل ‎.md
                  </button>
                  <a href={`https://www.youtube.com/watch?v=${result.video_id}`} target="_blank" rel="noreferrer" className={actionCls}>
                    <I d={P.external} className="h-3.5 w-3.5" />
                    دیدن ویدیو در یوتیوب
                  </a>
                </div>
              </div>
            </div>

            {result.warnings && result.warnings.length > 0 && (
              <div className="mx-5 mb-2 mt-1 space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/10 dark:text-amber-200 sm:mx-6">
                {result.warnings.map((w, i) => (
                  <p key={i} className="flex items-start gap-2">
                    <I d={P.alert} className="mt-1 h-3.5 w-3.5 shrink-0" />
                    <span>{w}</span>
                  </p>
                ))}
              </div>
            )}

            <article className="notes-md border-t border-zinc-100 bg-white/60 px-5 py-6 dark:border-zinc-800 dark:bg-zinc-950/30 sm:px-8">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  a: ({ href, children }) => (
                    <a href={href} target="_blank" rel="noreferrer">
                      {children}
                    </a>
                  ),
                }}
              >
                {linkifyTimestamps(result.notes, result.video_id)}
              </ReactMarkdown>
            </article>
            <p className="border-t border-zinc-100 px-5 py-4 text-xs leading-6 text-zinc-400 dark:border-zinc-800 dark:text-zinc-500 sm:px-8">
              این یادداشت از روی گفتار (زیرنویس) ساخته شده و در حالت بصری، فریم‌های ویدیو هم تحلیل شده‌اند؛
              با این حال لحظه‌های سریع یا متن خیلی ریز روی صفحه ممکن است پوشش داده نشده باشند. روی هر تایم‌استمپ کلیک کن تا همان لحظه‌ی ویدیو باز شود.
            </p>
          </section>
        )}

        {!result && !loading && (
          <section aria-label="نحوه‌ی کار" className="mx-auto mt-12 grid max-w-4xl gap-3 sm:grid-cols-3">
            {[
              { icon: P.link, grad: "from-rose-600 to-red-500 shadow-rose-600/25", title: "۱. لینک را بده", desc: "لینک هر ویدیوی یوتیوبی را وارد کن؛ زیرنویسش خودکار خوانده می‌شود." },
              { icon: P.eye, grad: "from-violet-600 to-purple-500 shadow-violet-600/25", title: "۲. تحلیل گفتار و تصویر", desc: "گفتار کامل پوشش داده می‌شود و در صورت نیاز، فریم‌های ویدیو هم خوانده می‌شوند." },
              { icon: P.file, grad: "from-emerald-600 to-teal-500 shadow-emerald-600/25", title: "۳. یادداشت بگیر", desc: "یک جزوه‌ی ساخت‌یافته‌ی فارسی با تایم‌استمپ تحویل بگیر؛ آماده‌ی کپی و دانلود." },
            ].map((s) => (
              <div key={s.title} className="rounded-3xl border border-zinc-200/80 bg-white/70 p-5 backdrop-blur transition hover:-translate-y-0.5 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900/60">
                <span className={`grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg ${s.grad}`}>
                  <I d={s.icon} className="h-5 w-5" circle={s.icon === P.eye} />
                </span>
                <h3 className="mt-4 text-sm font-extrabold">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-6 text-zinc-500 dark:text-zinc-400">{s.desc}</p>
              </div>
            ))}
          </section>
        )}

        {history.length > 0 && (
          <section className="mx-auto mt-12 max-w-4xl">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2.5 text-base font-extrabold">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-zinc-900">
                  <I d={P.history} className="h-4 w-4" />
                </span>
                تاریخچه
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-bold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-300">
                  {history.length.toLocaleString("fa-IR")}
                </span>
              </h3>
              <button
                onClick={() => {
                  setHistory([]);
                  setSelectedTs(null);
                  localStorage.removeItem(HISTORY_KEY);
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-bold text-red-500 transition hover:bg-red-50 dark:hover:bg-red-500/10"
              >
                <I d={P.trash} className="h-3.5 w-3.5" />
                پاک‌کردن همه
              </button>
            </div>
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {history.map((h) => (
                <li
                  key={h.ts}
                  className={`group relative flex rounded-3xl border bg-white/70 p-3 backdrop-blur transition hover:-translate-y-0.5 hover:shadow-lg dark:bg-zinc-900/60 ${
                    selectedTs === h.ts
                      ? "border-rose-500/50 ring-2 ring-rose-500/40 dark:border-rose-400/40"
                      : "border-zinc-200/80 dark:border-zinc-800"
                  }`}
                >
                  <button onClick={() => openHistory(h)} className="flex min-w-0 flex-1 items-center gap-3 text-start focus-visible:outline-none">
                    <span className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-2xl bg-zinc-100 dark:bg-zinc-800 sm:w-28">
                      <Image
                        src={`https://i.ytimg.com/vi/${h.video_id}/hqdefault.jpg`}
                        alt=""
                        fill
                        sizes="112px"
                        className="object-cover transition duration-300 group-hover:scale-105"
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold leading-6">{h.title ?? h.video_id}</span>
                      <span className="mt-1 block text-[11px] leading-5 text-zinc-500 dark:text-zinc-400">
                        {new Date(h.ts).toLocaleDateString("fa-IR")} · {h.mode === "notes" ? "یادداشت" : "خلاصه آفلاین"}
                        {h.visual ? " · بصری" : ""} · <span dir="ltr">{fmt(h.duration)}</span>
                      </span>
                    </span>
                  </button>
                  <button
                    onClick={() => deleteHistory(h.ts)}
                    className="grid h-8 w-8 shrink-0 place-items-center self-start rounded-full text-zinc-400 transition hover:bg-red-50 hover:text-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 dark:hover:bg-red-500/10"
                    aria-label={`حذف «${h.title ?? h.video_id}» از تاریخچه`}
                  >
                    <I d={P.trash} className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="mt-14 text-center text-xs leading-6 text-zinc-400 dark:text-zinc-500">
          یادداشت‌یار • تاریخچه و کش روی مرورگر خودت می‌ماند • برای یادگیری سریع، بدون نیاز به تماشای کامل ویدیو
        </footer>
      </main>
    </div>
  );
}
