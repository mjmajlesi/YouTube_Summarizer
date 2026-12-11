import re
from urllib.parse import parse_qs, urlparse

from youtube_transcript_api import YouTubeTranscriptApi

_VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")


def extract_video_id(url: str):
    url = (url or "").strip()
    if _VIDEO_ID_RE.match(url):
        return url
    parsed = urlparse(url if "://" in url else "https://" + url)
    host = parsed.netloc.lower()
    for prefix in ("www.", "m."):
        if host.startswith(prefix):
            host = host[len(prefix):]

    if host == "youtu.be":
        return parsed.path.lstrip("/").split("/")[0] or None

    if host in ("youtube.com", "music.youtube.com", "youtube-nocookie.com"):
        for prefix in ("/shorts/", "/live/", "/embed/", "/v/"):
            if parsed.path.startswith(prefix):
                return parsed.path[len(prefix):].split("/")[0] or None
        return parse_qs(parsed.query).get("v", [None])[0]

    return None


def get_transcript_segments(video_id: str) -> dict:
    """Fetch transcript keeping timestamps/language. Prefers fa, then en, then anything."""
    ytt_api = YouTubeTranscriptApi()
    try:
        fetched = ytt_api.fetch(video_id, languages=["fa", "en"])
    except Exception:
        transcript_list = ytt_api.list(video_id)
        try:
            transcript = transcript_list.find_transcript(["fa", "en"])
        except Exception:
            transcript = next(iter(transcript_list), None)
            if transcript is None:
                raise Exception("No transcripts available for this video") from None
        fetched = transcript.fetch()

    segments = [
        {"start": float(s.start), "duration": float(s.duration), "text": s.text.strip()}
        for s in fetched.snippets
        if s.text.strip()
    ]
    if not segments:
        raise Exception("No transcripts available for this video")
    return {
        "video_id": video_id,
        "language": fetched.language,
        "language_code": fetched.language_code,
        "is_generated": fetched.is_generated,
        "segments": segments,
    }


def getTranscript(video_id: str) -> str:
    """Back-compat: plain joined text."""
    return " ".join(s["text"] for s in get_transcript_segments(video_id)["segments"])


def format_ts(seconds: float) -> str:
    s = int(seconds)
    h, rem = divmod(s, 3600)
    m, sec = divmod(rem, 60)
    return f"{h}:{m:02d}:{sec:02d}" if h else f"{m:02d}:{sec:02d}"


def _make_chunk(segs: list) -> dict:
    return {
        "start": segs[0]["start"],
        "end": segs[-1]["start"] + segs[-1].get("duration", 0),
        "text": "\n".join(f"[{format_ts(s['start'])}] {s['text']}" for s in segs),
    }


def chunk_segments(segments: list, max_seconds: float = 180, max_chars: int = 6000) -> list:
    """Group segments into ~3-minute chunks, carrying the last segment over as context."""
    chunks, cur, cur_chars = [], [], 0
    for seg in segments:
        if cur and (seg["start"] - cur[0]["start"] >= max_seconds or cur_chars + len(seg["text"]) > max_chars):
            chunks.append(_make_chunk(cur))
            cur = [cur[-1]]  # 1-segment overlap so chunk boundaries keep context
            cur_chars = len(cur[0]["text"]) + 12
            if seg["start"] - cur[0]["start"] >= max_seconds or cur_chars + len(seg["text"]) > max_chars:
                cur, cur_chars = [], 0
        cur.append(seg)
        cur_chars += len(seg["text"]) + 12
    if cur:
        chunks.append(_make_chunk(cur))
    return chunks


def summary_tfidf(text: str, max_len: int = 5) -> str:
    """Offline extractive fallback: TF-IDF-score sentences, keep top-k in original order."""
    text = text.strip()
    if not text:
        return ""

    sentences = [s.strip() for s in re.split(r"(?<=[.!?؟])\s+", text) if s.strip()]
    if len(sentences) <= max_len:
        return " ".join(sentences)

    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        import numpy as np
    except ImportError:
        return " ".join(sentences[:max_len])

    for stop in ("english", None):
        try:
            vectorizer = TfidfVectorizer(stop_words=stop)
            tfidf = vectorizer.fit_transform(sentences)
            break
        except ValueError:
            continue
    else:
        return " ".join(sentences[:max_len])

    scores = np.asarray(tfidf.sum(axis=1)).ravel()
    top = sorted(np.argsort(scores)[-max_len:])
    return " ".join(sentences[i] for i in top)


# Back-compat alias (old name)
summary = summary_tfidf
