import json
import os
import urllib.parse
import urllib.request

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import cache
from llm import PROMPT_VERSION, LLMError, build_notes, llm_configured, llm_model
from transcript import extract_video_id, get_transcript_segments, summary_tfidf
from visual import cleanup_frames, extract_frames

try:  # optional: lets `uvicorn main:app` pick up backend/.env
    from dotenv import load_dotenv

    load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))
except ImportError:
    pass


app = FastAPI(title="YouTube Summarizer")
app.add_middleware(
    CORSMiddleware,
    # ponytail: "*" is fine for local personal use; set CORS_ORIGINS=http://localhost:3000 before any public deploy (the backend holds your LLM key)
    allow_origins=[o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",")],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SummarizeRequest(BaseModel):
    url: str
    lang: str = Field(default="fa", pattern="^(fa|en)$")
    mode: str = Field(default="notes", pattern="^(notes|extractive)$")
    style: str = Field(default="notes", pattern="^(notes|short)$")
    refresh: bool = False
    visual: bool = False  # opt-in: sample video frames and let the model read slides/code/diagrams


def video_metadata(video_id: str) -> dict:
    """Public oEmbed call — title/channel for the UI. Fails silently, it's cosmetic."""
    try:
        qs = urllib.parse.urlencode(
            {"url": f"https://www.youtube.com/watch?v={video_id}", "format": "json"}
        )
        with urllib.request.urlopen(f"https://www.youtube.com/oembed?{qs}", timeout=5) as r:
            data = json.load(r)
        return {"title": data.get("title"), "author": data.get("author_name")}
    except Exception:
        return {"title": None, "author": None}


@app.get("/health")
def health():
    return {
        "status": "ok",
        "llm_configured": llm_configured(),
        "model": llm_model() or None,
    }


@app.get("/")
def root():
    return {"message": "Backend is running", **health()}


@app.get("/v1/models")
def list_models():
    # OpenAI-style model list: silences clients probing this backend as an LLM base URL.
    model = llm_model()
    data = [{"id": model, "object": "model", "created": 0, "owned_by": "local"}] if model else []
    return {"object": "list", "data": data}


@app.post("/summarize")
def summarize(request: SummarizeRequest):
    video_id = extract_video_id(request.url)
    if not video_id:
        raise HTTPException(status_code=400, detail="لینک یوتیوب معتبر نیست.")

    cached_transcript = cache.get(cache.transcript_key(video_id))
    if cached_transcript:
        transcript_data = cached_transcript
    else:
        try:
            transcript_data = get_transcript_segments(video_id)
        except Exception as e:
            raise HTTPException(
                status_code=404,
                detail=f"زیرنویس این ویدیو در دسترس نیست (یا ویدیو خصوصی/حذف‌شده است). {e}",
            ) from e
        cache.set(cache.transcript_key(video_id), transcript_data)

    meta = video_metadata(video_id)
    segs = transcript_data["segments"]
    base = {
        "video_id": video_id,
        "title": meta["title"],
        "author": meta["author"],
        "transcript_language": transcript_data["language_code"],
        "is_generated": transcript_data["is_generated"],
        "segment_count": len(segs),
        "duration": segs[-1]["start"] + segs[-1]["duration"] if segs else 0,
    }

    # Offline path: no LLM needed at all (visual mode is LLM-only, ignored here).
    if request.mode == "extractive":
        text = " ".join(s["text"] for s in segs)
        return {**base, "mode": "extractive", "cached": False, "visual": False, "warnings": [], "notes": summary_tfidf(text)}

    if not llm_configured():
        raise HTTPException(
            status_code=503,
            detail=(
                "مدل زبانی تنظیم نشده است. در backend/.env مقادیر LLM_MODEL و LLM_API_KEY "
                "را بگذار (یا برای حالت آفلاین mode=extractive را بفرست)."
            ),
        )

    key = cache.notes_key(video_id, request.lang, request.style, llm_model(), PROMPT_VERSION, visual=request.visual)
    if not request.refresh:
        cached_notes = cache.get(key)
        if cached_notes:
            return {**base, "mode": "notes", "cached": True, "visual": request.visual, "warnings": [], "notes": cached_notes}

    frames, tmpdir = None, None
    warnings = []
    if request.visual:
        try:
            interval = int(os.getenv("VISUAL_INTERVAL_SECONDS", "30"))
            frames, tmpdir = extract_frames(video_id, base["duration"], interval=interval)
        except Exception as e:
            frames = None
            warnings.append(f"پوشش بصری ناموفق بود و یادداشت فقط از روی گفتار ساخته شد: {str(e)[:200]}")

    try:
        try:
            notes, llm_warnings = build_notes(transcript_data, lang=request.lang, style=request.style, frames=frames)
        except LLMError as e:
            hint = {
                503: " (مدل موقتاً شلوغ است؛ چند دقیقه دیگر دوباره تلاش کن.)",
                429: " (سهمیه یا نرخ درخواست پر شده؛ کمی صبر کن یا مدل را عوض کن.)",
            }.get(getattr(e, "status", None), "")
            raise HTTPException(status_code=502, detail=f"خطا در ارتباط با مدل زبانی: {e}{hint}") from e
        if not notes:
            raise HTTPException(status_code=502, detail="مدل زبانی خروجی خالی برگرداند؛ دوباره تلاش کن.")
    finally:
        if tmpdir:
            cleanup_frames(tmpdir)

    warnings.extend(llm_warnings)
    visual_used = bool(frames) and not llm_warnings
    if not warnings:  # don't cache degraded (transcript-only fallback) results under the visual key
        cache.set(key, notes)
    return {**base, "mode": "notes", "cached": False, "visual": visual_used, "warnings": warnings, "notes": notes}
