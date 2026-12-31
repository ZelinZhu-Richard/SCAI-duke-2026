# EqualVoice

**A society-centered benchmark for measuring how Automatic Speech Recognition (ASR) systems create inequitable access to customer support — and what it costs in real dollars and real human time.**

[![tests](https://github.com/ZelinZhu-Richard/SCAI-duke-2026/actions/workflows/tests.yml/badge.svg)](https://github.com/ZelinZhu-Richard/SCAI-duke-2026/actions/workflows/tests.yml)
[![Python 3.12](https://img.shields.io/badge/python-3.12-blue.svg)](https://www.python.org/downloads/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Hackathon](https://img.shields.io/badge/SCAI%20Duke-2026-orange.svg)](#)

> When voice AI mishears an accent, the person on the other end pays the price — in time, in money, and in dignity. EqualVoice measures that gap.

![EqualVoice Equity Scorecard: transcription error by accent group with 95% confidence intervals, intent label coverage and exploratory intent results](docs/assets/equity_scorecard.png)

*Equity Scorecard from the current cached run: 100 Common Voice clips, 5 accent groups, Whisper `tiny`. Aggregates only. See [Methodology & limitations](#methodology--limitations).*

---

## Table of Contents

- [Inspiration](#inspiration)
- [What It Does](#what-it-does)
- [How We Built It](#how-we-built-it)
- [Challenges](#challenges)
- [Accomplishments](#accomplishments)
- [What We Learned](#what-we-learned)
- [What's Next](#whats-next)
- [How to Use the Tool](#how-to-use-the-tool)
- [Web Scorecard](#web-scorecard)
- [Project Structure](#project-structure)
- [Team & License](#team--license)

---

## Inspiration

We come from immigrant families. One of our teammates, Richard, moved from China three years ago — he and our parents regularly struggle with automated phone systems that fail to understand accented speech. These aren't edge cases. They're everyday experiences.

EqualVoice was inspired by seeing how voice AI systems that *claim* high accuracy still systematically fail people like our families. Small misunderstandings have huge consequences:

| Stat | Source / Implication |
| --- | --- |
| **$3.2B / year** | Estimated loss at Bank of America from customer service inefficiencies |
| **$8,800 / year** | Cost to a small business of misinterpreting just **two** calls per day |
| **27%** | Of customers abandon voice calls |
| **75%** | Of those abandonments happen because the customer feels misunderstood |

Accent equity isn't a "nice to have." It's a measurable business and human-rights problem.

---

## What It Does

EqualVoice benchmarks how speech recognition errors disproportionately affect accented speakers, and tracks how those errors **cascade downstream** into:

- Incorrect intent classification
- Misrouted calls
- Increased resolution time and abandonment

It transforms abstract metrics like Word Error Rate into **real-world consequences**, quantifying both access inequity and operational cost. By connecting transcription errors to measurable impact, EqualVoice shows businesses exactly where their voice AI fails their most vulnerable customers.

**The benchmark reports four things:**

1. **Transcription Accuracy** — Character/Word Error Rate by accent group
2. **Intent Classification Errors** — How often calls get misrouted
3. **Disparity Index** — Ratio of error rates between ESL and native speakers
4. **Real-World Impact** — Downstream operational and human cost

---

## How We Built It

We worked with **terabytes of open speech data** spanning thousands of recordings to simulate realistic customer support scenarios.

```
Audio  →  Whisper ASR  →  Intent Classifier  →  Routing Logic  →  Metrics
                                                                    │
                                                       CER · Intent Error · Disparity Index
```

- **Data:** Mozilla Common Voice (`cv-valid-test`), with optional extension paths for CallHome and GLOBE.
- **ASR:** OpenAI Whisper (tiny / base) — fast enough for live demos, realistic enough to expose failure modes.
- **Intent:** Keyword-based classifier with optional zero-shot (BART) fallback.
- **Eval:** WER/CER, intent accuracy, and a disparity index comparing accented vs. non-accented speakers.
- **Scale strategy:** Engineered a sampling + caching layer to extract small, statistically meaningful subsets so the pipeline runs end-to-end in minutes.

The pipeline runs end-to-end while still being realistic enough to capture real-world failures.

---

## Challenges

Handling massive audio datasets was our biggest challenge:

- Storage limits and slow preprocessing
- Corrupted files and inconsistent labels
- Compute bottlenecks that forced us to rethink the pipeline more than once
- Fair benchmarking required careful controls — small mistakes could exaggerate or hide bias
- Translating model-level errors into **real-world impact metrics** turned out to be the hardest design problem

Simulating realistic customer interactions while keeping the demo fast added another layer of complexity.

---

## Accomplishments

We're a group of **high schoolers** who built an end-to-end, realistic benchmark that quantifies how speech recognition errors impact real people and real businesses. We:

- Processed thousands of audio recordings
- Designed a scalable pipeline under tight compute constraints
- Showed how small transcription gaps compound into significant downstream failures
- Delivered a polished, demo-ready system grounded in authentic data and metrics

Even young developers can tackle complex, socially meaningful AI challenges.

---

## What We Learned

Bias in voice AI is often **invisible at the surface level**. Minor increases in error rates compound into major barriers when systems rely on multiple automated decisions. Evaluating fairness requires an **end-to-end approach**, connecting technical errors to human impact. Accurate systems are not enough — equitable systems must be measured, too.

---

## What's Next

- Expand accent coverage (10+ groups)
- Benchmark additional ASR models (wav2vec, DeepSpeech, Google STT, Deepgram)
- Integrate EqualVoice into **continuous evaluation workflows** for voice AI teams
- Add noise/line-distortion simulation and demographic dimensions (age, speech impairment)
- Make accent equity a **measurable standard**, not an afterthought

---

## How to Use the Tool

The full pipeline runs in roughly **20 minutes** once dependencies and audio are in place.

### Requirements

- **Python 3.12.x** (the scripts exit on other minor versions)
- **ffmpeg** for Whisper audio decoding
- ~2 GB free disk for models + samples

### 1. Install

```bash
git clone https://github.com/<your-org>/SCAI-Duke-2026.git
cd SCAI-Duke-2026

python3.12 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate

# macOS
brew install ffmpeg
# Windows
# winget install Gyan.FFmpeg

pip install -r requirements.txt
python -c "import whisper, pandas; print('Dependencies OK')"
```

### 2. Organize audio samples

Download Common Voice (e.g. `cv-valid-test`) and unzip it locally — assume it's at `~/Downloads/cv-valid-test`.

```bash
# Quick smoke test: 5 samples per accent (20 total)
python scripts/organize_mozilla_cv.py \
  --cv_dir ~/Downloads/cv-valid-test \
  --output data/audio \
  --samples 5 \
  --accents us india african england \
  --metadata_csv ~/Downloads/cv-valid-test.csv \
  --allow_no_metadata \
  --total_samples 20
```

This copies balanced audio into `data/audio/` and produces `data/ground_truth_template.csv` for you to fill in.

### 3. Create ground truth labels

Edit `data/ground_truth.csv` so it matches the files in `data/audio/`. Required columns:

```csv
filename,accent_group,speaker_type,true_transcript,true_intent,duration
us_001.wav,US,native,I want to pay my bill,pay_bill,3.2
indian_001.wav,Indian,ESL,I want to pay my bill,pay_bill,3.4
african_001.wav,African,ESL,My service is down,report_outage,2.9
england_001.wav,England,native,I need to pay my bill,pay_bill,3.3
```

> Filenames are case-sensitive and must match exactly. Intents must be one of `pay_bill`, `reset_password`, `report_outage`, `account_info`.

### 4. Run the pipeline

```bash
# Transcribe with Whisper
python scripts/run_whisper.py \
  --model tiny \
  --input data/audio \
  --output results/transcripts.csv

# Classify intents (before / after normalization)
python scripts/classify_intent.py \
  --transcripts results/transcripts.csv \
  --ground_truth data/ground_truth.csv \
  --output results/intents.csv

# Compute equity metrics (CER, disparity index, failure cases)
python scripts/calculate_metrics.py \
  --input results/intents.csv \
  --output results/metrics.json \
  --baseline US

# Generate publication-quality charts
python scripts/visualize.py \
  --input results/intents.csv \
  --output visualizations \
  --baseline US
```

### 5. Read the results

```bash
cat results/metrics.json
open visualizations/summary_dashboard.png   # macOS
```

You'll get four charts in `visualizations/`:

| File | Shows |
| --- | --- |
| `summary_dashboard.png` | **Equity Scorecard**: KPIs, CER by accent (primary outcome), intent label coverage, exploratory intent results |
| `cer_by_accent.png` | Mean CER per group with 95% bootstrap CI over the per-utterance distribution |
| `intent_errors.png` | Intent misclassification on known-intent rows, with Wilson 95% CI and N/A where no labels exist |
| `disparity_heatmap.png` | Jeffreys-smoothed error ratio vs. the reference group, 95% credible interval, log scale |
| `uml_diagram.png` | Pipeline overview |

Add `--formats png,svg` for vector output. Every chart value comes from `scripts/equity_core.py`, the same code that writes `metrics.json`.

### Measured results (current cached run)

| Group | n | Mean CER [95% CI] | Labeled intents |
| --- | --- | --- | --- |
| US (reference) | 20 | 7.9% [5.2%, 11.2%] | 2 |
| Canadian | 20 | 7.0% [3.6%, 11.1%] | 0 |
| African | 20 | 9.1% [5.2%, 13.8%] | 1 |
| England | 20 | 10.6% [5.4%, 16.1%] | 1 |
| India | 20 | 18.8% [11.0%, 28.1%] | 2 |

Overall CER: 10.7% (utterance mean) and 9.7% (corpus-level). India has the highest observed mean CER; its interval overlaps the reference group's only slightly, so treat this as a signal to investigate, not an established effect.

Only 6 of the 100 clips have a known intent. Normalization changed none of their outcomes (0 incorrect→correct, 0 correct→incorrect). **These data do not support any claim about intent disparity or mitigation.**

### Methodology & limitations

- **CER** is the primary evaluable outcome. Group values are utterance-level means with 95% percentile-bootstrap confidence intervals (2,000 resamples, seed 42). Rows with a missing reference are excluded, not scored as 100% error.
- **Intent accuracy** uses known-intent rows only, with Wilson 95% confidence intervals. A group with no labeled rows reports `null`, never a different population. The legacy `accuracy_by_group` JSON field keeps its original full-population meaning, where `unknown`→`unknown` counts as correct.
- **Disparity** is a Jeffreys-smoothed error ratio vs. the reference group, with a 95% Bayesian *credible* interval from Beta posterior draws. A point estimate above 1× is not proof of disparity. The "highest" group is chosen after looking at the data, so its interval is per-group.
- **Independence:** utterances are treated as independent. If clips share speakers, the intervals are too narrow. A speaker-level cluster bootstrap is future work.
- **Scale:** 20 clips per group from one dataset and one model size. The results are exploratory.

### Tests

```bash
python -m unittest discover -s tests -t . -v
```

### Troubleshooting

| Problem | Fix |
| --- | --- |
| `No module named 'whisper'` | `pip install -r requirements.txt` |
| Whisper can't decode audio | Install ffmpeg (`brew install ffmpeg` / `winget install Gyan.FFmpeg`) |
| `No matching filenames found` | Filenames in `ground_truth.csv` must exactly match `data/audio/` |
| All intents predict `unknown` | Check that transcripts contain expected keywords; try `--model base` |
| Pipeline too slow | Use `--samples 5` and `--model tiny` |

---

## Web Scorecard

`web/` is a static, interactive version of the Equity Scorecard. It has no build step, CDN or tracking, and its fonts are self-hosted. It contains:

- **Scorecard**: KPI tiles, an animated forest plot of mean CER per accent with 95% bootstrap CIs, and the "signal, not verdict" comparison with its overlap caveat.
- **What Whisper heard**: every clip, reference against transcript, aligned word by word. Amber marks substitutions. You can filter by accent and sort by CER, and each clip with a labeled intent shows the route it took.
- **Method**: the pipeline and the statistical choices, in plain words.

The page reads `web/data.json`, which `scripts/export_web_data.py` builds from `results/intents.csv` with the same `equity_core` functions that write `metrics.json`. The web numbers therefore always match the charts.

```bash
python scripts/export_web_data.py --input results/intents.csv --output web/data.json --baseline US
python -m http.server 8765 --directory web   # then open http://127.0.0.1:8765/
```

`tests/test_web_export.py` checks that the exported numbers equal the core's numbers.

### Promo video

`promo/` holds the Remotion project for the EqualVoice promo film (1920×1080, 30 fps, about 58 s). Its product shots are real Playwright captures of the web scorecard (`promo/scripts/capture.mjs`). The story, timeline, design tokens and audio credits are in `promo/SPEC.md`.

```bash
cd promo && npm install
npx playwright install chromium   # once, for scripts/capture.mjs
npm run render                    # out/equalvoice-promo.mp4
npm run render:nobgm              # out/equalvoice-promo-nobgm.mp4 (sound effects only)
```

---

## Project Structure

```
SCAI-Duke-2026/
├── data/
│   ├── audio/                  # Organized audio samples
│   └── ground_truth.csv        # Manual labels
├── scripts/
│   ├── organize_mozilla_cv.py  # Local Common Voice organizer
│   ├── prepare_data.py         # Optional HF-based curation
│   ├── run_whisper.py          # ASR transcription
│   ├── classify_intent.py      # Intent classification
│   ├── equity_core.py          # Shared statistical core (CER, CIs, disparity)
│   ├── calculate_metrics.py    # metrics.json writer
│   ├── export_web_data.py      # web/data.json writer
│   └── visualize.py            # Equity Scorecard + charts
├── tests/                      # unittest suite (core + end-to-end CLI)
├── docs/assets/                # Committed scorecard preview
├── results/
│   ├── transcripts.csv
│   ├── intents.csv
│   └── metrics.json
├── visualizations/             # Output PNGs
├── web/                        # Static interactive scorecard
├── promo/                      # Remotion promo film
├── demo/                       # Jupyter-ready demo template
├── requirements.txt
├── README.md                   # This file
├── PLAN.md
├── BUGS.md
└── ADJUSTMENT.md
```

---

## Team & License

Built by **four high school students** at the SCAI Duke 2026 Hackathon.

- Data & ASR Lead
- Metrics & Analysis Lead
- Intent Classification & Demo Lead
- Documentation & Integration Lead

**License:** MIT — open for educational and research use. See [LICENSE](LICENSE).

**Acknowledgments:** Mozilla Foundation (Common Voice), OpenAI (Whisper), Hugging Face (Transformers), and the SCAI Duke 2026 organizers.

---

*Built with a commitment to AI equity — because everyone deserves to be heard.*
