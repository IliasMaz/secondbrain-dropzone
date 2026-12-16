#!/usr/bin/env python3
"""Regenerate the Level 2 link/PDF fixtures and check them.

Writes the five synthetic PDFs under qa/fixtures/pdfs/ and the manifest at
qa/fixtures/manifest-links-pdfs.json. Does not touch the SCRUM-39 files
(manifest.json, README.md, images/, audio/, generate_media.py).

    python3 qa/fixtures/tools/generate_pdfs.py
    python3 qa/fixtures/tools/generate_pdfs.py --check
    python3 qa/fixtures/tools/generate_pdfs.py --check-urls

--check validates the committed files. --check-urls also requests every
link and requires HTTP 200 plus each search term in the article text.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.request
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfReader
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parents[1]
PDF_DIR = ROOT / "pdfs"
MANIFEST_PATH = ROOT / "manifest-links-pdfs.json"

# Locked by Maria (Product Owner). `ideas` is the model fallback, so no
# item in this dataset uses it as expected_category.
CATEGORIES = (
    "technology",
    "recipes",
    "movies-tv",
    "ideas",
    "work",
    "personal",
)
FALLBACK_CATEGORY = "ideas"
LINK_CATEGORIES = ("technology", "recipes", "movies-tv", "work", "personal")

# Search phrases owned by the SCRUM-39 screenshot/voice set. Ours must not
# reuse them, or a later search query cannot tell the items apart.
OTHER_FIXTURE_TERMS = (
    "Μουσακάς",
    "Kubernetes",
    "autoscaling",
    "Ζαγορίου",
    "Φεστιβάλ Ζαγορίου",
    "The Glass Lighthouse",
    "NORTH STAR",
    "CEDAR REPORT",
    "Cedar report",
    "Γαλάζιο Τετράδιο",
    "Το Γαλάζιο Τετράδιο",
    "Silverpine Ridge",
    "Silverpine",
    "πρωινή σύσκεψη",
)

FONT_REGULAR_CANDIDATES = (
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
    Path("/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"),
)
FONT_BOLD_CANDIDATES = (
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    Path("/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"),
)

MAX_BYTES = 1_000_000
MAX_PAGES = 3
USER_AGENT = "SecondBrainDropzoneQA/1.0 (fixture verification; educational POC)"

# Drawn text for pdf-05. Every search term below must appear here verbatim.
SCANNED_LINES: list[tuple[str, str]] = [
    ("title", "WORK NOTE"),
    ("gap", ""),
    ("body", "North pier inventory"),
    ("gap", ""),
    ("body", "Count the spare cables on Tuesday."),
    ("body", "Write the total on the board."),
    ("gap", ""),
    ("title", "ΑΠΟΘΗΚΗ"),
    ("gap", ""),
    ("body", "Μέτρα τα εφεδρικά καλώδια την Τρίτη."),
]


def fail(message: str) -> None:
    raise SystemExit(f"invalid fixtures: {message}")


def find_font(candidates: tuple[Path, ...], label: str) -> Path:
    for path in candidates:
        if path.is_file():
            return path
    joined = ", ".join(str(path) for path in candidates)
    fail(f"could not find a {label} font. Looked in: {joined}")
    raise AssertionError


def links() -> list[dict]:
    """Ten public articles. None expects `ideas` (that slug is the fallback)."""
    return [
        {
            "id": "link-01",
            "type": "link",
            "path": "https://en.wikipedia.org/wiki/Database",
            "language": "en",
            "description": "Encyclopedia article on databases and database management systems.",
            "search_terms": [
                "database management system",
                "organized collection of data",
            ],
            "expected_category": "technology",
            "is_scanned": False,
        },
        {
            "id": "link-02",
            "type": "link",
            "path": "https://en.wikipedia.org/wiki/Unicode",
            "language": "en",
            "description": "Encyclopedia article on the Unicode character encoding standard.",
            "search_terms": [
                "Unicode Consortium",
                "Universal Coded Character Set",
                "UTF-8",
            ],
            "expected_category": "technology",
            "is_scanned": False,
        },
        {
            "id": "link-03",
            "type": "link",
            "path": "https://en.wikibooks.org/wiki/Cookbook:Spanakopita",
            "language": "en",
            "description": "Wikibooks recipe for spanakopita, a spinach pie.",
            "search_terms": ["phyllo pastry", "feta cheese", "fresh spinach"],
            "expected_category": "recipes",
            "is_scanned": False,
        },
        {
            "id": "link-04",
            "type": "link",
            "path": "https://en.wikibooks.org/wiki/Cookbook:Tzatziki",
            "language": "en",
            "description": "Wikibooks recipe for tzatziki, a yogurt sauce.",
            "search_terms": ["yogurt sauce", "cucumbers", "tarragon"],
            "expected_category": "recipes",
            "is_scanned": False,
        },
        {
            "id": "link-05",
            "type": "link",
            "path": "https://en.wikipedia.org/wiki/The_Godfather",
            "language": "en",
            "description": "Encyclopedia article on the film The Godfather.",
            "search_terms": ["Francis Ford Coppola", "Marlon Brando", "gangster film"],
            "expected_category": "movies-tv",
            "is_scanned": False,
        },
        {
            "id": "link-06",
            "type": "link",
            "path": "https://el.wikipedia.org/wiki/%CE%A3%CF%84%CE%AD%CE%BB%CE%BB%CE%B1_(%CF%84%CE%B1%CE%B9%CE%BD%CE%AF%CE%B1)",
            "language": "el",
            "description": "Greek encyclopedia article on the film Stella.",
            "search_terms": ["Μελίνα Μερκούρη", "Μιχάλη Κακογιάννη", "Ιάκωβος Καμπανέλλης"],
            "expected_category": "movies-tv",
            "is_scanned": False,
        },
        {
            "id": "link-07",
            "type": "link",
            "path": "https://en.wikipedia.org/wiki/Project_management",
            "language": "en",
            "description": "Encyclopedia article on project management as a way of running work.",
            "search_terms": [
                "supervising the work of a team",
                "project goals",
                "primary constraints",
            ],
            "expected_category": "work",
            "is_scanned": False,
        },
        {
            "id": "link-08",
            "type": "link",
            "path": "https://el.wikipedia.org/wiki/%CE%A4%CE%B7%CE%BB%CE%B5%CF%81%CE%B3%CE%B1%CF%83%CE%AF%CE%B1",
            "language": "el",
            "description": "Greek encyclopedia article on telework, away from a central office.",
            "search_terms": ["Τηλεργασία", "από απόσταση", "κεντρικό τόπο"],
            "expected_category": "work",
            "is_scanned": False,
        },
        {
            "id": "link-09",
            "type": "link",
            "path": "https://en.wikipedia.org/wiki/Diary",
            "language": "en",
            "description": "Encyclopedia article on a personal diary as a record of one's own days.",
            "search_terms": [
                "personal diary",
                "discrete entries",
                "audiovisual memorable record",
            ],
            "expected_category": "personal",
            "is_scanned": False,
        },
        {
            "id": "link-10",
            "type": "link",
            "path": "https://el.wikipedia.org/wiki/%CE%97%CE%BC%CE%B5%CF%81%CE%BF%CE%BB%CF%8C%CE%B3%CE%B9%CE%BF",
            "language": "el",
            "description": "Greek encyclopedia article on a personal diary, not the calendar system.",
            "search_terms": [
                "διακριτές εγγραφές",
                "χειρόγραφη μορφή",
                "ταξινομημένες ανά ημερομηνία",
            ],
            "expected_category": "personal",
            "is_scanned": False,
        },
    ]


def pdf_specs() -> list[dict]:
    drawn = "\n".join(text for _kind, text in SCANNED_LINES)
    specs = [
        {
            "id": "pdf-01",
            "file": "pdf-01-recipe.pdf",
            "language": "en",
            "description": "A weeknight recipe for lemon lentil soup.",
            "search_terms": ["Lemon lentil soup", "red lentils", "bay leaf"],
            "expected_category": "recipes",
            "is_scanned": False,
            "paragraphs": [
                "Lemon lentil soup",
                "A simple weeknight soup. Serves 4.",
                "Ingredients: 200 g red lentils, 1 onion, 2 cloves of garlic, 1 bay leaf, 1 litre of vegetable stock, the juice of 1 lemon, 2 tablespoons of olive oil, salt and black pepper.",
                "Warm the olive oil in a pot and cook the onion until it is soft. Add the garlic, then the red lentils, the bay leaf and the vegetable stock. Simmer for 20 minutes, until the red lentils are falling apart.",
                "Take out the bay leaf. Stir in the lemon juice and season with salt and black pepper. Serve warm.",
            ],
        },
        {
            "id": "pdf-02",
            "file": "pdf-02-http-caching.pdf",
            "language": "en",
            "description": "A short technical note on HTTP caching and validators.",
            "search_terms": ["HTTP caching", "Cache-Control", "ETag"],
            "expected_category": "technology",
            "is_scanned": False,
            "paragraphs": [
                "A short note on HTTP caching",
                "This note is a reminder of how browsers and reverse proxies reuse responses.",
                "Cache-Control tells a cache how long a response stays fresh. A max-age of 60 seconds means the cached copy can be reused for one minute without asking the origin again.",
                "An ETag is a validator for one representation. On a later request the client sends If-None-Match with that ETag. If the representation has not changed, the origin answers 304 Not Modified and the client keeps the cached body.",
                "That conditional request saves bandwidth when the document is unchanged. Do not treat a response as public HTTP caching material when it carries a Set-Cookie header, unless the cache key includes the cookie.",
            ],
        },
        {
            "id": "pdf-03",
            "file": "pdf-03-personal-note.pdf",
            "language": "el",
            "description": "A personal reminder to write a few lines in a private folder.",
            "search_terms": ["μπλε ντοσιέ", "λίγες αράδες", "ράφι του δωματίου"],
            "expected_category": "personal",
            "is_scanned": False,
            "paragraphs": [
                "Προσωπική υπενθύμιση",
                "Απόψε γράψε λίγες αράδες για τη μέρα στο μπλε ντοσιέ.",
                "Άφησέ το στο ράφι του δωματίου. Μην το μοιραστείς με κανέναν.",
            ],
        },
        {
            "id": "pdf-04",
            "file": "pdf-04-film-review.pdf",
            "language": "en",
            "description": "A review of the fictional film Amber Station.",
            "search_terms": ["Amber Station", "ticket hall", "78 minutes"],
            "expected_category": "movies-tv",
            "is_scanned": False,
            "paragraphs": [
                "Film review: Amber Station",
                "Amber Station is a short feature film about a clerk who misses the last train. The story stays in one station and in one night.",
                "The film runs 78 minutes. Most of it is shot in the ticket hall, with the sound of the departures board louder than the dialogue.",
                "This film review is simple: see Amber Station in a cinema, not on a phone. The last reel earns the slow start.",
            ],
        },
        {
            "id": "pdf-05",
            "file": "pdf-05-work-note-scanned.pdf",
            "language": "el+en",
            "description": "Scanned work note about counting spare cables for a pier inventory.",
            "search_terms": ["North pier inventory", "spare cables", "εφεδρικά καλώδια"],
            "expected_category": "work",
            "is_scanned": True,
            "paragraphs": [],
        },
    ]
    scanned = specs[-1]
    missing = [term for term in scanned["search_terms"] if term not in drawn]
    if missing:
        fail(f"scanned PDF is missing search terms in the drawn text: {missing}")
    return specs


def item_from_link(link: dict) -> dict:
    return {
        "id": link["id"],
        "type": "link",
        "path": link["path"],
        "language": link["language"],
        "description": link["description"],
        "search_terms": link["search_terms"],
        "expected_category": link["expected_category"],
        "is_scanned": False,
    }


def item_from_pdf(spec: dict) -> dict:
    return {
        "id": spec["id"],
        "type": "pdf",
        "path": f"qa/fixtures/pdfs/{spec['file']}",
        "language": spec["language"],
        "description": spec["description"],
        "search_terms": spec["search_terms"],
        "expected_category": spec["expected_category"],
        "is_scanned": spec["is_scanned"],
    }


def register_fonts() -> tuple[str, str]:
    regular = find_font(FONT_REGULAR_CANDIDATES, "regular")
    bold = find_font(FONT_BOLD_CANDIDATES, "bold")
    pdfmetrics.registerFont(TTFont("FixtureSans", str(regular)))
    pdfmetrics.registerFont(TTFont("FixtureSans-Bold", str(bold)))
    return str(regular), str(bold)


def write_text_pdf(path: Path, title: str, paragraphs: list[str]) -> None:
    doc = SimpleDocTemplate(
        str(path),
        pagesize=A4,
        title=title,
        author="SecondBrain Dropzone QA fixtures",
        creator="qa/fixtures/tools/generate_pdfs.py",
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )
    title_style = ParagraphStyle(
        "fixture-title",
        fontName="FixtureSans-Bold",
        fontSize=16,
        leading=21,
        spaceAfter=8,
    )
    body_style = ParagraphStyle(
        "fixture-body",
        fontName="FixtureSans",
        fontSize=11,
        leading=15,
        spaceAfter=8,
    )
    story = [Paragraph(escape(paragraphs[0]), title_style)]
    for paragraph in paragraphs[1:]:
        story.append(Paragraph(escape(paragraph), body_style))
    story.append(Spacer(1, 4 * mm))
    doc.build(story)


def write_scanned_pdf(path: Path, font_regular: str, font_bold: str) -> None:
    """Render the note to a bilevel image and embed it as the only page content."""
    width, height = 1240, 1754  # A4 at 150 dpi
    image = Image.new("RGB", (width, height), "white")
    draw = ImageDraw.Draw(image)
    font_title = ImageFont.truetype(font_bold, 64)
    font_body = ImageFont.truetype(font_regular, 42)
    y = 150
    for kind, text in SCANNED_LINES:
        if kind == "gap":
            y += 36
            continue
        font = font_title if kind == "title" else font_body
        draw.text((110, y), text, fill="black", font=font)
        bbox = font.getbbox(text)
        y += (bbox[3] - bbox[1]) + 28
    if y > height - 80:
        fail("scanned page overflowed; shorten SCANNED_LINES")
    bilevel = image.convert("L").point(lambda pixel: 0 if pixel < 180 else 255, mode="1")
    bilevel.save(path, "PDF", resolution=150.0)


def extracted_text(path: Path) -> str:
    reader = PdfReader(str(path))
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def write_outputs() -> None:
    regular, bold = register_fonts()
    PDF_DIR.mkdir(parents=True, exist_ok=True)
    items = [item_from_link(link) for link in links()]
    for spec in pdf_specs():
        path = PDF_DIR / spec["file"]
        if spec["is_scanned"]:
            write_scanned_pdf(path, regular, bold)
        else:
            write_text_pdf(path, spec["paragraphs"][0], spec["paragraphs"])
        items.append(item_from_pdf(spec))
        print(f"wrote {path.relative_to(REPO)} ({path.stat().st_size} bytes)")
    MANIFEST_PATH.write_text(
        json.dumps(items, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"wrote {MANIFEST_PATH.relative_to(REPO)}")


def load_manifest() -> list[dict]:
    try:
        data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        fail(f"{MANIFEST_PATH.name} is not valid JSON: {exc}")
    if not isinstance(data, list):
        fail("manifest must be a JSON array")
    return data


def article_text(html: str) -> str:
    html = re.sub(r"(?is)<script.*?>.*?</script>", " ", html)
    html = re.sub(r"(?is)<style.*?>.*?</style>", " ", html)
    match = re.search(r'(?is)<div[^>]+class="[^"]*mw-parser-output[^"]*"[^>]*>(.*)', html)
    chunk = match.group(1) if match else html
    text = re.sub(r"(?is)<[^>]+>", " ", chunk)
    return re.sub(r"\s+", " ", text)


def check_shape(items: list[dict]) -> tuple[list[dict], list[dict]]:
    required = (
        "id",
        "type",
        "path",
        "language",
        "description",
        "search_terms",
        "expected_category",
        "is_scanned",
    )
    link_items = [item for item in items if item.get("type") == "link"]
    pdf_items = [item for item in items if item.get("type") == "pdf"]
    if [item.get("id") for item in link_items] != [f"link-{i:02d}" for i in range(1, 11)]:
        fail("manifest must list link-01 through link-10 in order")
    if [item.get("id") for item in pdf_items] != [f"pdf-{i:02d}" for i in range(1, 6)]:
        fail("manifest must list pdf-01 through pdf-05 in order")
    if len(items) != 15:
        fail(f"expected 15 items, found {len(items)}")

    seen_terms: dict[str, str] = {}
    category_counts = {name: 0 for name in LINK_CATEGORIES}
    for item in items:
        for field in required:
            if field not in item:
                fail(f"{item.get('id')} is missing {field}")
        if item["expected_category"] not in CATEGORIES:
            fail(f"{item['id']} category {item['expected_category']!r} is not a locked slug")
        if item["expected_category"] == FALLBACK_CATEGORY:
            fail(
                f"{item['id']} expects {FALLBACK_CATEGORY}, which is the model fallback "
                "and would hide a wrong label"
            )
        if not isinstance(item["description"], str) or "\n" in item["description"]:
            fail(f"{item['id']} description must be one line")
        if not item["description"].strip() or len(item["description"]) > 160:
            fail(f"{item['id']} description must be a short single line")
        terms = item["search_terms"]
        if not isinstance(terms, list) or not 2 <= len(terms) <= 3:
            fail(f"{item['id']} needs 2 or 3 search_terms")
        if item["language"] not in {"en", "el", "el+en"}:
            fail(f"{item['id']} language {item['language']!r} is not en, el, or el+en")
        for term in terms:
            if not isinstance(term, str) or not term.strip():
                fail(f"{item['id']} has an empty search term")
            for other in OTHER_FIXTURE_TERMS:
                if term == other or term in other or other in term:
                    fail(f"{item['id']} search term {term!r} collides with SCRUM-39 term {other!r}")
            previous = seen_terms.get(term)
            if previous:
                fail(f"search term {term!r} is used by both {previous} and {item['id']}")
            seen_terms[term] = item["id"]
        if re.search(r"\bNovember\b", item["description"], re.I):
            fail(f"{item['id']} description relies on a month; search has no date filter")

    for item in link_items:
        if item["expected_category"] not in LINK_CATEGORIES:
            fail(f"{item['id']} must use technology, recipes, movies-tv, work, or personal")
        category_counts[item["expected_category"]] += 1
        if not str(item["path"]).startswith("https://") or not str(item["path"]).isascii():
            fail(f"{item['id']} path must be an ASCII https URL")
        if "@" in item["path"]:
            fail(f"{item['id']} URL must not contain userinfo")
        if item["is_scanned"]:
            fail(f"{item['id']} is a link and cannot be scanned")
    if any(count != 2 for count in category_counts.values()):
        fail(f"links must have two items in each of {LINK_CATEGORIES}, got {category_counts}")
    greek_links = sum(1 for item in link_items if item["language"] == "el")
    if greek_links < 3:
        fail(f"expected at least 3 Greek links, found {greek_links}")
    database = next(item for item in link_items if item["id"] == "link-01")
    if not database["path"].endswith("/Database") or database["expected_category"] != "technology":
        fail("link-01 must be the Wikipedia Database article in technology")

    scanned = 0
    for item in pdf_items:
        filename = Path(item["path"]).name
        if item["path"] != f"qa/fixtures/pdfs/{filename}":
            fail(f"{item['id']} path must be qa/fixtures/pdfs/{filename}")
        if not filename.startswith(item["id"] + "-") or not filename.endswith(".pdf"):
            fail(f"{item['id']} file name must look like {item['id']}-name.pdf")
        file_path = REPO / item["path"]
        if not file_path.is_file():
            fail(f"{item['id']} file does not exist: {item['path']}")
        size = file_path.stat().st_size
        if size == 0 or size > MAX_BYTES:
            fail(f"{item['path']} is {size} bytes (limit {MAX_BYTES})")
        reader = PdfReader(str(file_path))
        if not 1 <= len(reader.pages) <= MAX_PAGES:
            fail(f"{filename} has {len(reader.pages)} pages")
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
        if item["is_scanned"]:
            scanned += 1
            if text.strip():
                fail(f"{filename} is scanned but extracted text is not empty")
            if not reader.pages[0].images:
                fail(f"{filename} is scanned but has no embedded image")
        else:
            if item["is_scanned"] is not False:
                fail(f"{item['id']} is_scanned must be false")
            for term in item["search_terms"]:
                if term not in text:
                    fail(f"{filename} text does not contain {term!r}")
            if "database" in text.lower():
                fail(f"{filename} mentions databases and could be confused with link-01")
    if scanned != 1:
        fail(f"expected exactly one scanned PDF, found {scanned}")
    if not any(item["language"] == "el" for item in pdf_items):
        fail("expected at least one Greek PDF")
    return link_items, pdf_items


def check_urls(link_items: list[dict]) -> None:
    texts: dict[str, str] = {}
    for item in link_items:
        request = urllib.request.Request(
            item["path"],
            headers={"User-Agent": USER_AGENT, "Accept": "text/html"},
        )
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                status = response.status
                content_type = response.headers.get("content-type", "")
                body = response.read()
        except Exception as exc:  # noqa: BLE001 — report the URL and stop
            fail(f"{item['id']} request failed: {exc}")
        if status != 200:
            fail(f"{item['id']} returned HTTP {status}")
        if "html" not in content_type.lower():
            fail(f"{item['id']} content-type is {content_type!r}")
        text = article_text(body.decode("utf-8", "replace"))
        if len(text) < 800:
            fail(f"{item['id']} article text is only {len(text)} characters")
        texts[item["id"]] = text
        print(f"  200 {item['id']} ({len(text)} chars)")
    for item in link_items:
        own = texts[item["id"]]
        for term in item["search_terms"]:
            if term not in own:
                fail(f"{item['id']} article text does not contain {term!r}")
            others = [other for other, text in texts.items() if other != item["id"] and term in text]
            if others:
                fail(f"{item['id']} search term {term!r} also appears in {others}")


def check_files_small() -> None:
    for path in ROOT.rglob("*"):
        if not path.is_file():
            continue
        relative = path.relative_to(ROOT).as_posix()
        if relative.startswith(("images/", "audio/")) or path.name in {
            "manifest.json",
            "README.md",
            "generate_media.py",
        }:
            fail(f"this dataset must not include {relative}")
        size = path.stat().st_size
        if size > MAX_BYTES:
            fail(f"{relative} is {size} bytes (limit {MAX_BYTES})")


def check(check_urls_too: bool) -> None:
    items = load_manifest()
    link_items, _pdf_items = check_shape(items)
    check_files_small()
    if check_urls_too:
        print("checking link URLs")
        check_urls(link_items)
    print(f"ok: {len(link_items)} links, {len(items) - len(link_items)} pdfs, no item expects {FALLBACK_CATEGORY}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="validate files without writing them")
    parser.add_argument(
        "--check-urls",
        action="store_true",
        help="request every link and require each search term in the article",
    )
    args = parser.parse_args()
    if not args.check:
        write_outputs()
    check(check_urls_too=args.check_urls)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
