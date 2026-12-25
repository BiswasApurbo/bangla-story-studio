# বাংলা স্টোরি Studio

**Bangla Story Studio** is a production pipeline for animated Bangla story channels. It takes a video from idea to beat sheet, shot list, thumbnail, YouTube upload and TikTok cross-post, across several channels, in one place.

**Live app:** https://bangla-story-studio-psi.vercel.app

It runs entirely in the browser. There is no account, server, API key or tracking.

![Today page](docs/screenshots/today.png)

| Beat sheet | Thumbnail designer | Phone |
| --- | --- | --- |
| ![Beat sheet](docs/screenshots/beat-sheet.png) | ![Thumbnail designer](docs/screenshots/thumbnails.png) | ![Today page on a phone](docs/screenshots/phone-today.png) |

All sample stories, characters and template text were written for this project and are labelled **Demo**. The demo contains no view or subscriber numbers.

## A day with it

1. **Channels** (`/channels`): add each channel with its type, handles, daily cap, daily goal, cooldown and made-for-kids default.
2. **Stories** (`/stories`): start from a template, then fill in the acts. Each act shows its word count, estimated narration time and what is still missing.
3. **Scenes** (`/stories/[id]/scenes`): build the shot list from the beat sheet, add visuals, cast and locations, and export it as Markdown, CSV or JSON.
4. **Library** (`/library`): keep characters, locations and symbolic objects consistent. Do-not-reuse items warn when they turn up in a second story.
5. **Thumbnails** (`/thumbnails`): write the headline, contrast two amounts, check it at phone size, export a PNG.
6. **Queue** (`/queue`): add finished videos. Main videos go first, then Shorts, oldest first. The planner spreads them over days without breaking the cap.
7. **Cross-post** (`/crosspost`): once a video is live on YouTube it moves to the TikTok list with a checklist and caption builder.
8. **Analytics** (`/analytics`): type in each day's views and subscribers. Charts use only those numbers.
9. **Today** (`/`): open this each morning. It lists what to upload, which queues are running dry and where each story stands.
10. **Settings** (`/settings`): narration speed, defaults, export and import. Export a backup often.

## Templates

| Template | Length | Acts |
| --- | --- | --- |
| Emotional family story | 12–18 min | Hook with symbolic object and insult, childhood, exam results, comparison, parents' sacrifice, failure years, turning point, success, relatives' big ask, symbolic payoff, reconciliation and moral |
| Kids counting and colours | 2–5 min | 6 |
| Wordplay Short | 20–60 s | 4 |
| Agro explainer Short | 30–90 s | 4 |
| Folklore micro-episode | 1–3 min | 4 |
| Blank | any | 3 |

## Run, test, deploy

Needs Node 22 or newer (developed on Node 26, CI uses 24).

```bash
npm install
npm run dev        # http://localhost:3000
```

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run check      # all four, in order
```

**Deploy to Vercel:** go to [vercel.com/new](https://vercel.com/new), import this repository, keep the detected Next.js settings and press Deploy. There are no environment variables.

The live app is connected to this repository, so every push to `main` redeploys it.

Data belongs to one browser and one web address. Work saved on `localhost` does not appear on the deployed site until you export it and import it there.

## How it is built

Next.js (App Router), React, TypeScript, Tailwind CSS v4, Zod and Vitest. Every page is a client component over one local store.

```
src/lib/          Pure logic with no React: easy to test
  schema.ts         Zod schemas; all types come from here
  store.ts          In-memory state, localStorage, tab sync, undo
  actions.ts        Every state change that touches several records
  text.ts           Bangla letters, words, sentences, matching, amounts
  duration.ts       Narration estimates and totals
  beats.ts          Completeness checks
  templates.ts      Story templates
  scenes.ts         Beat sheet to shot list; Markdown, CSV, JSON
  queue.ts          Ordering, caps, cooldown, planning, risk
  duplicates.ts     Duplicate and near-duplicate titles
  crosspost.ts      TikTok queue rules, captions, hashtags
  analytics.ts      Sums, daily series, standouts
  thumbnail*.ts     Readability maths; canvas drawing
  backup.ts         Export, import, repair, merge
src/components/   UI kit (ui.tsx), app shell, one folder per feature
src/app/          Routes
tests/            Vitest suites for src/lib
```

### Decisions

**Bangla text is stored exactly as typed.** Letters such as `য়` and `ো` have two valid encodings, and Unicode normalisation rewrites them. The app normalises only a throwaway copy, for search and duplicate matching. Tests check that every code point survives save, load and export.

**A letter is what a reader sees.** Character counts treat `ক্ষ` or `স্ত্রী` as single letters, and thumbnail lines never break inside a conjunct.

**Fonts are bundled.** Hind Siliguri, Baloo Da 2, Noto Sans Bengali and Tiro Bangla (all under the SIL Open Font License) ship with the app, so Bangla looks the same on every device and nothing loads from Google.

**Narration time** is words ÷ words per minute, plus a short pause per sentence. Each part is rounded to whole seconds before adding, so totals always match the parts you see.

**Queue order** is main videos first, then Shorts, oldest first by ready date. A video dated for the future does not count as due today.

**The cap** counts anything uploaded on the current local day, even if it is already live. You can still record an upload over the cap, after a warning, because the log should match what really happened. "Hit YouTube limit" pauses a channel for 24 hours when the platform itself refuses.

**Cross-posting** needs the video to be live on YouTube. Toddler content can never be included. Among videos with the same title only one goes through, unless you override it.

**Unlogged days are gaps, not zeros.** A standout is a video with at least 1.5 times the median views per logged day, shown only when three or more videos have numbers.

**Damaged data is never overwritten silently.** Unreadable records are skipped, and the raw text is kept for download in Settings.

**Editing a sample makes it yours.** "Remove demo content" deletes only samples you have not edited.

## Added beyond the brief

- Undo on every delete and bulk change, without losing edits made since
- Auto-plan, which spreads undated videos over the coming days within the cap
- Bulk add: paste a list of titles
- Near-duplicate title detection, not only exact matches
- A reading test that measures your own narration speed
- Symbol tracker showing which acts each object appears in, with a check that the hook's object returns
- Dialogue detection: a line like `নাম: “সংলাপ”` becomes a dialogue line linked to that character
- Amount helper: `৮ লাখ` becomes `৳৮,০০,০০০`
- Vertical 9:16 covers as well as 16:9 thumbnails
- Backup reminder, import by merging or replacing, and live sync between open tabs
- Keyboard shortcuts: `/` to search, `g` then a letter to change page, `?` for the list

## Limits

- **No automatic uploading or analytics.** Both need platform API keys and a server, which this project leaves out on purpose. You upload by hand and record it here.
- **Data stays in one browser.** Move it with export and import. Browser storage usually holds about 5 MB: plenty for text, but background photos add up. The app warns if a save fails.
- **Thumbnails are for text.** You can place one background image, but there are no layers or cut-outs.
- **Narration time is an estimate** until you measure your own speed in Settings.
- **The interface mixes Bangla and English.** There is no Bangla-only mode.
