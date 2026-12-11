<div align="center">

# 🎬 یادداشت‌یار یوتیوب

### YouTube Summarizer — لینک بده، بدون دیدن ویدیو یاد بگیر

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js)](https://nextjs.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com)
[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-v4-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge)](LICENSE)

**لینک ویدیوی یوتیوب را وارد کن؛ یادداشت آموزشی کامل و ساخت‌یافته — مستقیم به فارسی —
با تایم‌استمپ‌هایی که به همان لحظه‌ی ویدیو پرش می‌کنند. بدون نیاز به تماشای ویدیو.**

[✨ ویژگی‌ها](#features) • [⚙️ نحوه کار](#how) • [🚀 شروع سریع](#quickstart) • [🔌 API](#api) • [📺 حالت بصری](#visual) • [🗺️ نقشه راه](#roadmap)

</div>

---

<a id="features"></a>

## ✨ ویژگی‌ها

| قابلیت | توضیح |
|---|---|
| 📚 **یادداشت آموزشی کامل** | نمای کلی، مفاهیم کلیدی + مثال، واژه‌نامه، جمع‌بندی و خودآزمایی — نه یک خلاصه‌ی چندخطی |
| 🌐 **خروجی مستقیم فارسی/انگلیسی** | مدل از ابتدا به زبان مقصد می‌نویسد؛ بدون مرحله‌ی ترجمه‌ی جدا و افت کیفیت |
| ⏱️ **تایم‌استمپ کلیک‌پذیر** | هر `[mm:ss]` در یادداشت به لینک پرش به همان لحظه‌ی ویدیو تبدیل می‌شود |
| 📺 **پوشش محتوای بصری (Vision)** | با حالت بصری، فریم‌های ویدیو هم تحلیل می‌شوند: متن اسلاید، کد روی صفحه و برچسب/مقدار نمودارها |
| 📝 **حالت آفلاین TF-IDF** | بدون کلید API و بدون اینترنتِ مدل — خلاصه‌ی استخراجی سریع با scikit-learn |
| 💾 **کش هوشمند + تاریخچه** | ترنسکریپت و یادداشت در SQLite کش می‌شوند؛ تاریخچه‌ی ۲۰ مورد اخیر روی مرورگر خودت می‌ماند |
| 📋 **خروجی Markdown** | کپی با یک کلیک یا دانلود فایل ‎`.md` — آماده برای Obsidian / Notion / هر ویرایشگر Markdown |
| 🔌 **هر ارائه‌دهنده‌ی سازگار با OpenAI** | OpenAI، Gemini، OpenRouter یا Ollama لوکال — فقط با سه متغیر محیطی |

<a id="how"></a>

## ⚙️ نحوه کار

```mermaid
flowchart LR
    U["کاربر"] --> FE["فرانت‌اند · Next.js"]
    FE -->|"POST /summarize"| BE["بک‌اند · FastAPI"]
    BE --> TR["خواندن زیرنویس با تایم‌استمپ"]
    TR --> CH["تکه‌بندی ~۳ دقیقه‌ای"]
    CH --> MAP["LLM · استخراج یادداشت هر تکه"]
    BE -.->|"visual = روشن"| FR["yt-dlp + ffmpeg · فریم‌گیری"]
    FR -.->|"فریم‌های همان تکه"| MAP
    MAP --> RED["LLM · ترکیب و ساختار نهایی"]
    RED --> MD["یادداشت Markdown"]
    MD --> FE
    BE --> DB[("کش SQLite")]
    CH -.->|"mode = extractive"| TF["TF-IDF آفلاین"]
    TF --> MD
```

1. **زیرنویس** ویدیو با تایم‌استمپ خوانده می‌شود (اولویت: فارسی ← انگلیسی ← هر زبان موجود).
2. برای ویدیوهای بلند، گفتار به تکه‌های حدوداً ۳ دقیقه‌ای برش می‌خورد؛ هر تکه با مدل LLM به یادداشت جزئی تبدیل می‌شود (**map**) و در پایان همه در یک یادداشت نهایی ساخت‌یافته ادغام می‌شوند (**reduce**). ویدیوهای کوتاه در یک پاس پردازش می‌شوند.
3. در **حالت بصری**، فریم‌های ویدیو به تکه‌ی متناظرشان چسبانده می‌شوند تا اسلاید، کد و نمودار هم وارد یادداشت شوند.
4. خروجی مستقیم به زبان انتخابی (فارسی/انگلیسی) نوشته می‌شود و در کش SQLite ذخیره می‌گردد.

<a id="quickstart"></a>

## 🚀 شروع سریع

### پیش‌نیازها

- **Python 3.11+**
- **Node.js 20+**
- یک ویدیوی یوتیوب با زیرنویس (دستی یا خودکار)
- برای حالت بصری: `ffmpeg` — اگر روی سیستم نباشد، از طریق `imageio-ffmpeg` همراه پایپ می‌آید

### ۱) بک‌اند

```bash
cd backend
pip install -r requirements.txt

cp .env.example .env        # در ویندوز: Copy-Item .env.example .env
# مقادیر LLM_* را در .env پر کن (بخش پیکربندی پایین)

uvicorn main:app --reload --port 8000
# → http://localhost:8000/docs  (Swagger UI)
```

### ۲) فرانت‌اند

```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

حالا مرورگر را روی **http://localhost:3000** باز کن، یک لینک یوتیوب وارد کن و «یادداشت بساز» را بزن. 🎉

### متغیر محیطی فرانت (اختیاری)

```bash
# frontend/.env.local — اگر بک‌اند روی آدرس دیگری است
NEXT_PUBLIC_API_URL=http://localhost:8000
```

<a id="config"></a>

## 🔧 پیکربندی

همه‌ی تنظیمات بک‌اند از متغیرهای محیطی می‌آید (فایل `backend/.env.example` را کپی کن):

| متغیر | پیش‌فرض | توضیح |
|---|---|---|
| `LLM_BASE_URL` | — | آدرس پایه‌ی API سازگار با OpenAI |
| `LLM_API_KEY` | — | کلید API ارائه‌دهنده (برای Ollama می‌تواند خالی/ساختگی باشد) |
| `LLM_MODEL` | — | نام دقیق مدل (حساس به حروف کوچک/بزرگ) |
| `LLM_RETRIES` | `3` | تلاش مجدد برای خطاهای موقت (`429` و `5xx`) با backoff |
| `VISUAL_INTERVAL_SECONDS` | `30` | فاصله‌ی فریم‌گیری در حالت بصری (ثانیه) |
| `CORS_ORIGINS` | `*` | مبدأهای مجاز فرانت، جداشده با کاما — قبل از دیپلوی عمومی محدودش کن |

**نمونه‌ی ارائه‌دهنده‌ها:**

| ارائه‌دهنده | `LLM_BASE_URL` | `LLM_MODEL` |
|---|---|---|
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| OpenRouter | `https://openrouter.ai/api/v1` | `google/gemini-2.5-flash` |
| Ollama (لوکال) | `http://localhost:11434/v1` | `qwen2.5:14b` |

> بدون تنظیم مدل، حالت «یادداشت آموزشی» خطای `503` می‌دهد ولی حالت آفلاین TF-IDF بدون هیچ کلیدی کار می‌کند.

<a id="api"></a>

## 🔌 API

| متد و مسیر | توضیح |
|---|---|
| `GET /` | وضعیت بک‌اند + `llm_configured` و نام مدل |
| `GET /health` | سلامت سرویس: `{"status": "ok", ...}` |
| `GET /v1/models` | لیست مدل‌ها با فرمت سازگار با OpenAI (مدل تنظیم‌شده) |
| `POST /summarize` | ساخت یادداشت — بدنه‌ی درخواست پایین |

### `POST /summarize`

```json
// Request
{
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "lang": "fa",            // fa | en — زبان خروجی یادداشت
  "style": "notes",        // notes (یادداشت کامل) | short (خلاصه کوتاه)
  "mode": "notes",         // notes (LLM) | extractive (آفلاین TF-IDF)
  "refresh": false,        // true = نادیده‌گرفتن کش یادداشت
  "visual": false          // true = تحلیل فریم‌های ویدیو (اسلاید/کد/نمودار)
}

// Response 200
{
  "video_id": "dQw4w9WgXcQ",
  "title": "...", "author": "...",
  "transcript_language": "en", "is_generated": false,
  "segment_count": 61, "duration": 211.3,
  "mode": "notes", "cached": false,
  "visual": false, "warnings": [],
  "notes": "# عنوان\n\n## نمای کلی\n..."
}
```

```bash
# یادداشت کامل فارسی
curl -X POST http://localhost:8000/summarize \
  -H "Content-Type: application/json" \
  -d '{"url":"https://www.youtube.com/watch?v=dQw4w9WgXcQ","lang":"fa","mode":"notes"}'

# خلاصه آفلاین، بدون کلید API
curl -X POST http://localhost:8000/summarize \
  -H "Content-Type: application/json" \
  -d '{"url":"https://www.youtube.com/watch?v=dQw4w9WgXcQ","mode":"extractive"}'
```

**خطاها:** `400` لینک نامعتبر · `404` زیرنویس ندارد (یا ویدیو خصوصی/حذف‌شده) · `502` خطا در ارتباط با مدل · `503` مدل زبانی تنظیم نشده

<a id="visual"></a>

## 📺 حالت بصری (Vision)

با فعال‌کردن «پوشش محتوای بصری»، بخش‌هایی از ویدیو که فقط روی صفحه دیده می‌شوند هم وارد یادداشت می‌شوند:

1. ویدیو با `yt-dlp` دانلود می‌شود — فقط تصویر، حداکثر کیفیت 720p، بدون صدا.
2. با `ffmpeg` هر ۳۰ ثانیه یک فریم گرفته می‌شود (`VISUAL_INTERVAL_SECONDS` قابل تغییر است).
3. حداکثر ۸ فریم هر تکه‌ی ۳ دقیقه‌ای، همراه متن همان تکه به مدل داده می‌شود تا متن اسلاید و کد روی صفحه را کلمه‌به‌کلمه و برچسب و مقادیر نمودارها را استخراج کند.
4. اگر دانلود فیل شود یا مدل Vision نداشته باشد، همان تکه فقط از روی گفتار ساخته می‌شود و **هشدارش در خروجی** نمایش داده می‌شود — چیزی خراب نمی‌شود.
5. فایل‌های موقت خودکار پاک می‌شوند و نتیجه در کلید کش جداگانه‌ای ذخیره می‌شود.

> ⚠️ حالت بصری کندتر و پرهزینه‌تر از حالت متنی است و به‌صورت پیش‌فرض **خاموش** است. لحظه‌های سریع بین دو فریم یا متن خیلی ریز روی صفحه (بالای سقف 720p) ممکن است پوشش داده نشوند.

---

## 🧪 تست

بدون نیاز به شبکه و کلید API:

```bash
cd backend
python selftest.py   # → selftest OK
```

---

## 🗂️ ساختار پروژه

```
YouTube_Summarizer/
├── backend/
│   ├── main.py          # اپلیکیشن FastAPI: مسیرها، CORS و POST /summarize
│   ├── transcript.py    # زیرنویس تایم‌استمپ‌دار + چانک‌بندی + فال‌بک TF-IDF
│   ├── llm.py           # کلاینت OpenAI-compatible، پرامپت‌ها و map-reduce یادداشت
│   ├── visual.py        # دانلود ویدیو و فریم‌گیری برای حالت بصری
│   ├── cache.py         # کش SQLite (ترنسکریپت و یادداشت)
│   ├── selftest.py      # تست سبک بدون شبکه
│   ├── .env.example     # نمونه‌ی پیکربندی LLM
│   └── requirements.txt
├── frontend/
│   ├── app/
│   │   ├── page.tsx            # فرم، رندر Markdown، تایم‌استمپ کلیک‌پذیر و تاریخچه
│   │   ├── layout.tsx          # چیدمان فارسی RTL + فونت وزیرمتن
│   │   ├── globals.css         # Tailwind v4، پس‌زمینه و استایل یادداشت
│   │   └── components/Head.tsx # هدر چسبان
│   ├── package.json
│   └── next.config.ts
├── ROADMAP.md
└── README.md
```

## 🛠️ تکنولوژی‌ها

| لایه | تکنولوژی |
|---|---|
| فرانت‌اند | Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · TypeScript · Vazirmatn |
| بک‌اند | FastAPI · Pydantic · `youtube-transcript-api` |
| یادداشت‌سازی | هر مدل LLM سازگار با OpenAI (با retry خودکار برای خطاهای موقت) |
| حالت بصری | `yt-dlp` + `ffmpeg` (`imageio-ffmpeg` به‌عنوان فال‌بک) |
| آفلاین | TF-IDF با scikit-learn |
| کش | SQLite (کتابخانه‌ی استاندارد پایتون) — بدون نیاز به دیتابیس سروری |

<a id="limits"></a>

## ⚠️ محدودیت‌ها و نکات امنیتی

- ویدیو باید **زیرنویس** داشته باشد (دستی یا خودکار یوتیوب)؛ ویدیوهای بدون زیرنویس فعلاً پشتیبانی نمی‌شوند (Whisper در [ROADMAP](ROADMAP.md) هست).
- یادداشت‌ها عمداً فقط از محتوای ویدیو ساخته می‌شوند؛ مدل حق ندارد چیزی از خودش اضافه کند.
- بک‌اند کلید LLM تو را نگه می‌دارد — **قبل از هر دیپلوی عمومی**، `CORS_ORIGINS` را به دامنه‌ی فرانت محدود کن و Auth/rate-limit اضافه کن؛ وگرنه هرکسی می‌تواند با کلید تو مصرف بسازد. فایل `.env` در `.gitignore` هست و هرگز کامیت نمی‌شود.
- `yt-dlp` گاهی از سمت یوتیوب گیر bot-check می‌خورد؛ در حالت بصری در این صورت خودکار به حالت متنی برمی‌گردیم و هشدار می‌گیری.

<a id="roadmap"></a>

## 🗺️ نقشه راه

📄 **[ROADMAP.md](ROADMAP.md)** — وضعیت فعلی و فازهای بعدی: رونویسی Whisper برای ویدیوهای بدون زیرنویس، حذف فریم‌های تکراری با تشخیص تغییر صحنه، پیشرفت زنده برای ویدیوهای خیلی طولانی و دیپلوی امن.

## 🤝 مشارکت

این پروژه یک ابزار شخصی است، ولی PRها آزادند! هر قابلیت را در یک برنچ جدا بیاور:

```bash
git checkout -b feat/my-feature
git commit -m "feat: my awesome feature"
gh pr create
```

## 📄 لایسنس

[MIT](LICENSE) — آزاد برای استفاده‌ی شخصی و تجاری.

---

<div align="center">

**ساخته‌شده برای یادگیری سریع، بدون نیاز به تماشای کامل ویدیو** 🎧
اگر به دردت خورد، یک ⭐ بده — خوشحال می‌شم!

</div>
