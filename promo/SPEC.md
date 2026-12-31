# EqualVoice promo: design spec

The film runs 1743 frames at 30 fps (58.1 s) at 1920×1080. It is made with Remotion 4.0.484 and the video-shotcraft skill, in autonomous free-creation mode.

## 1. Product brief

**EqualVoice** is an open benchmark that asks *who* speech AI fails, not only how often. The pipeline runs 100 public Mozilla Common Voice clips (CC0), 20 for each of five accent groups (US, Canadian, African, England, India), through Whisper and an intent router. It reports per-accent character error rate (CER) with 95% bootstrap CIs and Jeffreys-smoothed disparity. The new `web/` scorecard and the "What Whisper heard" explorer show this interactively.

**The film's job:** sound technically serious and humane at once. It opens on a real problem from the author's life: helping their mother, who moved from China, get through automated phone lines.

## 2. Decisions and constraints

| Requirement | Decision |
| --- | --- |
| Start from a daily-life problem | S1–S3 are the mother's call, told first-person through captions. The bank is fictional ("Northgate Bank"). Her voice is a synthetic waveform; no real voice audio is used. |
| Technically sophisticated | S5–S8 show the real pipeline, a real Whisper output (india_008), real per-clip diffs, and the real forest plot with CIs. |
| Humanity and caring | The night → dawn arc, first-person captions, and the tagline "Because everyone deserves to be heard." |
| Improve the UI | `web/` is a static scorecard and transcript explorer. The product shots are Playwright captures of it, not mock-ups. |
| Honesty | The results are exploratory and the India and US intervals overlap (11.0% vs. 11.2%). On screen the 2.4× figure is called a point-estimate gap, and S8 brackets the overlap caveat: "A signal worth investigating." The film never claims an established effect, and the README's unsourced industry statistics are left out. |
| Data safety | Only public CC0 Common Voice text appears on screen. There are no personal names, keys or customer data. |

## 3. Visual direction: grown from the product

The tokens come from `scripts/visualize.py` and `web/style.css`. Their code form is in `src/theme.tsx` and the `night`/`day` looks in `src/fixtures/Look.tsx`.

- **Type:** Inter (400–800) for UI and headlines; JetBrains Mono for transcripts, tags and status lines. Both are self-hosted woff2 files under the OFL.
- **Colour:**
  - ink `#142438`, bg `#F7F8FA`, card `#FFFFFF`, muted `#5B6B7F`, faint `#94A3B8`, grid `#E3E7ED`.
  - amber `#C26A27` marks errors and emphasis.
  - Group colours: US `#2563EB`, Canadian `#0D9488`, African `#BE185D`, England `#7C3AED`, India `#C26A27`.
- **Machine colour:** the scanline, brackets and tags in S7/S8 use `#2563EB`. That is the first bar of the EqualVoice mark, so the machine's colour stays distinct from amber, which belongs to the page's errors.
- **Arc and deliberate departure:** the story half (S1–S3) uses a *night* extension of the ink token: ink-blue field, warm amber lamplight, light text. It hands off through a warm flash into the product's daylight (S4–S9), then ends at dawn (S10). The departure is narrative. It is late at night, the phone is the only light, and the product is "morning". Every hue is still derived from ink and amber.
- **Motion:**
  - Story beats use calm easing (~40 f symmetric).
  - Product beats use the shot cards' tuned curves.
  - Each shot has one motion idea, and key information holds ≥ 30 f.

## 4. Storyboard and timeline (source of truth: `src/timeline.tsx`)

