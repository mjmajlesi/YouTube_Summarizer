"""Runnable checks, no network/API:  python selftest.py"""
import os
import tempfile

os.environ["CACHE_DB"] = os.path.join(tempfile.mkdtemp(), "test.db")  # before cache import use

import cache
import llm
from llm import build_notes
from visual import frames_for_chunk, plan_frame_timestamps
from transcript import chunk_segments, extract_video_id, format_ts, summary_tfidf

# URL parsing
assert extract_video_id("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s") == "dQw4w9WgXcQ"
assert extract_video_id("https://youtu.be/dQw4w9WgXcQ?si=x") == "dQw4w9WgXcQ"
assert extract_video_id("https://www.youtube.com/shorts/dQw4w9WgXcQ") == "dQw4w9WgXcQ"
assert extract_video_id("youtube.com/watch?v=dQw4w9WgXcQ") == "dQw4w9WgXcQ"
assert extract_video_id("dQw4w9WgXcQ") == "dQw4w9WgXcQ"
assert extract_video_id("https://evil-youtube.com/watch?v=dQw4w9WgXcQ") is None
assert extract_video_id("not a url") is None

# Timestamps
assert format_ts(0) == "00:00" and format_ts(65) == "01:05" and format_ts(3661) == "1:01:01"

# Chunking: 10-min synthetic transcript -> several chunks, starts increasing
segs = [{"start": float(i * 10), "duration": 10.0, "text": f"sentence number {i} about python decorators and closures"} for i in range(60)]
chunks = chunk_segments(segs)
assert len(chunks) >= 3, chunks
assert "[00:00]" in chunks[0]["text"] and chunks[0]["start"] == 0
assert all(chunks[i]["start"] < chunks[i + 1]["start"] for i in range(len(chunks) - 1))

# TF-IDF fallback keeps original order, top-k only
text = " ".join(f"Sentence {i} discusses topic{i} with details." for i in range(20))
out = summary_tfidf(text, max_len=3)
assert 0 < len(out) <= len(text) and out.count(".") >= 1

# Cache roundtrip
cache.set(cache.transcript_key("abc"), {"segments": []})
assert cache.get(cache.transcript_key("abc")) == {"segments": []}
assert cache.notes_key("v", "fa", "notes", "m", "v1") != cache.notes_key("v", "en", "notes", "m", "v1")

# LLM orchestration with a fake chat fn
calls = []


def fake_chat(messages):
    content = messages[-1]["content"]
    calls.append(content)
    return "FAKE_FINAL" if "FINAL STEP" in content else "FAKE_MAP"


small = {"segments": [{"start": 0.0, "duration": 5.0, "text": "hello world this is a short transcript"}]}
_notes, _warn = build_notes(small, chat_fn=fake_chat)
assert _notes == "FAKE_FINAL" and _warn == [] and len(calls) == 1

calls.clear()
big_segs = [{"start": float(i * 30), "duration": 30.0, "text": ("word " * 200)} for i in range(40)]  # >25k chars, 20 min
_notes, _warn = build_notes({"segments": big_segs}, chat_fn=fake_chat)
assert _notes == "FAKE_FINAL" and _warn == []
assert len(calls) > 2 and any("MAP STEP" in c for c in calls)  # map-reduce path taken

# Transient 503s are retried; permanent errors fail fast
state = {"n": 0}


def flaky(messages, temperature=0.2):
    state["n"] += 1
    e = llm.LLMError("503 high demand")
    e.status = 503 if state["n"] < 3 else 200
    if state["n"] < 3:
        raise e
    return "RETRIED_OK"


_orig_once, _orig_sleep = llm._chat_once, llm.time.sleep
llm._chat_once, llm.time.sleep = flaky, lambda _: None
try:
    assert llm.chat([{"role": "user", "content": "x"}]) == "RETRIED_OK" and state["n"] == 3
    state["n"] = 0

    def bad(messages, temperature=0.2):
        state["n"] += 1
        e = llm.LLMError("400 bad model")
        e.status = 400
        raise e

    llm._chat_once = bad
    try:
        llm.chat([{"role": "user", "content": "x"}])
        raise AssertionError("400 should fail fast")
    except llm.LLMError:
        assert state["n"] == 1
finally:
    llm._chat_once, llm.time.sleep = _orig_once, _orig_sleep

# Visual path: frame planning/selection, multimodal map call, text-only fallback
assert plan_frame_timestamps(95, 30) == [0, 30, 60, 90]
assert plan_frame_timestamps(0, 30) == []
assert cache.notes_key("v", "fa", "notes", "m", "v1", visual=True) != cache.notes_key("v", "fa", "notes", "m", "v1")

vdir = tempfile.mkdtemp()
vframes = []
for i in range(3):
    p = os.path.join(vdir, f"f{i}.jpg")
    with open(p, "wb") as fh:
        fh.write(b"\xff\xd8\xff fakejpeg")
    vframes.append({"start": float(i * 30), "path": p})
assert frames_for_chunk(vframes, {"start": 0, "end": 90}) == vframes
assert frames_for_chunk(vframes, {"start": 30, "end": 60}) == [vframes[1]]
assert len(frames_for_chunk(vframes, {"start": 0, "end": 90}, max_frames=2)) == 2

calls.clear()


def fake_visual(messages):
    content = messages[-1]["content"]
    calls.append(content)
    return "MAP_VISUAL" if isinstance(content, list) else "FINAL_VISUAL"


notes_v, warn_v = build_notes(small, chat_fn=fake_visual, frames=vframes)
assert notes_v == "FINAL_VISUAL" and warn_v == []
assert isinstance(calls[0], list) and any(p.get("type") == "image_url" for p in calls[0])


def fake_no_vision(messages):
    content = messages[-1]["content"]
    if isinstance(content, list):
        raise llm.LLMError("model does not support images")
    return "FINAL_FB" if "FINAL STEP" in content else "MAP_TEXT"


notes_f, warn_f = build_notes(small, chat_fn=fake_no_vision, frames=vframes)
assert notes_f == "FINAL_FB" and warn_f  # fell back to transcript-only, with a warning

print("selftest OK")
