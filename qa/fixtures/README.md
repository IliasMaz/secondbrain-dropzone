# QA fixtures — screenshots and voice clips

Synthetic dataset for POC success criteria L3 (OCR) and L4 (Whisper voice notes) in [docs/poc-scope.md](../../docs/poc-scope.md) section 6. Ticket: [SCRUM-39](https://liakooras.atlassian.net/browse/SCRUM-39).

Every name, place, event, film, and project in these files is made up. There are no real people, phone numbers, email addresses, or street addresses.

## What these fixtures are

| File | Language | What it shows |
|---|---|---|
| `images/img-01.png` | el | Greek recipe card for a fictional moussaka dish, laid out like a notes screenshot |
| `images/img-02.png` | en | English technology slide about Kubernetes autoscaling |
| `images/img-03.png` | el | Greek reminder for the fictional event Festival of Zagori |
| `images/img-04.png` | en | English cinema ticket for the fictional film The Glass Lighthouse |
| `images/img-05.png` | el+en | Work note: Greek status lines and the English title Cedar report |
| `audio/voice-01.mp3` | el | Greek voice note about the fictional film Το Γαλάζιο Τετράδιο (the demo "voice note about a movie") |
| `audio/voice-02.mp3` | en | English personal note about a weekend hike at the fictional place Silverpine Ridge |
| `audio/voice-03.mp3` | el+en | Mixed Greek and English work note about a Monday staff meeting |

Images are 1200×800 PNG files, each under 1 MB, with every text glyph at least 28 px on a light background. Clips are mono MP3, 22050 Hz, 64 kbps, between 20 and 50 seconds, each under 1 MB.

The full text, search phrases, category, byte size, and (for audio) duration are in [manifest.json](manifest.json).

## ID scheme

| Prefix | Ticket | What it identifies |
|---|---|---|
| `link-NN`, `pdf-NN` | SCRUM-38 (Sofia) | Public links and PDFs for the L2 ingestion set |
| `img-NN`, `voice-NN` | SCRUM-39 (this set) | Screenshots and voice clips for L3 and L4 |
| queries | SCRUM-40 | The 10 fixed natural-language search queries |

`link-NN` and `pdf-NN` are not part of this change. They are named here so the fixture ids stay distinct when those sets land.

## Categories

Maria (Product Owner) has approved this list. `expected_category` in the manifest is exactly one of these slugs:

`technology`, `recipes`, `movies-tv`, `ideas`, `work`, `personal`

Out-of-list model output falls back to `ideas`. No fixture uses `ideas` as its expected category. That slug is the fallback, so expecting it would hide a classification failure.

| id | expected_category | Why it is that category |
|---|---|---|
| img-01 | recipes | A recipe card with ingredients and steps |
| img-02 | technology | A technology slide about Kubernetes autoscaling |
| img-03 | personal | A personal reminder for a fictional event |
| img-04 | movies-tv | A cinema ticket for a fictional film |
| img-05 | work | A work note about a Friday status report |
| voice-01 | movies-tv | A voice note about a fictional film |
| voice-02 | personal | A personal note about a weekend hike |
| voice-03 | work | A work note about a Monday staff meeting |

## How they were generated

Regenerate from the repo root:

```bash
python3 qa/fixtures/tools/generate_media.py
python3 qa/fixtures/tools/generate_media.py --check
```

`qa/fixtures/tools/generate_media.py` is the source for the words and the layout.

- Images: Pillow and DejaVu Sans (`/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf` and `DejaVuSans-Bold.ttf`). Same font files produce the same PNGs.
- Audio: gTTS 2.5.4, one language per segment, then ffmpeg to mono MP3 (`libmp3lame`, 22050 Hz, 64 kbps), with a short pause between language switches. gTTS needs network access. A later run can differ in the audio bytes. The script text is the source of the spoken words, and the committed MP3 files are the canonical clips.

`--check` needs Tesseract (`ell` and `eng`) and faster-whisper. faster-whisper 1.2.1 calls `av.open(..., metadata_errors="ignore")`, which PyAV 19.1.0 rejects. The script drops that argument before transcribing.

## Pass rules

From section 6 of `docs/poc-scope.md`:

- **L3 — OCR.** For 5 screenshots, the text is extracted and becomes searchable, and at least **4 of 5** are found by a word they contain.
- **L4 — Whisper.** For 3 clips of at most 1 minute, the transcript is stored and **3 of 3** are found by a phrase that was spoken.

The search word or phrase for each file is `search_terms` in the manifest. Each term appears in that file and in no other file in this dataset.

## Search terms

| id | search_terms | expected_category |
|---|---|---|
| img-01 | Μουσακάς | recipes |
| img-02 | Kubernetes, autoscaling | technology |
| img-03 | Ζαγορίου, Φεστιβάλ Ζαγορίου | personal |
| img-04 | The Glass Lighthouse, NORTH STAR | movies-tv |
| img-05 | CEDAR REPORT, Cedar report | work |
| voice-01 | Γαλάζιο Τετράδιο, Το Γαλάζιο Τετράδιο | movies-tv |
| voice-02 | Silverpine Ridge, Silverpine | personal |
| voice-03 | πρωινή σύσκεψη | work |

## Self-check

Run on the committed files on 2026-12-16.

- OCR: Tesseract 5.3.4, `tesseract <image> stdout -l ell+eng` (default page segmentation).
- Transcription: faster-whisper 1.2.1, model `small`, CPU, int8, VAD on. Language was `el` for voice-01, `en` for voice-02, and automatic for voice-03.
- A term counts as recovered when it appears in the output after lowercasing and stripping Greek accents. That matches the unaccented full-text search planned in ADR-0001.

| id | Result | Terms recovered |
|---|---|---|
| img-01 | pass | Μουσακάς |
| img-02 | pass | Kubernetes, autoscaling |
| img-03 | pass | Ζαγορίου, Φεστιβάλ Ζαγορίου |
| img-04 | pass | The Glass Lighthouse, NORTH STAR |
| img-05 | pass | CEDAR REPORT, Cedar report |
| voice-01 | pass | Γαλάζιο Τετράδιο, Το Γαλάζιο Τετράδιο |
| voice-02 | pass | Silverpine Ridge, Silverpine |
| voice-03 | pass | πρωινή σύσκεψη |

5 of 5 images and 3 of 3 clips recovered their primary search term. That meets the L3 bar (at least 4 of 5) and the L4 bar (3 of 3) for keyword recovery. This check does not run product search. It confirms the word or phrase is present in the OCR text or the transcript, which is what makes the file findable.

Tesseract sometimes writes the Greek letter μ as the micro sign µ. The search keywords above were still read as spelled. img-01 also has a stray `96ο` from the window dots. It does not collide with any search term.

On voice-03, automatic language detection chose Greek. The Greek phrase `πρωινή σύσκεψη` was transcribed twice. The English sentences in that clip were not transcribed in that Greek pass. The search phrase does not depend on them.

### OCR

img-01 (stdout, including the stray `96ο` and micro signs where Tesseract wrote µ for μ):

```
96ο
Σηµειώσεις

Μουσακάς

Μερίδες: 6

Υλικά

3 μελιτζάνες

500 γραμμάρια κιµά

2 κρεμμύδια

1 κουτί ντομάτα

µπεσαμέλ µε γάλα

κανέλα και αλάτι

Οδηγίες

Στρώσε μελιτζάνες, κιµά και µπεσαμέλ.
Ψήσε στους 180 βαθμούς για 45 λεπτά.
```

img-02:

```
TECHNOLOGY NOTES
Kubernetes autoscaling
Horizontal pod autoscaler
Scale on CPU and memory
Minimum replicas: 2
Maximum replicas: 12
Target utilization: 70 percent
```

img-03:

```
Υπενθύμιση

Φεστιβάλ Ζαγορίου
Σάββατο, έξι το απόγευµα

Πλατεία του χωριού

Φέρε µπουφάν και νερό

Η συναυλία αρχίζει στο ηλιοβασίλεμα
```

img-04:

```
CINEMA NORTH STAR
ADMIT ONE
The Glass Lighthouse
Date: 18 April
Screen 4
Seat 12
Showtime 19:30
Adult ticket
Price 12.00
Thank you for visiting
```

img-05:

```
Σηµείωµα δουλειάς
CEDAR REPORT

Η εβδομαδιαία έκθεση κλείνει την Παρασκευή.
Στείλε τα νούμερα πριν το μεσημέρι.

Cedar report is the Friday work update.
```

### Transcripts

voice-01 (`el`):

```
Σημείωση για μια ταινία που θέλω να θυμάμαι. Χθες το βράδυ είδα την ταινία το γαλάζιο τετράδιο. Η ιστορία ακολουθή έναν βιβλιοπόλη σε μία μικρή πόλη. Μέσα σε ένα παλιό σηρτάρι βρίσκει ένα τετράδιο με γαλάζιο εξόφυλο και σύντοs με σημείο τετράδιο. Αγνωστό ταξιδιότη, ή μου σημαίνει η τελευταία σκηνή ή η μού άρεσε πού είτε ένα τετράδιο εξόφυλο. Θέλω να την ξαναδώσει η ντομά και να γράψω τρεις γραμμές για την πλοκή. Ο τίτλος που πρέπει να μείνει είναι το γαλάζιο τετράδιο.
```

voice-02 (`en`):

```
This is a personal note for the weekend. I am going on a hiking trip to Silverpine Ridge. We leave early on Saturday morning. Follow the marked dirt path and stop for lunch beside the wooden footbridge. Each person brings water, a light jacket and the folded paper map from the kitchen drawer. The plan stays simple. Walk up in the morning. Rest at the top. Watch the late sun and walk back down before dark. There is no fee and no guide. When I search my notes later, the name to look for is Silverpine Ridge.
```

voice-03 (automatic language, Greek):

```
Σημείωση για τη δουλειά. Αύριο το πρωί έχω σύσκεψει με τη νομάδα για την παράδοση της εβδομάδας. Η φράση που πρέπει να μην είναι πρωινή σύσκεψη. . Απόψε θα ετοιμάσω τη λίστα με τα ανοιχτά θέματα. Να λέω πρωινή σύσκεψη.
```

## Synthetic content

All of the content is synthetic. Films (The Glass Lighthouse, Το Γαλάζιο Τετράδιο), the cinema (Cinema North Star), the hike (Silverpine Ridge), the work report (Cedar report), and the event (Festival of Zagori) are fictional. The recipe uses generic ingredient quantities and no personal details.