| # | id | Frames | Beat | Shot card (exact demo in `src/ref/`) |
| --- | --- | --- | --- | --- |
| 1 | call | 0–240 | Night. "NORTHGATE BANK · AUTOMATED ASSISTANT". Mom's waveform: "I want to pay my bill." twice → "Sorry, I didn't catch that." twice. | `voice-waveform-live` |
| 2 | misroute | 240–405 | The intent menu blacks out to the wrong chip: "Pay a bill" struck → "Outage support" → "Transferring · estimated wait 14 min". | `chip-grid-single-select-blackout` |
| 3 | week | 405–591 | Pull back from 23:41 "to pay one bill" to a week of such calls. Captions: "Three years ago, my family moved from China." / "Every week, I end up taking the phone from her." | `pull-back-isolation` |
| 4 | why | 591–726 | Flash to day. "She spoke clearly. It wasn't *listening.*" / "So we built EqualVoice…" | `blur-slide` |
| 5 | converge | 726–918 | Five accent groups (20 clips each, tag top-right) flow into "Five accents to start. One fair test." Hold 24 f. | `bezier-source-converge-merge` |
| 6 | retype | 918–1123 | Real output: "the cottage burned down" is retyped as "the coffee's burnt out". The intent report_outage is routed to unknown. | `typewriter-moves` · error-retype |
| 7 | scan | 1123–1273 | A scanline reads the real explorer capture and brackets 4 real misses (SUB ×3, MISROUTE ×1). | `scanline-annotate-focus` |
| 8 | crane | 1273–1453 | Start at 3.0× on the India row (18.8%, CI 11.0–28.1) and crane up to the full scorecard. The aftershock brackets the overlap caveat. | `crane-rise-reveal` |
| 9 | who | 1453–1578 | "Not just how often it fails. *Who* it fails." | `blur-slide` (title card reused) |
| 10 | wordmark | 1578–1743 | The "equalvoice" wordmark draws itself at dawn. Five equal bars, then "Because everyone deserves to be heard.", "OPEN SOURCE · SCAI DUKE 2026" and the repo URL. Hold ≥ 45 f, 12 f fade to black. | `letterspace-materialize` |

**Seams:**
- S3→S4: FlashCut (warm bright-field, 10 f, centred on the cut). This is the night → day handoff.
- Other seams are hard cuts on the scenes' own entrances.

**Captions** (`CAPTIONS`, Inter 600 at 56 px, bottom 76 px) are tied to shot offsets.

## 5. Card adaptations (the 命门 parameters are kept)

- **S5:** 5 sources instead of the demo's 3–4, with group labels "· 20 clips". Packet colour is amber. The badge is the EqualVoice 5-bar mark.
- **S7:** the page is a real 1100×580 CSS capture at 3× DPR, shown at 1400 px wide (K≈1.27) so transcripts read at about 20 px. There are 4 targets instead of 6. Status reads "READING / MISHEARINGS LOGGED · FLAGGED 0n / 04".
- **S8:**
  - The world is the real scorecard capture (1440×800 CSS at 4× DPR) shown at 1520 px.
  - Row sweeps use each group's colour.
  - The demo's KPI count-up is dropped, because the KPIs are baked into the capture.
  - The aftershock is a bracket on the caveat rather than a status flip.
  - Duration 180 f (demo 165) leaves room for two caption lines.
- **S10:**
  - New q/u/l skeleton glyphs in the same 64-unit grid.
  - Dawn palette instead of dusk lake.
  - The mark's water reflection is removed to make room for the tagline.
  - Duration 165 f (demo 105) so the tagline and credit hold ≥ 45 f.

## 6. Captures

`scripts/capture.mjs` (Playwright 1.57, Chromium headless) serves `../web` and writes the textures and the element boxes:

- `public/textures/scorecard.png`: viewport 1440×800 at dsf 4. Scrolled to the scorecard, with forest draw-in animations finished.
- `public/textures/explorer.png`: viewport 1100×580 at dsf 3. Scrolled to "What Whisper heard", sorted by highest CER.
- `src/layout.json`: element boxes in CSS px (`.frow`, `.kpi`, `.d-got`, `.clip-intent`, …). S7 and S8 place brackets and sweeps from these boxes, not by eye.

Re-capture after any web change: `python3 -m http.server 8765 --directory ../web` then `node scripts/capture.mjs`.

## 7. Sound (`src/audio.tsx`)

