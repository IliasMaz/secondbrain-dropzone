# QA fixtures — links and PDFs

Fixed dataset for the Level 2 (core) checks in [docs/poc-scope.md](../../docs/poc-scope.md) section 6. Ticket: [SCRUM-38](https://liakooras.atlassian.net/browse/SCRUM-38).

The test strategy (SCRUM-19) should link here. Search queries (SCRUM-40) should name items by the `id` values in [manifest-links-pdfs.json](manifest-links-pdfs.json).

This set does not use `qa/fixtures/README.md`, `qa/fixtures/manifest.json`, `images/`, `audio/`, or `tools/generate_media.py`. Those belong to the screenshot and voice dataset (SCRUM-39).

## What is in the set

| Path | Contents |
|---|---|
| [manifest-links-pdfs.json](manifest-links-pdfs.json) | 10 links and 5 PDFs. One record per item. |
| `pdfs/` | The five PDF files. |
| [tools/generate_pdfs.py](tools/generate_pdfs.py) | Regenerates the PDFs and the manifest. |

15 items: 10 links (`link-01` … `link-10`) and 5 PDFs (`pdf-01` … `pdf-05`). Three links are Greek (`el`) and seven are English (`en`). One PDF is Greek, three are English, and the scanned PDF is `el+en`.

Article URLs are the `path` of each link record. They are not copied into `qa/fixtures/links/`. PDF `path` values are repo-relative files under `pdfs/`.

No personal data and no secrets. Nothing here needs Git LFS. Each file is under 1 MB, and each PDF is one page.

## Manifest fields

The records use the same fields as the SCRUM-39 manifest:

| Field | Meaning |
|---|---|
| `id` | Stable id, `link-01` … `link-10` or `pdf-01` … `pdf-05`. |
| `type` | `link` or `pdf`. |
| `path` | Article URL for a link, or `qa/fixtures/pdfs/<file>` for a PDF. |
| `language` | `en`, `el`, or `el+en`. |
| `description` | One short line: what the item is about. This is the topic. |
| `search_terms` | Two or three phrases that appear in that item's text and in no other item in this set. |
| `expected_category` | Exactly one slug from the locked list below. |
| `is_scanned` | `true` only for `pdf-05`, whose page is an image and has no text layer. |

`description` is the topic line. `search_terms` are the key phrases. Both live on the item, so a later rename of the slugs is a change to `expected_category` only.

Search has no date filter, and every item in a test run is ingested on the same day. Do not tell items apart by when they were saved. Use `id`, `description`, and `search_terms`. `link-01` is the databases article the demo query should find, because of its topic, not because of a month.

## Categories

Maria (Product Owner) has locked this list. `expected_category` is exactly one of these slugs:

`technology`, `recipes`, `movies-tv`, `ideas`, `work`, `personal`

Out-of-list model output falls back to `ideas`, and the item still becomes `ready`. None of these 15 items expects `ideas`. That slug is the fallback, so expecting it would count a miss as correct. The 10 links are spread across the other five slugs, two each.

| id | language | expected_category | description |
|---|---|---|---|
| `link-01` | en | technology | Encyclopedia article on databases and database management systems. |
| `link-02` | en | technology | Encyclopedia article on the Unicode character encoding standard. |
| `link-03` | en | recipes | Wikibooks recipe for spanakopita, a spinach pie. |
| `link-04` | en | recipes | Wikibooks recipe for tzatziki, a yogurt sauce. |
| `link-05` | en | movies-tv | Encyclopedia article on the film The Godfather. |
| `link-06` | el | movies-tv | Greek encyclopedia article on the film Stella. |
| `link-07` | en | work | Encyclopedia article on project management as a way of running work. |
| `link-08` | el | work | Greek encyclopedia article on telework, away from a central office. |
| `link-09` | en | personal | Encyclopedia article on a personal diary as a record of one's own days. |
| `link-10` | el | personal | Greek encyclopedia article on a personal diary, not the calendar system. |
| `pdf-01` | en | recipes | A weeknight recipe for lemon lentil soup. |
| `pdf-02` | en | technology | A short technical note on HTTP caching and validators. |
| `pdf-03` | el | personal | A personal reminder to write a few lines in a private folder. |
| `pdf-04` | en | movies-tv | A review of the fictional film Amber Station. |
| `pdf-05` | el+en | work | Scanned work note about counting spare cables for a pier inventory. |

`pdf-05-work-note-scanned.pdf` is image-only. Ingestion of that file has to OCR the page. The other four PDFs have a text layer.

Greek link URLs are percent-encoded so a client that does not accept IRIs can request them.

## How this maps to Level 2

| Criterion | How to use this dataset |
|---|---|
| A dropped URL or PDF becomes an item with extracted text, a summary and a category in under 60 seconds | Time any one link and any one text PDF, from drop until `ready`. |
| At least 13 of 15 ingest without error | Ingest all 10 links and all 5 PDFs. |
| The category is correct for at least 8 of 10 | Compare the assigned category with `expected_category`. All 15 items have one. A label of `ideas` is not a pass for any of them. |
| Hybrid search puts the right item in the top 3 for at least 8 of 10 queries | Those queries are SCRUM-40. Point each query at an `id` here, and use `search_terms` as phrases that are actually in the text. |

## Licensing and sources

- **Links.** The manifest stores the URL and a one-line description. It does not copy the article. Wikipedia and Wikibooks texts are CC BY-SA 4.0 (some pages are also available under the GFDL).
- **PDFs.** Original synthetic text written for this dataset. `Amber Station` is a fictional film. The personal note and the work note do not name a real person. No text is copied from the linked pages or from the SCRUM-39 fixtures.

## Regenerating

The committed PDFs and manifest are the dataset. Regenerate them only when the text should change:

```bash
python3 -m pip install -r qa/fixtures/tools/requirements.txt
python3 qa/fixtures/tools/generate_pdfs.py
python3 qa/fixtures/tools/generate_pdfs.py --check-urls
```

`generate_pdfs.py` needs DejaVu Sans (or Liberation Sans) so Greek is embedded as real text. On Debian/Ubuntu that is `fonts-dejavu-core`. `--check` validates the files already on disk. `--check-urls` also requests each link.
