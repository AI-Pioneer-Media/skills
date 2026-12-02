#!/usr/bin/env python3
"""Build AI Pioneer bilingual ASS subtitles from a compact JSON cue file."""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path


PERCENT_RE = re.compile(r"(\d+(?:\.\d+)?%)")


def ass_time(seconds: float) -> str:
    seconds = max(0.0, float(seconds))
    centiseconds = round(seconds * 100)
    hours, rem = divmod(centiseconds, 360000)
    minutes, rem = divmod(rem, 6000)
    secs, cs = divmod(rem, 100)
    return f"{hours}:{minutes:02d}:{secs:02d}.{cs:02d}"


def plain_ass(text: str) -> str:
    return (
        str(text)
        .replace("{", "（")
        .replace("}", "）")
        .replace("\r", " ")
        .replace("\n", r"\N")
    )


def highlight_percentages(text: str) -> str:
    safe = plain_ass(text)
    return PERCENT_RE.sub(
        lambda match: r"{\c&H004AD8FF&}" + match.group(1) + r"{\c&H00FFFFFF&}",
        safe,
    )


def dialogue(layer: int, start: float, end: float, style: str, text: str) -> str:
    return f"Dialogue: {layer},{ass_time(start)},{ass_time(end)},{style},,0,0,0,,{text}"


def build(data: dict) -> str:
    duration = float(data["duration"])
    if duration <= 0:
        raise ValueError("duration must be positive")

    cues = data.get("cues", [])
    if not cues:
        raise ValueError("cues must contain at least one subtitle cue")

    lines = [
        "[Script Info]",
        f"Title: {plain_ass(data.get('project_title', 'AI Pioneer bilingual clip'))}",
        "ScriptType: v4.00+",
        "PlayResX: 1080",
        "PlayResY: 1920",
        "ScaledBorderAndShadow: yes",
        "WrapStyle: 0",
        "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        "Style: CaptionZH,Microsoft YaHei,58,&H00FFFFFF,&H004AD5FF,&H00101010,&H64000000,-1,0,0,0,100,100,0,0,1,6,2,2,65,65,470,1",
        "Style: CaptionEN,Arial,44,&H00FFFFFF,&H00FFFFFF,&H00101010,&H64000000,-1,0,0,0,100,100,0,0,1,3.5,1,8,55,55,1482,1",
        "Style: Title,Microsoft YaHei,48,&H00FFFFFF,&H004AD5FF,&H00101010,&H50000000,-1,0,0,0,100,100,0,0,1,5,1,8,60,60,155,1",
        "Style: Watermark,Microsoft YaHei,27,&H00FFFFFF,&H00FFFFFF,&H00101010,&H00000000,-1,0,0,0,100,100,1,0,1,2,0,9,30,38,52,1",
        "Style: Source,Microsoft YaHei,22,&H00E8E8E8,&H00E8E8E8,&H00101010,&H00000000,0,0,0,0,100,100,0,0,1,2,0,1,34,30,55,1",
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ]

    title = data.get("title")
    if title:
        title_end = min(duration, float(title.get("end", 4.0)))
        title_text = plain_ass(title.get("line1", ""))
        line2 = highlight_percentages(title.get("line2", ""))
        if line2:
            title_text += rf"\N{{\fs82}}{line2}"
        lines.append(dialogue(2, 0, title_end, "Title", rf"{{\fad(120,250)}}{title_text}"))

    lines.append(dialogue(3, 0, duration, "Watermark", plain_ass(data.get("watermark", "AI PIONEER"))))
    lines.append(dialogue(3, 0, duration, "Source", plain_ass(data.get("source", "Source: YouTube"))))

    last_end = 0.0
    for index, cue in enumerate(cues, start=1):
        start = float(cue["start"])
        end = float(cue["end"])
        if not (0 <= start < end <= duration + 0.05):
            raise ValueError(f"cue {index} has invalid range {start}..{end}")
        if start + 0.001 < last_end:
            raise ValueError(f"cue {index} overlaps the previous cue")
        zh = cue.get("zh")
        en = cue.get("en")
        if not zh or not en:
            raise ValueError(f"cue {index} must contain non-empty zh and en")
        lines.append(dialogue(4, start, min(end, duration), "CaptionZH", highlight_percentages(zh)))
        lines.append(dialogue(5, start, min(end, duration), "CaptionEN", plain_ass(en)))
        last_end = end

    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("input", type=Path, help="JSON file containing duration and cues")
    parser.add_argument("output", type=Path, help="ASS file to write")
    args = parser.parse_args()

    data = json.loads(args.input.read_text(encoding="utf-8"))
    result = build(data)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(result, encoding="utf-8-sig", newline="\n")
    print(f"Wrote {args.output} ({len(data.get('cues', []))} bilingual cues)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
