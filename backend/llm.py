"""LLM notes generation over an OpenAI-compatible chat endpoint.

Config via env (backend/.env): LLM_BASE_URL, LLM_API_KEY, LLM_MODEL.
Works with OpenAI, Gemini's OpenAI-compatible endpoint, OpenRouter, Ollama, ...
Stdlib urllib only — no new dependency.
"""
import base64
import json
import os
import time
import urllib.error
import urllib.request

from transcript import chunk_segments, format_ts
from visual import frames_for_chunk

PROMPT_VERSION = "v1"
# Below this, one LLM call over the whole transcript; above it, map-reduce per chunk.
SINGLE_PASS_MAX_CHARS = 25000

LANG_NAMES = {"fa": "Persian (Farsi)", "en": "English"}


class LLMError(RuntimeError):
    pass


def llm_model() -> str:
    return os.getenv("LLM_MODEL", "").strip()


def llm_configured() -> bool:
    return bool(llm_model())


def _base_url() -> str:
    return os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")


def _chat_once(messages: list, temperature: float = 0.2) -> str:
    payload = json.dumps(
        {"model": llm_model(), "messages": messages, "temperature": temperature}
    ).encode()
    headers = {"Content-Type": "application/json"}
    key = os.getenv("LLM_API_KEY", "").strip()
    if key:
        headers["Authorization"] = f"Bearer {key}"
    req = urllib.request.Request(
        _base_url() + "/chat/completions", data=payload, headers=headers, method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as resp:
            data = json.load(resp)
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "replace")[:500]
        err = LLMError(f"LLM API error {e.code}: {body}")
        err.status = e.code
        raise err from e
    except Exception as e:
        raise LLMError(f"LLM request failed: {e!r}") from e
    try:
        return data["choices"][0]["message"]["content"].strip()
    except Exception:
        raise LLMError(f"Unexpected LLM response: {str(data)[:500]}") from None


_RETRYABLE_STATUS = {429, 500, 502, 503, 504}


def chat(messages: list, temperature: float = 0.2) -> str:
    """Retry transient provider errors (503 high-demand, 429, 5xx) with backoff.

    Permanent errors (400/401/403) fail fast. Attempts via LLM_RETRIES (default 3).
    """
    attempts = max(1, int(os.getenv("LLM_RETRIES", "3")))
    for attempt in range(attempts):
        try:
            return _chat_once(messages, temperature)
        except LLMError as e:
            status = getattr(e, "status", None)
            if attempt == attempts - 1 or (status is not None and status not in _RETRYABLE_STATUS):
                raise
            time.sleep(min(2 * (3 ** attempt), 30))  # 2s, 6s, 18s, ...


_GROUNDING = (
    "STRICT GROUNDING RULES:\n"
    "- Use ONLY information present in the transcript. Never invent facts, examples, "
    "names, numbers, or claims that are not said.\n"
    "- If something is unclear or only shown visually (not spoken), write unclear / "
    "'not stated in the speech' instead of guessing.\n"
    "- Copy timestamps EXACTLY as given in the [mm:ss] headers, in Latin digits. Never invent timestamps.\n"
    "- Preserve proper nouns, code, commands and technical terms in their original form.\n"
    "- Explain concepts, do not just name them. Keep examples, caveats and step-by-step "
    "explanations from the video — comprehensive coverage matters more than brevity.\n"
    "- No preamble like 'Here is...'. Start directly with the Markdown output."
)

_NOTES_STRUCTURE = """
Write the final answer in Markdown with exactly this structure (headings translated to the target language):
# <short descriptive title based ONLY on the actual content>
## Overview — what this video is about, who it is for, and its main point (3-5 lines)
## Section map — numbered list of the video's sections, each starting with its [mm:ss] timestamp, one line per section
Then one ### section per section of the video, headed `### [mm:ss] <section title>`, containing:
- the key concepts EXPLAINED in your own words (definitions included),
- concrete examples, numbers, code/commands or steps mentioned in the video,
- important claims, caveats, or common mistakes the speaker warns about.
## Glossary — only terms actually defined/explained in the video: **term** (original English term in parentheses if the video is not in English) — meaning
## Key takeaways & action items — the most important conclusions and anything the viewer is told to do/practice
## Self-check questions — 3-5 questions that test understanding of the video's content
## Answers — numbered answers matching the questions above, grounded in the transcript
"""

_SHORT_STRUCTURE = """
Write the final answer in Markdown with exactly this structure (headings translated to the target language):
# <short descriptive title based ONLY on the actual content>
## At a glance — 5-10 bullet points covering the whole arc of the video, most important first
## Main sections — numbered list, each starting with its [mm:ss] timestamp and one line on what is covered there
## Key takeaways — the 3 most important conclusions
"""