- **BGM:** Freesound fs:703138 "Ambient Piano Guitar Texture G Sharp" (CC0, 162 s). It is a steady bed at about −27 dBFS RMS, with volume 0.85, a 45 f fade-in and a 50 f fade-out.
  - It is gated by the `bgm` inputProp. `props-nobgm.json` renders the SFX-only version.
  - The bundled skill tracks (tech house, hip-hop) did not fit the tone.
- **SFX** (all CC0, Freesound previews):
  - error beep fs:478191 (S1 "didn't catch that" ×2, S6 misroute)
  - soft click fs:528561 (S2 pick, S7 locks ×4, S8 caveat)
  - keys fs:766640 / fs:378085, alternating with ±12% deterministic level jitter (S6 typing; backspaces at 0.82× rate)
  - subtle riser fs:859482 peaking on the S3→S4 flash
  - chime fs:879797 (S5 merge)
  - scanner fs:859535 (S7 sweep)
  - whoosh fs:701104 (S8 crane peak velocity)
  - riser-hit fs:757581 plus sparkle fs:844398 (S10 wordmark completes; riser → impact → sparkle)
- **Alignment:** `from = target peak − source energy-peak lag − output offset` (sound-design §4.6). Lags come from each file's `analysis.energy_peak_seconds`. The output offset was **measured at 1.28 f** (2048 samples of AAC priming). This pipeline is Remotion 4.0.484, AAC 48 kHz, mp4. Three probes were cross-correlated against the SFX-only render: s1 beep +1.28 f, s2 click +1.27 f, s8 click +1.29 f, each with normalised correlation 1.00. The remaining peak error is ≤ 0.44 f, inside the ≤ 0.5 f tolerance.
- **Selection honesty:** the picks were made from Freesound metadata (downloads, ratings, descriptions) and ffmpeg loudness measurements. Nobody auditioned them by ear.
- **Credits:** `public/audio/sfx/FREESOUND-CREDITS.md`, `public/audio/bgm/FREESOUND-CREDITS.md`. Manifests with SHA-256 hashes sit next to them.

## 8. Workbench

`src/workbench.ts` imports every table (`SHOT_LIST`, `CAPTIONS`, `FLASH_SEAMS`, `SFX`) from the timeline and audio modules. Title cards and captions are exposed as editable units with schemas. Open it with `node <skill>/workbench/scripts/open.mjs promo`.

## 9. Independent review and fixes

A clean-context reviewer checked the first cut against `final-review.md` and `aesthetic-rules.md`; its report is `out/review/REVIEW.md`, which is not committed. Its verdict was "ship after fixes". These changes followed:

- **S5:** the bottom caption covered the India node. It is replaced by a 32 px provenance tag at the top right. The "· 20 clips" labels that crossed the curves are dropped. A 24 f hold is added after the end caption.
- **S3:** the hero card read "23:41" next to "Sun 9:47 pm", which looked like a clock time. It is now "23 min / on the line, to pay one bill" (30 px). The tag now says "×2", matching S1.
- **Honesty:** the mother's accent (Mandarin-influenced English) is not among the five tested groups. The S5 end caption now says "Five accents to start". The S6 label says "What the speaker said", not "she", so the Common Voice speaker is not blurred with the mother.
- **Sound:**
  - The S2 click moved to the visible pick (scene frame 56, not 101).
  - The scanner, alternate keys and backspaces were raised so they sit above the bed.
  - Both masters are normalised to about −16 LUFS by `scripts/finalize.py`: one measured gain plus a latency-compensated limiter. The offset was re-measured afterwards and is unchanged.
- **Other:**
  - The flash is now a full-field warm white; the old centred oval read as grey haze.
  - Headers are ≥ 30–32 px.
  - The S8 captions get a light scrim.
  - The browser bar no longer shows `localhost`.
  - S9 is extended to 125 f so its sub line holds.
  - S10 adds the repo URL and a 12 f fade-out.
- **Kept as is:**
  - The lowercase "equalvoice" wordmark is a stylistic choice of the outro card.
  - S4 and S9 share the title-card technique on purpose: they are a pair of statements.
  - The S10 riser stays as it is. Its energy plateau (source frames 59–67) crests into the finished mark, which a frame-level envelope confirmed.
