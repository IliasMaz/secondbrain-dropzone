#!/usr/bin/env python3
"""Generate the SCRUM-39 QA screenshots and voice clips.

Images are drawn with Pillow and DejaVu Sans (Greek and Latin), 1200x800,
every glyph at least 28px, dark text on a light background.

Voice clips are synthesized with gTTS (one language per segment), then
encoded with ffmpeg to mono MP3 at 22050 Hz and 64 kbps. Regenerating the
audio needs network access to the gTTS service. The spoken script below is
the source of the words. A later gTTS run can differ in the audio bytes.
The committed MP3 files are the canonical clips.

Usage (from the repo root, or anywhere):

    python3 qa/fixtures/tools/generate_media.py
    python3 qa/fixtures/tools/generate_media.py --check

--check OCRs every image with tesseract (-l ell+eng) and transcribes every
clip with faster-whisper model "small". It exits non-zero if a primary
search term is missing from that output.

Python packages: Pillow, gTTS. Self-check also needs faster-whisper.
System packages: ffmpeg, fonts-dejavu-core. Self-check also needs
tesseract-ocr with ell and eng traineddata.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
IMAGE_DIR = ROOT / "qa" / "fixtures" / "images"
AUDIO_DIR = ROOT / "qa" / "fixtures" / "audio"
MANIFEST_PATH = ROOT / "qa" / "fixtures" / "manifest.json"

WIDTH = 1200
HEIGHT = 800
MIN_FONT_PX = 28
MAX_BYTES = 1_000_000

FONT_REGULAR = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
FONT_BOLD = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")

INK = (17, 17, 17)
BLUE = (18, 72, 140)
PAPER = (255, 252, 247)
DESK = (232, 226, 214)
CHAT_BG = (236, 230, 218)
SLIDE_BG = (247, 248, 250)

# Approved by Maria (Product Owner). `ideas` is the fallback for out-of-list
# model output, so no fixture uses it as expected_category.
APPROVED_CATEGORIES = {
    "technology",
    "recipes",
    "movies-tv",
    "ideas",
    "work",
    "personal",
}
FIXTURE_CATEGORIES = APPROVED_CATEGORIES - {"ideas"}


@dataclass(frozen=True)
class Line:
    text: str
    size: int
    bold: bool = False
    gap_after: int = 10


@dataclass(frozen=True)
class Fixture:
    id: str
    type: str
    language: str
    description: str
    expected_text: str
    search_terms: list[str]
    expected_category: str
    segments: tuple[tuple[str, str], ...] = ()


def font_for(size: int, bold: bool) -> ImageFont.FreeTypeFont:
    if size < MIN_FONT_PX:
        raise SystemExit(f"font size {size}px is below {MIN_FONT_PX}px")
    path = FONT_BOLD if bold else FONT_REGULAR
    if not path.is_file():
        raise SystemExit(f"missing font: {path}")
    return ImageFont.truetype(str(path), size)


def line_advance(font: ImageFont.FreeTypeFont, gap_after: int) -> int:
    ascent, descent = font.getmetrics()
    return ascent + descent + gap_after


def draw_line(
    draw: ImageDraw.ImageDraw,
    line: Line,
    x: int,
    y: int,
    fill: tuple[int, int, int],
    max_width: int,
) -> int:
    font = font_for(line.size, line.bold)
    width = font.getlength(line.text)
    if width > max_width:
        raise SystemExit(
            f"line is {width:.0f}px wide (max {max_width}): {line.text!r}"
        )
    draw.text((x, y), line.text, font=font, fill=fill, anchor="lt")
    return y + line_advance(font, line.gap_after)


def draw_lines(
    draw: ImageDraw.ImageDraw,
    lines: list[Line],
    x: int,
    y: int,
    fill: tuple[int, int, int],
    max_width: int,
    bottom: int,
) -> int:
    for line in lines:
        y = draw_line(draw, line, x, y, fill, max_width)
        if y > bottom:
            raise SystemExit(f"text overflow at y={y}: {line.text!r}")
    return y


def text_of(lines: list[Line]) -> str:
    return "\n".join(line.text for line in lines)


def new_image(color: tuple[int, int, int]) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    image = Image.new("RGB", (WIDTH, HEIGHT), color)
    return image, ImageDraw.Draw(image)


def save_png(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, "PNG", optimize=True)


def window_dots(draw: ImageDraw.ImageDraw, x: int, y: int) -> None:
    for index, color in enumerate(((224, 88, 78), (232, 176, 64), (88, 168, 96))):
        cx = x + index * 28
        draw.ellipse((cx, y, cx + 16, y + 16), fill=color)


def render_img_01(path: Path) -> str:
    """Greek notes-app recipe card. Keyword: Μουσακάς."""
    lines = [
        Line("Σημειώσεις", 28, False, 10),
        Line("Μουσακάς", 56, True, 10),
        Line("Μερίδες: 6", 32, False, 14),
        Line("Υλικά", 34, True, 8),
        Line("3 μελιτζάνες", 32, False, 4),
        Line("500 γραμμάρια κιμά", 32, False, 4),
        Line("2 κρεμμύδια", 32, False, 4),
        Line("1 κουτί ντομάτα", 32, False, 4),
        Line("μπεσαμέλ με γάλα", 32, False, 4),
        Line("κανέλα και αλάτι", 32, False, 14),
        Line("Οδηγίες", 34, True, 8),
        Line("Στρώσε μελιτζάνες, κιμά και μπεσαμέλ.", 32, False, 6),
        Line("Ψήσε στους 180 βαθμούς για 45 λεπτά.", 32, False, 6),
    ]
    image, draw = new_image(DESK)
    draw.rounded_rectangle((48, 36, 1152, 764), radius=18, fill=PAPER)
    window_dots(draw, 80, 64)
    draw_lines(draw, lines, 80, 96, INK, 1000, 748)
    save_png(image, path)
    return text_of(lines)


def render_img_02(path: Path) -> str:
    """English technology slide. Keyword: Kubernetes."""
    lines = [
        Line("TECHNOLOGY NOTES", 28, True, 28),
        Line("Kubernetes autoscaling", 60, True, 36),
        Line("Horizontal pod autoscaler", 36, True, 16),
        Line("Scale on CPU and memory", 32, False, 12),
        Line("Minimum replicas: 2", 32, False, 12),
        Line("Maximum replicas: 12", 32, False, 12),
        Line("Target utilization: 70 percent", 32, False, 12),
    ]
    image, draw = new_image(SLIDE_BG)
    draw.rectangle((0, 0, 18, HEIGHT), fill=BLUE)
    draw_lines(draw, lines, 72, 120, INK, 1060, 740)
    save_png(image, path)
    return text_of(lines)


def render_img_03(path: Path) -> str:
    """Greek chat-style reminder. Keyword: Ζαγορίου."""
    lines = [
        Line("Υπενθύμιση", 28, False, 20),
        Line("Φεστιβάλ Ζαγορίου", 54, True, 24),
        Line("Σάββατο, έξι το απόγευμα", 32, False, 12),
        Line("Πλατεία του χωριού", 32, False, 12),
        Line("Φέρε μπουφάν και νερό", 32, False, 12),
        Line("Η συναυλία αρχίζει στο ηλιοβασίλεμα", 32, False, 12),
    ]
    image, draw = new_image(CHAT_BG)
    draw.rounded_rectangle((70, 80, 1100, 700), radius=28, fill=(255, 255, 255))
    draw_lines(draw, lines, 114, 130, INK, 930, 660)
    save_png(image, path)
    return text_of(lines)


def render_img_04(path: Path) -> str:
    """English cinema ticket. Keyword: The Glass Lighthouse."""
    header = [
        Line("CINEMA NORTH STAR", 32, True, 8),
        Line("ADMIT ONE", 28, True, 16),
        Line("The Glass Lighthouse", 58, True, 8),
    ]
    details = [
        Line("Date: 18 April", 32, False, 10),
        Line("Screen 4", 32, False, 10),
        Line("Seat 12", 32, False, 10),
        Line("Showtime 19:30", 32, False, 10),
        Line("Adult ticket", 32, False, 10),
        Line("Price 12.00", 32, False, 24),
        Line("Thank you for visiting", 28, False, 8),
    ]
    image, draw = new_image((236, 228, 210))
    draw.rounded_rectangle((90, 48, 1110, 752), radius=16, fill=PAPER, outline=INK, width=3)
    y = draw_lines(draw, header, 150, 90, INK, 900, 400)
    rule_y = y + 12
    draw.line((150, rule_y, 1040, rule_y), fill=(180, 170, 150), width=2)
    draw_lines(draw, details, 150, rule_y + 28, INK, 900, 720)
    save_png(image, path)
    return text_of(header + details)


def render_img_05(path: Path) -> str:
    """Mixed Greek and English work note. Keyword: CEDAR REPORT."""
    greek = [
        Line("Σημείωμα δουλειάς", 28, False, 16),
        Line("CEDAR REPORT", 58, True, 22),
        Line("Η εβδομαδιαία έκθεση κλείνει την Παρασκευή.", 32, False, 10),
        Line("Στείλε τα νούμερα πριν το μεσημέρι.", 32, False, 8),
    ]
    english = [
        Line("Cedar report is the Friday work update.", 32, False, 8),
    ]
    image, draw = new_image((232, 236, 242))
    draw.rounded_rectangle((64, 70, 1136, 730), radius=20, fill=(255, 255, 255))
    draw.rectangle((64, 70, 80, 730), fill=BLUE)
    y = draw_lines(draw, greek, 120, 140, INK, 960, 560)
    draw.line((120, y + 8, 1000, y + 8), fill=BLUE, width=3)
    draw_lines(draw, english, 120, y + 32, INK, 960, 700)
    save_png(image, path)
    return text_of(greek + english)


RENDERERS = {
    "img-01": render_img_01,
    "img-02": render_img_02,
    "img-03": render_img_03,
    "img-04": render_img_04,
    "img-05": render_img_05,
}


VOICE_01 = (
    "Σημείωση για μια ταινία που θέλω να θυμάμαι. "
    "Χθες το βράδυ είδα την ταινία Το Γαλάζιο Τετράδιο. "
    "Η ιστορία ακολουθεί έναν βιβλιοπώλη σε μια μικρή πόλη. "
    "Μέσα σε ένα παλιό συρτάρι βρίσκει ένα τετράδιο με γαλάζιο εξώφυλλο "
    "και σύντομες σημειώσεις από έναν άγνωστο ταξιδιώτη. "
    "Η μουσική μένει χαμηλή και η τελευταία σκηνή είναι ήσυχη. "
    "Μου άρεσε που η ταινία δεν βιάζεται. "
    "Θέλω να την ξαναδώ σύντομα και να γράψω τρεις γραμμές για την πλοκή. "
    "Ο τίτλος που πρέπει να μείνει είναι Το Γαλάζιο Τετράδιο."
)

VOICE_02 = (
    "This is a personal note for the weekend. "
    "I am going on a hiking trip to Silverpine Ridge. "
    "We leave early on Saturday morning, follow the marked dirt path, "
    "and stop for lunch beside the wooden footbridge. "
    "Each person brings water, a light jacket, and the folded paper map "
    "from the kitchen drawer. "
    "The plan stays simple. "
    "Walk up in the morning, rest at the top, watch the late sun, "
    "and walk back down before dark. "
    "There is no fee and no guide. "
    "When I search my notes later, the name to look for is Silverpine Ridge."
)

VOICE_03_EL_1 = (
    "Σημείωση για τη δουλειά. Αύριο το πρωί έχω σύσκεψη με την ομάδα "
    "για την παράδοση της εβδομάδας."
)
VOICE_03_EN_1 = (
    "This part is in English. It is a work note about the Monday staff meeting "
    "and the files I still owe the team."
)
VOICE_03_EL_2 = "Η φράση που πρέπει να μείνει είναι πρωινή σύσκεψη."
VOICE_03_EN_2 = (
    "Please write the minutes after the meeting and send them to the team channel."
)
VOICE_03_EL_3 = (
    "Απόψε θα ετοιμάσω την λίστα με τα ανοιχτά θέματα. "
    "Ξαναλέω, πρωινή σύσκεψη."
)


def build_fixtures(image_text: dict[str, str]) -> list[Fixture]:
    voice_03_segments = (
        ("el", VOICE_03_EL_1),
        ("en", VOICE_03_EN_1),
        ("el", VOICE_03_EL_2),
        ("en", VOICE_03_EN_2),
        ("el", VOICE_03_EL_3),
    )
    return [
        Fixture(
            id="img-01",
            type="image",
            language="el",
            description="Greek recipe card, notes-app screenshot, for a fictional moussaka dish.",
            expected_text=image_text["img-01"],
            search_terms=["Μουσακάς"],
            expected_category="recipes",
        ),
        Fixture(
            id="img-02",
            type="image",
            language="en",
            description="English technology slide about Kubernetes autoscaling.",
            expected_text=image_text["img-02"],
            search_terms=["Kubernetes", "autoscaling"],
            expected_category="technology",
        ),
        Fixture(
            id="img-03",
            type="image",
            language="el",
            description="Greek chat-style reminder for the fictional event Festival of Zagori.",
            expected_text=image_text["img-03"],
            search_terms=["Ζαγορίου", "Φεστιβάλ Ζαγορίου"],
            expected_category="personal",
        ),
        Fixture(
            id="img-04",
            type="image",
            language="en",
            description="English cinema ticket for the fictional film The Glass Lighthouse.",
            expected_text=image_text["img-04"],
            search_terms=["The Glass Lighthouse", "NORTH STAR"],
            expected_category="movies-tv",
        ),
        Fixture(
            id="img-05",
            type="image",
            language="el+en",
            description="Work note card with a Greek status update and the English title Cedar report.",
            expected_text=image_text["img-05"],
            search_terms=["CEDAR REPORT", "Cedar report"],
            expected_category="work",
        ),
        Fixture(
            id="voice-01",
            type="audio",
            language="el",
            description="Greek voice note about the fictional film Το Γαλάζιο Τετράδιο.",
            expected_text=VOICE_01,
            search_terms=["Γαλάζιο Τετράδιο", "Το Γαλάζιο Τετράδιο"],
            expected_category="movies-tv",
            segments=(("el", VOICE_01),),
        ),
        Fixture(
            id="voice-02",
            type="audio",
            language="en",
            description="English personal voice note about a weekend hiking trip to the fictional place Silverpine Ridge.",
            expected_text=VOICE_02,
            search_terms=["Silverpine Ridge", "Silverpine"],
            expected_category="personal",
            segments=(("en", VOICE_02),),
        ),
        Fixture(
            id="voice-03",
            type="audio",
            language="el+en",
            description="Mixed Greek and English work voice note about a Monday staff meeting.",
            expected_text="\n".join(text for _lang, text in voice_03_segments),
            search_terms=["πρωινή σύσκεψη"],
            expected_category="work",
            segments=voice_03_segments,
        ),
    ]


def fold(text: str) -> str:
    lowered = text.casefold().replace("ς", "σ")
    decomposed = unicodedata.normalize("NFD", lowered)
    without_marks = "".join(
        char for char in decomposed if unicodedata.category(char) != "Mn"
    )
    return re.sub(r"\s+", " ", without_marks).strip()


def validate_fixtures(fixtures: list[Fixture]) -> None:
    if [item.id for item in fixtures] != [
        "img-01",
        "img-02",
        "img-03",
        "img-04",
        "img-05",
        "voice-01",
        "voice-02",
        "voice-03",
    ]:
        raise SystemExit("fixture ids are out of order")

    images = [item for item in fixtures if item.type == "image"]
    clips = [item for item in fixtures if item.type == "audio"]
    image_langs = sorted(item.language for item in images)
    clip_langs = sorted(item.language for item in clips)
    if image_langs != ["el", "el", "el+en", "en", "en"]:
        raise SystemExit(f"image language mix is {image_langs}")
    if clip_langs != ["el", "el+en", "en"]:
        raise SystemExit(f"audio language mix is {clip_langs}")

    seen: dict[str, str] = {}
    for item in fixtures:
        if item.expected_category not in FIXTURE_CATEGORIES:
            raise SystemExit(
                f"{item.id} category {item.expected_category!r} must be one of "
                f"{sorted(FIXTURE_CATEGORIES)} (ideas is the fallback and is not used)"
            )
        if not item.search_terms or len(item.search_terms) > 3:
            raise SystemExit(f"{item.id} needs 1 to 3 search terms")
        folded_text = fold(item.expected_text)
        for term in item.search_terms:
            if fold(term) not in folded_text:
                raise SystemExit(f"{item.id} search term {term!r} is not in its text")
            owner = seen.get(fold(term))
            if owner is not None and owner != item.id:
                raise SystemExit(f"search term {term!r} is shared by {owner} and {item.id}")
            seen[fold(term)] = item.id
        for other in fixtures:
            if other.id == item.id:
                continue
            other_text = fold(other.expected_text)
            for term in item.search_terms:
                if fold(term) in other_text:
                    raise SystemExit(
                        f"search term {term!r} from {item.id} also appears in {other.id}"
                    )


def require_tool(name: str) -> None:
    if shutil.which(name) is None:
        raise SystemExit(f"required tool not on PATH: {name}")


def run_ffmpeg(args: list[str]) -> None:
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args],
        check=True,
    )


def synthesize_clip(fixture: Fixture, dest: Path) -> None:
    from gtts import gTTS

    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=f"{fixture.id}-") as tmp:
        tmp_dir = Path(tmp)
        pieces: list[Path] = []
        lead = tmp_dir / "lead.wav"
        run_ffmpeg(
            ["-f", "lavfi", "-i", "anullsrc=r=22050:cl=mono", "-t", "0.25", str(lead)]
        )
        pieces.append(lead)
        for index, (lang, text) in enumerate(fixture.segments):
            raw = tmp_dir / f"seg-{index}.mp3"
            wav = tmp_dir / f"seg-{index}.wav"
            gTTS(text=text, lang=lang).save(str(raw))
            run_ffmpeg(["-i", str(raw), "-ac", "1", "-ar", "22050", str(wav)])
            pieces.append(wav)
            if index != len(fixture.segments) - 1:
                pause = tmp_dir / f"pause-{index}.wav"
                run_ffmpeg(
                    [
                        "-f",
                        "lavfi",
                        "-i",
                        "anullsrc=r=22050:cl=mono",
                        "-t",
                        "0.45",
                        str(pause),
                    ]
                )
                pieces.append(pause)
        tail = tmp_dir / "tail.wav"
        run_ffmpeg(
            ["-f", "lavfi", "-i", "anullsrc=r=22050:cl=mono", "-t", "0.25", str(tail)]
        )
        pieces.append(tail)
        concat_list = tmp_dir / "concat.txt"
        concat_list.write_text(
            "".join(f"file '{piece}'\n" for piece in pieces),
            encoding="utf-8",
        )
        run_ffmpeg(
            [
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                str(concat_list),
                "-ac",
                "1",
                "-ar",
                "22050",
                "-codec:a",
                "libmp3lame",
                "-b:a",
                "64k",
                str(dest),
            ]
        )


def probe(path: Path) -> tuple[float, dict[str, object]]:
    duration_raw = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    )
    stream_raw = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "a:0",
            "-show_entries",
            "stream=codec_name,channels,sample_rate",
            "-of",
            "json",
            str(path),
        ],
        text=True,
    )
    stream = json.loads(stream_raw)["streams"][0]
    return float(duration_raw.strip()), stream


def assert_media(path: Path, kind: str) -> float | None:
    size = path.stat().st_size
    if size >= MAX_BYTES:
        raise SystemExit(f"{path.name} is {size} bytes, limit is {MAX_BYTES}")
    if kind == "image":
        with Image.open(path) as image:
            if image.size != (WIDTH, HEIGHT):
                raise SystemExit(f"{path.name} is {image.size}, expected {(WIDTH, HEIGHT)}")
        return None
    duration, stream = probe(path)
    if stream.get("codec_name") != "mp3":
        raise SystemExit(f"{path.name} codec is {stream.get('codec_name')}")
    if int(stream.get("channels", 0)) != 1:
        raise SystemExit(f"{path.name} is not mono: {stream}")
    if int(stream.get("sample_rate", 0)) != 22050:
        raise SystemExit(f"{path.name} sample rate is {stream.get('sample_rate')}")
    if not 20 <= duration <= 50:
        raise SystemExit(f"{path.name} duration is {duration:.2f}s, expected 20-50s")
    return duration


def write_manifest(fixtures: list[Fixture], durations: dict[str, float]) -> None:
    rows = []
    for item in fixtures:
        if item.type == "image":
            rel = f"qa/fixtures/images/{item.id}.png"
        else:
            rel = f"qa/fixtures/audio/{item.id}.mp3"
        path = ROOT / rel
        row: dict[str, object] = {
            "id": item.id,
            "type": item.type,
            "path": rel,
            "language": item.language,
            "description": item.description,
            "expected_text": item.expected_text,
            "search_terms": item.search_terms,
            "expected_category": item.expected_category,
            "size_bytes": path.stat().st_size,
        }
        if item.type == "audio":
            row["duration_seconds"] = round(durations[item.id], 2)
        rows.append(row)
    MANIFEST_PATH.write_text(
        json.dumps(rows, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def generate() -> list[Fixture]:
    require_tool("ffmpeg")
    require_tool("ffprobe")
    image_text: dict[str, str] = {}
    for item_id, renderer in RENDERERS.items():
        dest = IMAGE_DIR / f"{item_id}.png"
        image_text[item_id] = renderer(dest)
        assert_media(dest, "image")
        print(f"wrote {dest.relative_to(ROOT)} ({dest.stat().st_size} bytes)")

    fixtures = build_fixtures(image_text)
    validate_fixtures(fixtures)
    durations: dict[str, float] = {}
    for item in fixtures:
        if item.type != "audio":
            continue
        dest = AUDIO_DIR / f"{item.id}.mp3"
        print(f"synthesizing {item.id} ...")
        synthesize_clip(item, dest)
        duration = assert_media(dest, "audio")
        assert duration is not None
        durations[item.id] = duration
        print(
            f"wrote {dest.relative_to(ROOT)} "
            f"({dest.stat().st_size} bytes, {duration:.2f}s)"
        )
    write_manifest(fixtures, durations)
    print(f"wrote {MANIFEST_PATH.relative_to(ROOT)}")
    return fixtures


def configure_pyav() -> None:
    """faster-whisper 1.2.1 passes metadata_errors, which PyAV 19.1.0 rejects."""
    import av

    original = av.open
    if getattr(original, "_qa_compat", False):
        return

    def open_without_metadata_errors(*args, **kwargs):
        kwargs.pop("metadata_errors", None)
        return original(*args, **kwargs)

    open_without_metadata_errors._qa_compat = True  # type: ignore[attr-defined]
    av.open = open_without_metadata_errors


def ocr_image(path: Path) -> str:
    completed = subprocess.run(
        ["tesseract", str(path), "stdout", "-l", "ell+eng"],
        check=True,
        capture_output=True,
        text=True,
    )
    return completed.stdout.strip()


def transcribe(model: object, path: Path, language: str | None) -> str:
    kwargs: dict[str, object] = {"vad_filter": True}
    if language is not None:
        kwargs["language"] = language
    segments, _info = model.transcribe(str(path), **kwargs)  # type: ignore[attr-defined]
    return " ".join(segment.text.strip() for segment in segments).strip()


def self_check(fixtures: list[Fixture]) -> int:
    require_tool("tesseract")
    configure_pyav()
    from faster_whisper import WhisperModel

    print("loading faster-whisper small ...")
    model = WhisperModel("small", device="cpu", compute_type="int8")
    failures = 0
    for item in fixtures:
        terms = item.search_terms
        if item.type == "image":
            path = IMAGE_DIR / f"{item.id}.png"
            output = ocr_image(path)
            kind = "ocr"
        else:
            path = AUDIO_DIR / f"{item.id}.mp3"
            language = {"el": "el", "en": "en"}.get(item.language)
            output = transcribe(model, path, language)
            kind = "transcript"
        recovered = [term for term in terms if fold(term) in fold(output)]
        missing = [term for term in terms if term not in recovered]
        if terms[0] not in recovered:
            failures += 1
        status = "PASS" if terms[0] in recovered else "FAIL"
        print(f"\n== {item.id} {status} ({kind}) ==")
        print(f"recovered: {recovered or 'none'}")
        if missing:
            print(f"missing: {missing}")
        print(output)
    print(f"\nprimary search terms missed: {failures}")
    return 1 if failures else 0


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check",
        action="store_true",
        help="OCR images and transcribe clips, then report search terms",
    )
    args = parser.parse_args()
    fixtures = generate()
    if args.check:
        sys.exit(self_check(fixtures))


if __name__ == "__main__":
    main()
