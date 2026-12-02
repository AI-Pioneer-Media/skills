"""Package a clean edit into the AI PIONEER red-and-white series."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from PIL import Image
from series_graphics import ASSETS, FONTS, chapter_plate, cover_art, write_captions
from validate_delivery import run_probe, validate_video
from wechat_colors import check_cover_colors, check_video_colors


def draw_covers(config, directory, out, interview=False):
    if interview:
        with Image.open(directory / config["image"]) as original:
            cutout = original.convert("RGBA").getchannel("A").getextrema()[0] < 255
    for name, size in [("cover-3x4.png", (1086, 1448)), ("cover-9x16.png", (1080, 1920))]:
        cover_art(config, size, directory, interview=interview).save(out / name)
        if interview:
            check_cover_colors(out / name, ASSETS / "masthead.png", cutout)


def build_video(config, directory, work, out, args, interview=False):
    video = (directory / config["master"]).resolve(strict=True)
    info = run_probe(args.ffprobe, video)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    if not any(s["codec_type"] == "audio" for s in info["streams"]):
        raise ValueError("Include the finished audio mix in the clean picture master.")
    if v["width"] * 9 != v["height"] * 16 and (v["width"], v["height"]) != (1080, 608):
        raise ValueError("Frame the master at 16:9 or 1080x608 before packaging.")
    probe = subprocess.check_output([args.ffprobe, "-v", "error", "-select_streams", "v:0",
                                    "-show_entries", "stream=duration", "-of", "csv=p=0", str(video)], text=True).strip()
    seconds = float(probe if probe and probe != "N/A" else info["format"]["duration"])
    frames = round(seconds * 30)
    duration = frames / 30
    chapters = config["chapters"]
    starts = [round(c["start"] * 30) for c in chapters]
    if not starts or starts[0] != 0 or sorted(set(starts)) != starts or starts[-1] >= frames:
        raise ValueError("Chapter starts must be strictly increasing from zero, within the master.")
    concat = ["ffconcat version 1.0"]
    for i, (c, a, b) in enumerate(zip(chapters, starts, [*starts[1:], frames])):
        f = f"plate-{i}.png"
        chapter_plate(config["header"], c, interview=interview).save(work / f)
        concat.extend([f"file '{f}'", "option framerate 30", f"duration {(b-a)/30:.9f}"])
    concat.extend([f"file 'plate-{len(chapters)-1}.png'", "option framerate 30"])
    (work / "plates.txt").write_text("\n".join(concat) + "\n", "ascii")
    write_captions(config["cues"], duration, work / "series.ass", out / "bilingual.srt",
                   fixed_sizes=interview)
    (work / "fonts").mkdir()
    for f in FONTS.iterdir():
        if f.suffix in {".otf", ".ttf"}:
            shutil.copy2(f, work / "fonts" / f.name)
    vf = ("[0:v]fps=30,scale=1080:1920:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1[bg];"
          "[1:v]setpts=PTS-STARTPTS,fps=30,scale=1080:608:flags=lanczos:out_color_matrix=bt709:out_range=tv,"
          "format=yuv420p,setsar=1[mid];[bg][mid]overlay=0:672,ass=series.ass:fontsdir=fonts,"
          "setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709[v]")
    subprocess.run([args.ffmpeg, "-v", "error", "-y", "-filter_complex_threads", "3",
                    "-f", "concat", "-safe", "0", "-i", "plates.txt", "-i", str(video),
                    "-filter_complex", vf, "-map", "[v]", "-map", "1:a:0", "-af",
                    f"aresample=48000,apad,atrim=end_sample={frames*1600}",
                    "-t", f"{duration:.9f}", "-c:v", "libx264", "-crf", "18", "-preset", "fast",
                    "-pix_fmt", "yuv420p", "-threads", "6", "-color_primaries", "bt709",
                    "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv", "-c:a", "aac", "-ar", "48000",
                    "-ac", "2", "-b:a", "192k", "-video_track_timescale", "90000", "-movflags",
                    "+faststart", str(out / "video.mp4")], cwd=work, check=True)
    errors = []
    final = run_probe(args.ffprobe, out / "video.mp4")
    report = validate_video(final, errors)
    if abs(report["duration"] - duration) > .04:
        errors.append("Output duration differs from the clean master.")
    if errors:
        raise ValueError("; ".join(errors))
    if interview:
        check_video_colors(out / "video.mp4", args.ffmpeg)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("output", type=Path, help="New delivery directory")
    parser.add_argument("--covers-only", action="store_true")
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument("--ffprobe", default="ffprobe")
    args = parser.parse_args()
    project = args.project.resolve()
    config = json.loads(project.read_text("utf-8-sig"))
    layout = config.get("layout")
    if layout not in (None, "zh-wechat-interview", "documentary"):
        parser.error(f"Unknown layout: {layout}")
    interview = layout == "zh-wechat-interview" or (layout is None and "guest" in config.get("header", {}))
    target = args.output.resolve()
    if target.exists():
        parser.error("Choose a new delivery directory to preserve the previous version.")
    target.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=target.parent) as tmp:
        work = Path(tmp)
        out = work / "delivery"
        out.mkdir()
        draw_covers(config["cover"], project.parent, out, interview=interview)
        if not args.covers_only:
            build_video(config, project.parent, work, out, args, interview=interview)
        out.rename(target)
    print(target)


if __name__ == "__main__":
    main()
