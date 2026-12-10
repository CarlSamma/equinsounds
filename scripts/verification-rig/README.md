# Verification rig (bench)

Headless rig from the PhD report / modification plan (Tier 0 + bench verification).
No animals, no audio hardware required.

```bash
npm run verify:rig
# analyze a frozen preset / captured WAV afterwards:
node scripts/verification-rig/run.mjs path/to/frozen.wav
```

Outputs: `docs/VERIFICATION_RIG_REPORT.md` (tracked) and `out/` WAVs + `results.json` (gitignored, regenerate).

Checks: DSP parameter laws vs code-derived values; test-signal analysis sanity
(peak/RMS/crest/bands/transients); Tier 0 banned-claim audit over shipped source;
static chain facts (compressor present, no ceiling/master-volume/SPL/stop-fade yet).

**Phone speaker (WP2 target):** the assumed passband in `dspModel.mjs` is a
placeholder hypothesis. Replace it only with mic/SLM measurements of the actual
phone in an empty barn. Do not cite the assumed values as a device spec.
