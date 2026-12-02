# AI Pioneer visual brand

Use this reference for portrait framing, subtitles, cover, and publishing copy.

## Palette and typography

- YC orange: `#F25C05`
- Percentage highlight yellow: `#FFD84A`
- Deep navy-black: `#020713`
- Main white: `#FFFFFF`
- Secondary gray: `#E8E8E8`
- Preferred Chinese font: Microsoft YaHei / Microsoft YaHei Bold.
- Use heavy sans-serif typography, strong contrast, and very little decorative chrome.

## Video composition

- Canvas: 1080×1920 at 30 fps.
- Keep the active speaker's eyes near the upper third when the source allows.
- For a speaker consistently on one side of a stage, use per-shot crop positions. Change position on an existing camera cut, not through continuous horizontal animation.
- Keep source label at the lower-left and AI PIONEER watermark at the upper-right, both restrained.

## Bilingual subtitles

- Chinese on top: 56–62 px, bold white, 5–6 px dark outline.
- English below: 44 px Arial Bold (or comparable legible sans-serif), white, 3–4 px dark outline. The previous 31 px gray type was too small for this user's mobile viewing.
- Typical ASS positions on 1080×1920: Chinese bottom alignment `MarginV=470`; English top alignment `Alignment=8, MarginV=1482`, with 55 px side margins. Keep English below Chinese even when it wraps.
- Prefer one Chinese line and one or two English lines. Break long English at sentence/phrase boundaries; avoid a stranded final word. Rechunk cues rather than shrinking the font or deleting qualifiers. The helper accepts explicit newlines.
- Cues usually last 2–5 seconds and follow speech boundaries.
- Highlight decisive percentages or thresholds in yellow/orange, not entire sentences.
- Keep subtitles above platform UI and below the face. Inspect wide and close shots separately.

## Opening title inside the video

Use an identity line plus one concise thesis. It may remain visible for roughly 3–4 seconds. Do not let it collide with subtitles. The cover is a separate asset; do not prepend the static cover unless explicitly requested.

## Cover system

Create two files:

- 1080×1440 (3:4) for the account grid and share card.
- 1080×1920 (9:16) for full-screen selection.

Current user-approved default composition:

- A recognizable centered upper-body portrait; eyes above the title, no text over the face.
- Deep navy-black background with subtle blue separation light, torso fading smoothly into the background. Avoid hard bottom panels, cluttered microphones and thick orange borders unless requested.
- Place the two-line main title across the chest/waist: heavy Chinese sans-serif, bold italic, yellow first line and white second line. Keep identity, watermark and subline upright and restrained.
- On 1080×1440, useful starting centers are identity y=860, title y=966/1104, subline y=1230; on 1080×1920, y=1100, 1215/1365, 1500. Adapt to the actual face and torso rather than copying coordinates blindly.
- A proven title range is 145–160 px, with actual visible width around 600–700 px per line. Prefer font size and modest width adjustment, not excessive stretching.
- Center the actual glyph ink, including italic overhang and question-mark whitespace, not merely the text-box anchor. Measure an isolated rendered text mask and shift to canvas center; make the two lines visually balanced. Confirm at mobile thumbnail size.

Cover main copy should normally be 4–10 Chinese characters excluding numbers. Prefer a visible contrast such as `别做20%｜只做1%`. The percentage or threshold is the visual anchor.

When improving the portrait with image generation, preserve real facial identity, age, clothing, and expression. Generate no text, logo, number, or watermark in the base image. Add exact text afterward with ASS, HTML/CSS, or another deterministic renderer.

Before delivery, scale the 3:4 cover to 270×360 and confirm the face plus the two most important text tokens remain recognizable.

For an approved same-speaker series, reuse the portrait base and deterministic text layout. Generated cover backgrounds are design treatments, not original scene evidence; never substitute generated portraits into the interview footage.
