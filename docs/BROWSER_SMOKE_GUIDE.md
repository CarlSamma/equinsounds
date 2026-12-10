# Browser Smoke Guide — Tiers 0–4

Purpose: verify in a real browser (with ears + speakers/headphones) everything the
headless rig (`npm run ci`) cannot hear. Work top-to-bottom; check boxes only when
observed. **No horses during smoke tests** — bench/desk only, modest volume.

## Prerequisites

- [ ] `GEMINI_API_KEY` set in `.env` (see `.env.example`) — live Lyria audio needs it.
      Without it the UI loads but Play will error (check Toast + Logs).
- [ ] `npm install && npm run dev` → app at http://localhost:3000
- [ ] Chrome/Edge (MediaRecorder freeze path is Chromium-first; Safari may differ).
- [ ] Optional token mode: if server has `STUDY_TOKEN`, set browser `localStorage` key
      `abyssal_study_token_v1` to the same value before Play/study events, else 401s.

## A. Tier 0 — copy & brand (30 seconds, eyes)

- [ ] Title/tab + header wordmark read **Abyssal Motion**; no “Equine Calm” anywhere.
- [ ] Session brief shows tempo/scale truthful disclosure + horse disclaimer lines.
- [ ] Preset tabs read: Sparse Strings / Warm Interplay / Low Density / Timber Twilight / Sustained Bed.
- [ ] Conditioning panel titled “Acoustic Conditioning” (no “Equine Safety”);
      guard button reads “Percussion muted (default)” (toggles to “Percussion allowed”).
- [ ] Breath panel titled “Breath Pacer” with “Human-operator cadence · equine entrainment untested”.
- [ ] README on screen matches: disclaimer blockquote present near top.

## B. Tier 1 — audio safety/metering (ears + eyes)

- [ ] **Play**: 1.8 s fade-in (no click/pop); audio starts after ~2 s buffer.
- [ ] **Post-DSP meter**: EQ visualiser bars move in time with perceived loudness;
      turning Master Volume down visibly reduces meter movement (pre-DSP tap would not).
- [ ] **Master volume**: drag 100%→0% → silence; back to ~70% → audio returns smoothly (no zipper/clicks on slow drag).
- [ ] **Stop**: press Stop mid-play → fade-out ~0.25 s, no abrupt cut, no lingering tail/click.
- [ ] **Pause/Play**: pause (0.8 s fade) → play again → resumes without a loud onset burst.
- [ ] **Preset switch**: click each preset → 1.6 s crossfade, no clicks/gaps beyond ~2 s.
- [ ] **Calibration badge**: reads UNCALIBRATED (or prior record). Click `Cal. tone` → 1 kHz tone audible ~3 s.
      (With an SLM: measure at 1 m, `Calibrate…`, restart page → badge shows stored reference.)
- [ ] **Limiter sanity (subjective)**: raise Phrase Drift + lower Predictability; play 1–2 min.
      Listen for hard vocal/percussive attacks — note any startling events (expected possible:
      digital ceiling bounds peaks, it cannot remove timbral surprises).

## C. Tier 2 — freeze + locked playback

- [ ] With studio playing: Frozen panel duration 30 s → `Freeze current output` → toast “Freezing 30s…”,
      after 30 s two downloads arrive: `abyssal-freeze-v1.0.0-*.wav` + `*.manifest.json`.
- [ ] Open manifest: SHA-256 present; `tempoDisclosure`/`scaleDisclosure` say UNMEASURED; masterVolume recorded.
- [ ] Terminal: `node --experimental-strip-types scripts/verification-rig/run.mjs <downloaded.wav>`
      → External WAV row prints (peak/RMS/crest/chroma via results.json).
- [ ] Load the same WAV via Frozen panel file picker → label shows name/duration/sha256/ceiling in→out; audio plays.
- [ ] While frozen plays: studio Play → toast refusal “Frozen playback active…”. `Stop frozen` → studio Play works again.
- [ ] Load a non-WAV file → error toast, no crash/no stuck audio.

## D. Tier 3 — study session

- [ ] Study panel: enter horse_id `SMOKE-001`, operator `SMOKE`, condition `BLINDED-A` → `Start session`
      → label shows session id prefix; server (if running) creates `data/study-logs/<uuid>.jsonl`.