def _target_instruction(lang: str) -> str:
    name = LANG_NAMES.get(lang, "English")
    return (
        f"Write ALL of the output in {name}. Keep technical terms in their original "
        "(usually English) form in parentheses after their first translated mention."
    )


def _map_chunk_text(chunk: dict, lang: str) -> str:
    return (
        "MAP STEP: Extract detailed study notes from ONE chunk of a video transcript.\n"
        f"{_target_instruction(lang)}\n{_GROUNDING}\n"
        "Output plain structured notes (no final structure needed): concepts explained, "
        "definitions, examples, steps/code, claims and caveats — each bullet prefixed "
        "with the [mm:ss] timestamp where it appears in the chunk. Cover everything "
        "in this chunk; do not summarize away details.\n\n"
        f"Chunk [{format_ts(chunk['start'])} - {format_ts(chunk['end'])}]:\n{chunk['text']}"
    )


_VISUAL_INSTRUCTION = (
    "\n\nVISUAL CONTENT: After this text, frames from the video are attached in "
    "chronological order at these timestamps: {stamps}. For each frame extract what is "
    "VISIBLE on screen: transcribe slide text and on-screen code VERBATIM, list diagram/"
    "chart labels, values and the relationships they show. If a frame only shows the "
    "speaker, say so in one short line. Merge visual findings into the chunk notes, each "
    "visual bullet prefixed with its frame timestamp. Never guess text that is not "
    "legible — write 'illegible' instead."
)


def _frame_part(frame: dict) -> dict:
    if "b64" in frame:
        data = frame["b64"]
    else:
        with open(frame["path"], "rb") as fh:
            data = base64.b64encode(fh.read()).decode()
    return {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{data}"}}


def _map_messages(chunk: dict, lang: str, chunk_frames: list) -> list:
    system = {"role": "system", "content": "You extract faithful, detailed notes from a transcript chunk."}
    text = _map_chunk_text(chunk, lang)
    if not chunk_frames:
        return [system, {"role": "user", "content": text}]
    stamps = ", ".join(f"[{format_ts(f['start'])}]" for f in chunk_frames)
    text += _VISUAL_INSTRUCTION.format(stamps=stamps)
    parts = [{"type": "text", "text": text}] + [_frame_part(f) for f in chunk_frames]
    return [system, {"role": "user", "content": parts}]


def _final_prompt(source_text: str, lang: str, style: str) -> str:
    structure = _NOTES_STRUCTURE if style == "notes" else _SHORT_STRUCTURE
    return (
        "FINAL STEP: Turn the material below into learning notes that let someone "
        "learn the FULL content of a video without watching it.\n"
        f"{_target_instruction(lang)}\n{_GROUNDING}\n{structure}\n\n"
        f"Material:\n{source_text}"
    )


def build_notes(transcript_data: dict, lang: str = "fa", style: str = "notes", chat_fn=None, frames=None):
    """Returns (notes, warnings). Single-pass for short transcripts; map-reduce otherwise.

    If frames are given, each chunk's map call also carries that chunk's frames
    (multimodal). Chunks whose model rejects images fall back to transcript-only.

    ponytail: sequential map calls — parallelize chunks if long videos feel slow.
    """
    chat_fn = chat_fn or chat
    segments = transcript_data["segments"]
    total_chars = sum(len(s["text"]) for s in segments)
    chunks = chunk_segments(segments)
    warnings = []

    if (total_chars <= SINGLE_PASS_MAX_CHARS or len(chunks) == 1) and not frames:
        transcript_text = "\n".join(f"[{format_ts(s['start'])}] {s['text']}" for s in segments)
        return chat_fn([
            {"role": "system", "content": "You write complete, faithful learning notes from video transcripts."},
            {"role": "user", "content": _final_prompt(transcript_text, lang, style)},
        ]), warnings

    map_notes = []
    for chunk in chunks:
        chunk_frames = frames_for_chunk(frames, chunk) if frames else []
        try:
            map_notes.append(chat_fn(_map_messages(chunk, lang, chunk_frames)))
        except (LLMError, OSError):
            if not chunk_frames:
                raise
            # Model/provider rejected the images — redo this chunk transcript-only.
            warnings.append(
                f"Vision unavailable for chunk [{format_ts(chunk['start'])}]; transcript-only notes used for it."
            )
            map_notes.append(chat_fn(_map_messages(chunk, lang, [])))
    combined = "\n\n".join(
        f"### [{format_ts(c['start'])}] - [{format_ts(c['end'])}]\n{n}"
        for c, n in zip(chunks, map_notes)
    )
    return chat_fn([
        {"role": "system", "content": "You write complete, faithful learning notes from video transcripts."},
        {"role": "user", "content": _final_prompt(combined, lang, style)},
    ]), warnings
