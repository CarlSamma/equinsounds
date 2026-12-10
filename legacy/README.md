# Legacy quarantine

Moved here in Tier 4 (dead-code quarantine). These components were **never imported**
by the live app (`index.tsx` / `PromptDjMidi`) and are not built. Kept for history;
do not re-import without review.

- `components/` — `VelvetSlider`, `BpmSlider`, `StyleSlider`, `WeightSlider`, `LogViewer`
  (predecessor Abyssal/Latent-Loop UI experiments). Log export now lives in
  `LiveLogSidebar` (`Export JSON`, Tier 3).

Other historical material still in place (bannered, not moved):

- `Abysall Motion/` (folder name as originally committed) — predecessor techno specs.
- `public/assets/aistudio/Manuale_AI_Lyria__Stile_JanB_Miles_*.md` — JanB+Miles manual.
- `esayON.md`, `getStyleInstruction_explain.md` — stale predecessor docs.

Current specification: `README.md` + `docs/PHD_REPORT_Equine_Audio_Studio.md`.