- [ ] Play + move volume/preset/EQ → events should append (check JSONL file or `Export JSON` after stop).
- [ ] `Sync marker` → white flash ~250 ms + tone; repeat ×3 (numbered in log).
- [ ] Type observation “smoke: calm standing” → `Log observation` → toast.
- [ ] (Optional) Import a small SLM CSV (e.g. rig `out/` files renamed .csv) → toast with sha prefix.
- [ ] Try AI curation (wand / Compose) → blocked toast “disabled during study session”; deviation in log after export.
- [ ] `Stop & export` → JSON downloads as `study-<uuid>.json`; open it: header (horse/condition/versions),
      events with seq/wallIso/monoSec incl. config-snapshot, playback, sync-marker, observation, deviation, session-stop.
- [ ] `Export CSV` → downloads CSV with header row `seq,wallIso,monoSec,type,dataJson`.
- [ ] Server-side: `GET /api/study/sessions/<uuid>/export?format=csv` returns the same events (token header if enabled).
- [ ] Logs sidebar → `Export JSON` downloads telemetry JSON (this button was dead before Tier 3).

## E. Tier 4 — health spot-checks

- [ ] `GET /api/health` → `{models:{live:"lyria-realtime-exp",...}, studyAuthEnabled:...}`.
- [ ] With `STUDY_TOKEN` set on server: reload without browser token → Play/study POSTs 401 in console;
      set `localStorage abyssal_study_token_v1` → actions work again. (Unset server token = open, warning in server console.)
- [ ] Drag a conditioning knob slowly to a stop → final value settles (trailing throttle), no dropped last position.
- [ ] Rapid preset switching → no stuck “Composing…”, no console fatal errors (DevTools console clean-ish;
      known benign: Lit duplicate-output warnings if any).

## F. Projection / device checks (phone — WP2 target)

- [ ] Open on phone speaker at arm’s length: is anything audible but the midrange? (Expect little/no <180 Hz feel —
      that is the WP2 hypothesis, confirm by ear + later SLM, do not “fix” by turning volume way up.)
- [ ] Scene tabs visible on narrow width? (Known pre-existing: scene tabs hidden <780 px — Tier-1/2/3 did not change this;
      log as UX follow-up if it blocks handler use.)

## Recording results

For each failed box: note browser, OS volume, master %, preset, approximate timestamp, console errors,
and attach: downloaded manifest + rig output for the WAV (`npm run verify:rig -- file.wav` prints report;
see `docs/VERIFICATION_RIG_REPORT.md`), plus study JSON export. File issues against the tier letter above
(e.g. “B: stop click at 0.25s tail”).

## Automated UI smoke results (2026-12-10, agent-driven browser, dev server)

Verified live in Chrome via the browse tool (UI/state only — no audio judged):

- [x] **A (partial):** page title “Abyssal Motion — Generative Acoustic & MIDI Studio” (HTTP 200);
      preset tabs renamed; Frozen Verification Audio + Study Session Log panels render;
      “Percussion muted (default)” label present; Master volume slider + Cal. tone/Calibrate… present;
      Logs sidebar shows working Export JSON button next to Purge.
- [x] **D (core flow):** entered horse_id `SMOKE-001` + operator → `Start session` (Start disabled,
      Sync/Stop enabled) → `Sync marker` clicked → observation logged → `Stop & export`
      (controls reset). Server JSONL (`data/study-logs/<uuid>.jsonl`) contains, in order:
      session-header, session-start, config-snapshot, sync-marker, observation,
      safety-snapshot, session-stop. Browser JSON download fired on stop (benefit: check your Downloads).
- [ ] **B/C/E audio items (Play fade/meter/stop-fade/freeze→locked playback/calibration tone):**
      NOT exercised — live Lyria needs `GEMINI_API_KEY` on the server and audio judgment needs ears.
      Do sections B–E manually with the checklist above before any barn-adjacent use.

## Explicitly NOT smoke-verifiable here

SPL at any ear, phone passband, barn RT60/masking, horse responses, tempo/pitch truth of live output.
Those are WP2 (empty-barn phone measurements) → WP3 pilot territory. See `docs/PHD_REPORT_Equine_Audio_Studio.md` §§6,9–10.
