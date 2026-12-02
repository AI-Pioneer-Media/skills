#!/usr/bin/env python3
"""Validate an AI Pioneer video and its two cover images with ffprobe."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path


def run_probe(ffprobe: str, path: Path) -> dict:
    command = [
        ffprobe,
        "-v",
        "error",
        "-show_entries",
        "format=duration,size:stream=index,codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels",
        "-of",
        "json",
        str(path),
    ]
    completed = subprocess.run(command, check=True, capture_output=True, text=True)
    return json.loads(completed.stdout)


def fps_value(rate: str) -> float:
    numerator, denominator = rate.split("/", 1)
    return float(numerator) / float(denominator)


def validate_video(probe: dict, errors: list[str]) -> dict:
    streams = probe.get("streams", [])
    video = next((s for s in streams if s.get("codec_type") == "video"), None)
    audio = next((s for s in streams if s.get("codec_type") == "audio"), None)
    if not video:
        errors.append("video stream is missing")
        return {}
    if (video.get("width"), video.get("height")) != (1080, 1920):
        errors.append(f"video dimensions are {video.get('width')}x{video.get('height')}, expected 1080x1920")
    if video.get("codec_name") != "h264":
        errors.append(f"video codec is {video.get('codec_name')}, expected h264")
    fps = fps_value(video.get("r_frame_rate", "0/1"))
    if not 29.8 <= fps <= 30.2:
        errors.append(f"frame rate is {fps:.3f}, expected approximately 30")
    if not audio:
        errors.append("audio stream is missing")
    else:
        if audio.get("codec_name") != "aac":
            errors.append(f"audio codec is {audio.get('codec_name')}, expected aac")
        if str(audio.get("sample_rate")) != "48000":
            errors.append(f"audio sample rate is {audio.get('sample_rate')}, expected 48000")
    duration = float(probe.get("format", {}).get("duration", 0))
    if duration <= 0:
        errors.append("video duration is not positive")
    return {"duration": duration, "fps": fps}


def validate_cover(probe: dict, expected: tuple[int, int], label: str, errors: list[str]) -> None:
    stream = next((s for s in probe.get("streams", []) if s.get("codec_type") == "video"), None)
    if not stream:
        errors.append(f"{label} has no image stream")
        return
    actual = (stream.get("width"), stream.get("height"))
    if actual != expected:
        errors.append(f"{label} dimensions are {actual[0]}x{actual[1]}, expected {expected[0]}x{expected[1]}")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--video", required=True, type=Path)
    parser.add_argument("--cover-3x4", required=True, type=Path)
    parser.add_argument("--cover-9x16", required=True, type=Path)
    parser.add_argument("--grid-size", choices=("series", "legacy", "auto"), default="auto")
    parser.add_argument("--ffprobe", default="ffprobe")
    args = parser.parse_args()

    ffprobe = str(args.ffprobe)
    if not Path(ffprobe).exists() and not shutil.which(ffprobe):
        print(json.dumps({"ok": False, "errors": [f"ffprobe not found: {ffprobe}"]}, ensure_ascii=False, indent=2))
        return 2

    missing = [str(path) for path in (args.video, args.cover_3x4, args.cover_9x16) if not path.is_file()]
    if missing:
        print(json.dumps({"ok": False, "errors": [f"missing file: {path}" for path in missing]}, ensure_ascii=False, indent=2))
        return 2

    errors: list[str] = []
    summary = validate_video(run_probe(ffprobe, args.video), errors)
    grid = run_probe(ffprobe, args.cover_3x4)
    width = next((s.get("width") for s in grid.get("streams", []) if s.get("codec_type") == "video"), 0)
    series = args.grid_size == "series" or (args.grid_size == "auto" and width == 1086)
    validate_cover(grid, (1086, 1448) if series else (1080, 1440), "3x4 cover", errors)
    validate_cover(run_probe(ffprobe, args.cover_9x16), (1080, 1920), "9x16 cover", errors)
    result = {"ok": not errors, "video": str(args.video), **summary, "errors": errors}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if not errors else 1


if __name__ == "__main__":
    sys.exit(main())
