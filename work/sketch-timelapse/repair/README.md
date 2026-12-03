# Panel repair — 2026-10-21

Root cause was a zero-valued timer ID skipped by if(timer), not a broken native button. The old timer kept re-showing a closed prompt. Production 0.3.1 fixes cancellation and guards against queued callbacks. Tests first reproduced the failure and now pass.

The uninstalled repair bundle identifies Artboard Time-lapse panels. Its retire command additionally restricts cleanup to prompt layouts labeled UI check, Resume QA, or Dismissal check, then cancels those test contexts' fibers and closes their windows. Runtime ownership was verified against CocoaScript's COSTarget source before use. Do not run broad cleanup while a real recording is active.

Future QA: stop recording; dismiss prompts; wait through subsequent timer cycles and inspect native visibility; then remove test bundles. Prefer the installed production plugin with one disposable document. See outputs/sketch-timelapse-verification.md for exact evidence.
