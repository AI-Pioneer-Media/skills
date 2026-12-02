"""AI PIONEER magazine covers, chapter plates and bilingual captions."""
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageOps
from build_bilingual_ass import dialogue, plain_ass

ASSETS = Path(__file__).resolve().parents[1] / "assets"
FONTS = ASSETS / "fonts"


@lru_cache(maxsize=256)
def font(size, latin=False):
    filename = "Inter-VF.ttf" if latin else "SourceHanSansSC-Medium.otf"
    return ImageFont.truetype(str(FONTS / filename), size)


def centered(draw, text, y, size, color, width, *, canvas_width, latin=False, stroke=0, fixed=False):
    if not text:
        return
    if "\n" in text:
        raise ValueError(f"Use a single line in this field: {text}")
    minimum = size if fixed else max(14, round(size * 0.68))
    for actual_size in range(size, minimum - 1, -1):
        face = font(actual_size, latin)
        left, top, right, bottom = draw.textbbox((0, 0), text, font=face, stroke_width=stroke)
        if right - left <= width:
            position = ((canvas_width - left - right) / 2, y - (top + bottom) / 2)
            draw.text(position, text, fill=color, font=face, stroke_width=stroke, stroke_fill=color)
            return
    raise ValueError(f"Shorten the text to fit the brand layout: {text}")


def interview_header(draw, common, chapter):
    name = common["guest"].strip()
    question = chapter.get("question", common["question"]).strip()
    role = common["role"].strip()
    if not all((name, question, role)) or any("\n" in line for line in (name, question, role)):
        raise ValueError("Provide one nonempty line for the guest, question and role.")
    if all(ord(c) < 0x2E80 for c in name):
        face = ImageFont.truetype(str(FONTS / "Inter-VF.ttf"), 60)
        face.set_variation_by_axes([32, 560])
        if draw.textlength(name, font=face) > 960:
            raise ValueError("Use a shorter display name to fit the guest line.")
        draw.text((540, 180 + 60 * .34), name, font=face, fill="white", anchor="ms")
    else:
        centered(draw, name, 180, 60, "white", 960, canvas_width=1080, fixed=True)
    centered(draw, question, 352, 88, "white", 945, canvas_width=1080, stroke=1, fixed=True)
    centered(draw, role, 521, 40, "white", 925, canvas_width=1080, fixed=True)


def chapter_plate(common, chapter, interview=False):
    panel = Image.new("RGB", (1080, 1920), "white")
    draw = ImageDraw.Draw(panel)
    draw.rectangle((0, 0, 1079, 671), fill="#D93D28")
    if interview:
        interview_header(draw, common, chapter)
        source = chapter["source"]
        centered(draw, source, 1579, 25, "#606060", 950, canvas_width=1080,
                 latin=source.isascii(), fixed=True)
    else:
        fields = [
            (chapter.get("date", common["date"]), 161, 36, True),
            (common["en"], 323, 124, True), (common["zh"], 480, 103, False),
            (chapter["chapter"], 585, 40, False), (chapter.get("note", ""), 638, 24, False),
        ]
        for text, y, size, latin in fields:
            use_latin = latin and all(ord(char) < 0x2E80 for char in text)
            centered(draw, text, y, size, "white", 992, canvas_width=1080, latin=use_latin)
        centered(draw, chapter["source"], 1579, 23, "#646464", 990, canvas_width=1080)
    with Image.open(ASSETS / "footer.png") as footer:
        panel.paste(footer, (0, 1608))
    return panel


