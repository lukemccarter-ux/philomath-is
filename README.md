# philomath.is

Personal site for Luke McCarter. Static pages, served by GitHub Pages from `main`
(custom domain in `CNAME`). No build step: push to `main` and the site is live within a minute
or two.

## Layout

| Path | What it is | Edit it? |
|---|---|---|
| `index.html` | The home page: the work first (kHub record, other projects, this week's field note, free tools), then a short personal section and contact | Yes, for design or copy changes |
| `about.html` | The About page: the two bios, the house walk, and the Sketchbook | Yes, for design or copy changes |
| `now.json` | The endings of "philomath is ...": rotating on the About page, listed on the home page | Yes, by hand, any time |
| `gallery.json` | The Sketchbook strip on the About page; the importer mixes subjects evenly, newest first within each (`note` = longer blurb shown in the lightbox) | Usually via the importer; by hand to fix a caption |
| `notes/notes.json` | Field notes: one entry per week, `state` `live` or `draft` (drafts show only at `notes/?all`); the newest live entry also shows on the home page | Written by the weekly field-notes task; edit by hand to fix wording |
| `notes/index.html` | The Field notes page | For design or copy changes |
| `gallery/` | Sketchbook images (WebP, 1600 px long edge) and clips (mp4 + WebP poster) | Via the importer |
| `img/` | Project screenshots, marks, diagrams used by the Projects cards | Rarely |
| `tools/import_media.py` | Inbox importer: resize, convert, caption, append to `gallery.json` | No |
| `tools/reconcile_gallery.py` | Run after editing `gallery/` by hand: swaps in edited files, drops entries whose file is gone, imports loose files | No |
| `build.py` | Validates the JSON files; writes self-contained previews to `dist/` | No |
| `import.bat`, `preview.bat` | One-click wrappers for the two scripts (Windows) | No |

## Working copies

More than one clone exists. Always `git pull --ff-only origin main` before committing (`import.bat` does this for you).

## Update recipe

### 1. New images or clips (the Sketchbook)

1. Drop the files into the inbox folder (set `PHILOMATH_INBOX` to its path; a cloud-synced folder means
   the phone works too). Any filename. To caption it yourself, add a text file with the same name:
   `IMG_0713.JPG` + `IMG_0713.txt` containing

   ```
   caption: MK7 GTI, bronze wheels, barn light
   tags: cars
   date: 2026
   note: Optional longer blurb. Shows under the caption when the image is opened. Use it for the story.
   ```

   Tags with filter chips: `art`, `watches`, `guitars`, `music`, `cars`. Comma-separate several. Project photos go under `watches`; anything that is a render says so in the caption.
   Or skip the sidecar and name the file `tags - caption.jpg`, e.g. `art+music - Stipple, bass guitar.jpg`.
   No caption anywhere: the filename becomes the caption and Claude tidies it on the next daily pass.
2. A scheduled Claude task checks the folder each weekday morning, imports what is new, writes captions
   from your notes (or drafts them), commits to the local clone and tells you what it did. Nothing is pushed
   until you say so. To do it yourself right now: double-click `import.bat` in this folder, or run
   `python tools\import_media.py "<folder>" --write --push`.
   Imported originals move to `_imported\`; things set aside for a decision sit in `_hold\` or `_skipped\`
   with a `_why.txt` beside them. Nothing is deleted.
3. Push (or say "publish"), then check https://philomath.is a minute later.

### 2. New notes (the Now strip and the hero)

Edit `now.json`, commit, push. That's the whole process. Shape:

```json
{
  "updated": "2026-09-07",
  "completions": ["…a lover of learning", "…a weekend watchmaker"],
  "now": [
    {"k": "On the bench", "w": 2, "v": "One sentence about the current watch build."},
    {"k": "Guitar",       "w": 2, "v": "One sentence about the current guitar build or mod."},
    {"k": "Drawing",      "w": 2, "v": "One sentence about the piece under the pen."},
    {"k": "Reading",   "w": 3, "title": "Book title", "cover": "https://covers.openlibrary.org/b/isbn/<ISBN13>-M.jpg", "v": "A sentence or two."},
    {"k": "Last read", "w": 3, "title": "Book title", "cover": "https://covers.openlibrary.org/b/isbn/<ISBN13>-M.jpg", "v": "A sentence or two."}
  ]
}
```

Rules that keep it safe:

- `w` is the column width out of 6 (2 = one third, 3 = half). Any mix that adds to 6 per row looks right.
- A value written `(like this)` in round brackets is a placeholder: it never shows on the site.
  Leave one in place rather than deleting the line when you have nothing to say.
- `cover` is optional. Missing or broken covers fall back to a drawn placeholder with the title.
- `updated` drives the "updated September 2026" stamp. Bump it when you change anything.
- Broken JSON (a stray comma) makes the page fall back to the first completion and hide the Now strip.
  `python build.py --check` tells you the line and column. The importer runs the same check before every push.

### 3. Editing the gallery folder by hand

Delete a file in `gallery\` to drop it from the site; drop an edited `.jpg` with the same name to replace one;
drop a new file to add one. Then run `python tools\reconcile_gallery.py --write` (the daily task runs it too).
Replaced sources move to `gallery\_replaced\` (ignored by git). New files get a caption from their filename;
fix it in `gallery.json`.

### 4. Field notes (weekly)

A scheduled task reads the week's issues from the Gmail label NERD!, keeps only the technical newsletters
(Nate's Newsletter, The Headless Brief, Claude Code for Non-Coders, Design with AI and other individual
Substack publications; never Luke's own mail, platform digests, marketing or anything with an attachment),
and drafts one entry: a sentence or two, then three to five practical takeaways, each with its source link.
Nothing goes live without Luke's approval. To publish a draft by hand, change its `state` from `draft` to
`live` in `notes/notes.json`, run `python build.py --check`, commit and push. Summaries are paraphrased,
never quoted, and carry no workplace detail.

### 5. Anything else (copy, a new project card, design)

Edit `index.html` (home) or `about.html` (the house and the Sketchbook) directly, run `python build.py` and open
`dist\philomath-standalone.html` or `dist\philomath-about-standalone.html` to eyeball it, then commit and push.
`dist\philomath-artifact.html` is the home page trimmed for the Claude Artifact tool
(for a shareable preview before it goes live). `dist/` is ignored by git.

## Conventions

- Canadian English, no em-dashes anywhere in copy.
- Gallery files are named `YYYY-slug.webp`; the year is the EXIF capture year, else the file date.
- Nothing is ever deleted by the scripts. Originals move to `inbox\_imported\`; git history keeps the rest.
