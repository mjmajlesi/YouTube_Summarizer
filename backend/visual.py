"""Visual content: download the video and sample frames for the vision model.

Only used when the user opts in (visual=true). yt-dlp/imageio-ffmpeg are
imported lazily so normal transcript-only requests never pay for them.
"""
import glob
import os
import shutil
import subprocess
import tempfile


class VisualError(RuntimeError):
    pass


def ffmpeg_exe() -> str:
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as e:
        raise VisualError("ffmpeg not available (install ffmpeg or imageio-ffmpeg)") from e


def plan_frame_timestamps(duration: float, interval: int) -> list:
    return list(range(0, int(duration), interval))


def extract_frames(video_id: str, duration: float, interval: int = 30):
    """Download <=720p and extract one frame per interval. Returns (frames, tmpdir);
    caller must cleanup_frames(tmpdir). frames: [{start, path}] in time order."""
    tmpdir = tempfile.mkdtemp(prefix="ytframes-")
    try:
        import yt_dlp

        opts = {
            # video-only: frames don't need audio, and combined best[] may not exist on modern YouTube
            "format": "bestvideo[height<=720][ext=mp4]/bestvideo[height<=720]/worstvideo",
            "outtmpl": os.path.join(tmpdir, "video.%(ext)s"),
            "quiet": True,
            "no_warnings": True,
            "noplaylist": True,
        }
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(f"https://www.youtube.com/watch?v={video_id}", download=True)
            video_path = ydl.prepare_filename(info)

        cmd = [
            ffmpeg_exe(), "-y", "-i", video_path,
            "-vf", f"fps=1/{interval},scale=1024:-1",
            "-qscale:v", "5",
            os.path.join(tmpdir, "frame_%04d.jpg"),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=900)
        if proc.returncode != 0:
            raise VisualError(f"ffmpeg failed: {proc.stderr[-300:]}")

        files = sorted(glob.glob(os.path.join(tmpdir, "frame_*.jpg")))
        if not files:
            raise VisualError("no frames extracted from video")
        starts = plan_frame_timestamps(duration, interval)
        frames = [
            {"start": float(starts[i]) if i < len(starts) else float(i * interval), "path": p}
            for i, p in enumerate(files)
        ]
        return frames, tmpdir
    except Exception:
        cleanup_frames(tmpdir)
        raise


def frames_for_chunk(frames: list, chunk: dict, max_frames: int = 8) -> list:
    sel = [f for f in frames if chunk["start"] <= f["start"] < chunk["end"]]
    if len(sel) <= max_frames:
        return sel
    idx = [round(i * (len(sel) - 1) / (max_frames - 1)) for i in range(max_frames)]
    return [sel[i] for i in dict.fromkeys(idx)]


def cleanup_frames(tmpdir: str) -> None:
    if tmpdir:
        shutil.rmtree(tmpdir, ignore_errors=True)