def cover_art(spec, size, directory, interview=False):
    w, h = size
    photo_box = (w - 36, h - (90 if h == 1920 else 74) - 266)
    canvas = Image.new("RGB", size, "#fffefb")
    with Image.open(ASSETS / "masthead.png") as header:
        canvas.paste(header.resize((w, 266), Image.Resampling.LANCZOS), (0, 0))
    focus = spec.get("focus_tall" if h == 1920 else "focus_grid", spec.get("focus", [.5, .5]))
    if len(focus) != 2 or any(not 0 <= v <= 1 for v in focus):
        raise ValueError("Cover focus coordinates must be between zero and one.")
    pw, ph = photo_box
    field = Image.new("RGB", photo_box, "#C82D1E")
    with Image.open(directory / spec["image"]) as opened:
        photo = ImageOps.exif_transpose(opened).convert("RGBA")
    alpha = photo.getchannel("A")
    if alpha.getextrema()[0] < 255:
        bounds = alpha.getbbox()
        if bounds is None:
            raise ValueError("The cover subject is entirely transparent.")
        top = round(ph * (.075 if h == 1920 else .045))
        fit = (round(pw * .94), ph - top) if interview else (pw, round(ph * .97))
        photo = ImageOps.contain(photo.crop(bounds), fit, Image.Resampling.LANCZOS)
        if interview:
            fade = Image.new("L", (1, photo.height))
            fade.putdata([round(255 * min(1, (photo.height - y) / (.145 * photo.height)))
                          for y in range(photo.height)])
            photo.putalpha(ImageChops.multiply(photo.getchannel("A"), fade.resize(photo.size)))
        offset = (round((pw - photo.width) * focus[0]), top if interview else ph - photo.height)
    else:
        photo = ImageOps.fit(photo, photo_box, Image.Resampling.LANCZOS, centering=tuple(focus))
        offset = (0, 0)
    field.paste(photo, offset, photo.getchannel("A"))
    if not interview:
        ramp = Image.new("L", (1, ph))
        ramp.putdata([round(178 * max(0, (y / ph - .53) / .47) ** .9) for y in range(ph)])
        field.paste((19, 18, 17), mask=ramp.resize(photo_box))
    canvas.paste(field, (18, 266))
    draw = ImageDraw.Draw(canvas)
    labels = [("headline", .77, 105, 72), ("subline", .89, 58, 74)] if interview else [
        ("headline", .76, 125, 78), ("subline", .885, 70, 78)]
    for key, pos, default_size, inset in labels:
        centered(draw, spec.get(key, ""), 266 + ph * pos, default_size, "white",
                 pw - inset, canvas_width=w, stroke=2 if key == "headline" else 1, fixed=interview)
    centered(draw, spec.get("footer", ""), (266 + ph + h) / 2, 29 if interview else 32,
             "#242321" if interview else "#282321", w - (70 if interview else 80), canvas_width=w, fixed=interview)
    return canvas


def display_time(t):
    ms = round(t * 1000)
    s, ms = divmod(ms, 1000)
    m, s = divmod(s, 60)
    h, m = divmod(m, 60)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def write_captions(cues, duration, ass_path, srt_path, *, fixed_sizes=False):
    if not cues:
        raise ValueError("Provide timed bilingual cues for the edited timeline.")
    lines = [
        "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920",
        "ScaledBorderAndShadow: yes", "WrapStyle: 2", "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        "Style: ZH,Source Han Sans SC Medium,64,&H00151515,&H00151515,&H00FFFFFF,&H00FFFFFF,0,0,0,0,100,100,0,0,1,0,0,8,50,50,1320,1",
        "Style: EN,Inter,36,&H00333333,&H00333333,&H00FFFFFF,&H00FFFFFF,0,0,0,0,100,100,0,0,1,0,0,8,55,55,1460,1",
        "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
    srt = []
    previous = 0
    for i, cue in enumerate(cues, 1):
        start, end = cue["start"], cue["end"]
        if not previous <= start < end <= duration + .001:
            raise ValueError(f"Invalid subtitle time in cue {i}")
        previous = end
        for key, default, y1, y2 in [("zh", 64, 1325, 1302), ("en", 36, 1457, 1440)]:
            text = cue[key].strip()
            rows = text.splitlines()
            if not text or len(rows) > 2 or any(not row.strip() for row in rows):
                raise ValueError(f"Use one or two semantic lines for cue {i} ({key})")
            size = default - (4 if len(rows) == 2 else 0)
            scale = .76 if key == "zh" else .89
            drawn = max(font(100, key == "en").getlength(row) for row in rows) * scale / 100
            if fixed_sizes and drawn * size > 965:
                raise ValueError(f"Rewrap or split cue {i} ({key}) at a phrase boundary to keep font size {size}.")
            size = min(size, int(965 / max(drawn, .01)))
            if size < (.76 * default):
                raise ValueError(f"Split cue {i} ({key}) at a pause or add a semantic line break")
            y = y2 if len(rows) == 2 else y1
            safe = plain_ass(text.replace("\\", "＼"))
            lines.append(dialogue(0, start, end, key.upper(), rf"{{\an8\pos(540,{y})\fs{size}}}" + safe))
        srt.append(f"{i}\n{display_time(start)} --> {display_time(end)}\n{cue['zh']}\n{cue['en']}\n")
    ass_path.write_text("\n".join(lines) + "\n", "utf-8-sig")
    srt_path.write_text("\n".join(srt), "utf-8-sig")
