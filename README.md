<div align="center">

# 🎬 YouTube Summarizer

### یادداشت آموزشی هوشمند ویدیوهای یوتیوب — یاد بگیر، بدون دیدن ویدیو

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)](https://nextjs.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com)
[![Python](https://img.shields.io/badge/Python-3.13-3776AB?style=flat-square&logo=python&logoColor=white)](https://python.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](https://github.com/mjmajlesi/YouTube_Summarizer/pulls)

**لینک یوتیوب بده، یادداشت آموزشی کامل تحویل بگیر — بدون نیاز به دیدن ویدیو.**

[ویژگی‌ها](#-ویژگیها) • [دمو](#-دمو) • [شروع سریع](#-شروع-سریع) • [معماری](#-معماری) • [API](#-api) • [نقشه راه](#-نقشه-راه) • [مشارکت](#-مشارکت)

</div>

---

## ✨ ویژگی‌ها

| قابلیت | وضعیت |
|---|---|
| 🎥 استخراج Transcript با تایم‌استمپ (اولویت `fa` ← `en` ← هر زبان) | ✅ |
| 📚 یادداشت آموزشی کامل با LLM: نمای کلی، سرفصل‌ها، مفاهیم+مثال، واژه‌نامه، جمع‌بندی، خودآزمایی | ✅ |
| 🌐 خروجی مستقیم به فارسی یا انگلیسی (بدون مرحله‌ی ترجمه‌ی جدا) | ✅ |
| ⏱️ تایم‌استمپ کلیک‌پذیر — پرش به همان لحظه‌ی ویدیو | ✅ |
| 💾 کش SQLite (ترنسکریپت + یادداشت) + تاریخچه‌ی لوکال + کپی/دانلود `.md` | ✅ |
| 📝 حالت آفلاین TF-IDF (بدون کلید API) | ✅ |
| 📺 پوشش محتوای بصری با Vision: استخراج فریم از ویدیو، خواندن اسلاید/کد/نمودار (opt-in، چک‌باکس «پوشش محتوای بصری») | ✅ |
| 🎧 ویدیو بدون زیرنویس (Whisper) | 🔜 فاز بعد |

---

## 🎥 دمو

> بعد از دیپلوی، GIF اینجا قرار می‌گیرد.

```
YouTube URL → [ خلاصه کن ] → خلاصه فارسی/انگلیسی → [ 🌐 ترجمه به فارسی ]
```

---

## 🧱 معماری

```
لینک یوتیوب ─► زیرنویس با تایم‌استمپ ─► برش به تکه‌های ~۳ دقیقه‌ای
            ─► LLM (map) ─► یادداشت نهایی ساخت‌یافته ─► کش SQLite
                                       └─ حالت آفلاین: TF-IDF
```

**ساختار پروژه:**

```
YouTube_Summarizer/
├── backend/
│   ├── main.py          # FastAPI app + CORS + POST /summarize
│   ├── transcript.py    # استخراج زیرنویس تایم‌استمپ‌دار + چانک‌بندی + TF-IDF آفلاین
│   ├── llm.py           # فراخوانی هر مدل OpenAI-compatible + پرامپت‌های یادداشت (map-reduce)
│   ├── cache.py         # کش SQLite (ترنسکریپت و یادداشت)
│   ├── selftest.py      # تست سبک بدون شبکه:  python selftest.py
│   ├── .env.example     # نمونه‌ی تنظیمات LLM
│   └── requirements.txt
├── frontend/
│   ├── app/
│   │   ├── page.tsx          # فرم + رندر Markdown + تایم‌استمپ کلیک‌پذیر + تاریخچه
│   │   ├── layout.tsx        # فارسی و RTL
│   │   ├── globals.css       # Tailwind v4 + استایل Markdown
│   │   └── components/Head.tsx
│   ├── package.json
│   └── next.config.ts
├── ROADMAP.md
└── README.md
```

---

## 🚀 شروع سریع

### پیش‌نیازها

- Python 3.11+
- Node.js 18+
- یک ویدیو یوتیوب با زیرنویس (یا auto-generated)

### 1) بک‌اند

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
# → http://localhost:8000/docs  (Swagger)
```

### 2) فرانت‌اند

```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

### 3) تنظیم مدل زبانی (برای حالت یادداشت آموزشی)

```bash
cp backend/.env.example backend/.env   # مقادیر LLM_* را پر کن
```

هر سرویس سازگار با OpenAI کار می‌کند: OpenAI، ‏Gemini (endpoint مدل OpenAI‌اش)، ‏OpenRouter، یا Ollama لوکال بدون کلید. بدون کلید، فقط حالت آفلاین TF-IDF در دسترس است.

### 4) متغیر محیطی فرانت (اختیاری)

```bash
# frontend/.env.local
NEXT_PUBLIC_API_URL=http://localhost:8000
```

حالا یک URL مثل `https://www.youtube.com/watch?v=DpbDoRjuWfk` را در فرانت وارد کن.

---

## 🔌 API

### `GET /`

```json
{ "message": "Backend is running" }
```

### `POST /summarize`

```json
// Request
{
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "lang": "fa",           // fa | en — زبان خروجی یادداشت
  "style": "notes",       // notes (کامل) | short (خلاصه کوتاه)
  "mode": "notes",        // notes (LLM) | extractive (آفلاین TF-IDF)
  "refresh": false        // true = نادیده‌گرفتن کش یادداشت
}

// Response 200 (فیلدهای title/author از oEmbed یوتیوب، برای نمایش در UI)
{
  "video_id": "dQw4w9WgXcQ", "title": "...", "author": "...",
  "transcript_language": "en", "is_generated": false,
  "segment_count": 61, "duration": 211.3,
  "mode": "notes", "cached": false,
  "notes": "# عنوان\n\n## نمای کلی\n..."
}

// Errors: 400 لینک نامعتبر · 404 زیرنویس ندارد · 502 خطای مدل · 503 مدل تنظیم نشده
```

```bash
curl -X POST http://localhost:8000/summarize \
  -H "Content-Type: application/json" \
  -d '{"url":"https://www.youtube.com/watch?v=dQw4w9WgXcQ", "mode": "extractive"}'
```

---

## 🗺️ نقشه راه

📄 **[ROADMAP.md](ROADMAP.md)** — وضعیت فعلی و فازهای بعدی (Whisper برای ویدیوهای بدون زیرنویس، Vision برای محتوای بصری، دیپلوی امن).

---

## ⚠️ محدودیت‌ها و نکات امنیتی

- به‌صورت پیش‌فرض یادداشت فقط از روی **گفتار** ساخته می‌شود؛ با فعال‌کردن «پوشش محتوای بصری» فریم‌های ویدیو هم تحلیل می‌شوند و اسلاید/کد/نمودار پوشش داده می‌شود (با سقف کیفیت 720p و فاصله‌ی فریم ۳۰ ثانیه — لحظه‌های سریع یا متن خیلی ریز ممکن است جا بیفتد).
- ویدیو باید **زیرنویس** داشته باشد (دستی یا خودکار یوتیوب)؛ در غیر این صورت خطای 404 می‌گیری.
- بک‌اند کلید LLM تو را نگه می‌دارد — **قبل از دیپلوی عمومی**، `CORS_ORIGINS` را به دامنه‌ی فرانت محدود کن و Auth/rate-limit اضافه کن؛ وگرنه هرکسی می‌تواند با کلید تو مصرف بسازد.

---

## 🛠️ تکنولوژی‌ها

| لایه | تکنولوژی |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, Tailwind v4, TypeScript |
| Backend | FastAPI, Pydantic, youtube-transcript-api |
| یادداشت‌سازی | هر مدل LLM سازگار با OpenAI (OpenAI / Gemini / OpenRouter / Ollama) — مستقیم به زبان مقصد |
| آفلاین | TF-IDF ‏(scikit-learn) |
| کش | SQLite (کتابخانه‌ی استاندارد پایتون) |
| Infra (آینده) | Docker, Vercel, Railway/Render |

---

## 🤝 مشارکت

PRها آزادند! لطفاً هر فاز را در یک برنچ جدا (`feat/phase-1-tfidf`, `feat/phase-2-abstractive`, ...) بزنید.

```bash
git checkout -b feat/phase-1-tfidf
# ... تغییرات ...
git commit -m "feat: tfidf summarizer"
gh pr create
```

---

## 📄 لایسنس

[MIT](LICENSE) — آزاد برای استفاده شخصی و تجاری.

---

<div align="center">

**ساخته شده با ☕ و 🎧 — اگر به دردت خورد ⭐ بده!**

</div>
