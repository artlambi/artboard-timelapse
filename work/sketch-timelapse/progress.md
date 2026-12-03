# SDD ledger — plan: outputs/sketch-timelapse-plan.md
Ruling: Projectless directory is not a Git repository; use the dedicated work/sketch-timelapse directory and preserve the source and ledger rather than introducing worktree/commit machinery. Cost: no Git history, mitigated by shipping sources.
Pre-flight: Task 1 Session feeds Tasks 2/3 unchanged; Task 2 finish returns the Session for Task 3; Task 4 validates the same built bundle. No interface conflicts.
Task 1: in progress.
Task 1: complete — six storage tests RED→GREEN, real filesystem persistence and PNG decoding checked.
Task 2: recorder/control logic implemented; six behavior tests RED→GREEN, full suite 12/12.
Ruling: Sketch 2026.3.1 rejects require('fs') as not a core package. Bundle official @skpm/fs and @skpm/child_process compatibility packages instead of externalizing them. Cost: slightly larger plugin, live verification required.
Task 3: complete — 3 encoder tests RED→GREEN; real FFmpeg and FFprobe verify H.264/yuv420p, 4×4 padding, 2.3s sequence duration, white transparency and frame order, single-frame export, errors and retry. Suite 18/18.
Task 2: bundle built, menu/native wiring awaiting live verification.
Ruling: @skpm/fs writeFileSync ignores native write failures and exclusive flags. Added a checked Foundation NSData adapter to surface failures and prevent overwrite; tests RED→GREEN. Cost: a small native filesystem adapter, no private Sketch APIs.
Live verification: production Start command displayed the folder picker and started a session selected through Sketch. Original recorder saved 3 distinct PNGs, paused at 2, resumed, and finished. Video verified visually as initial text → purple circle → orange circle/final text. FFprobe: H.264/yuv420p, 642×362 from 641×361 artboard, 2.300s. Separate saved-session export created another MP4 without overwriting the first.
Live resize verification: second recording paused with explicit error on width 641→650; original frame preserved. Restored width before continuing.
Ruling: native UI focus changed during testing. A separate unshipped CLI harness supplies only the destination folder and logs status, calling the exact product recording/control/export functions. Original folder picker and Start were also exercised. Cost: automated menu-navigation coverage is narrower than core live-function coverage.
Final independent review: no Critical or Important findings; fresh suite 18/18.
Final: minor (deferred): errors before FFmpeg launch (missing executable or staging-folder creation) appear as alerts but do not generate encoding-error.log. Captured frames remain safe. Usage documentation distinguishes this case.
Final: Ruling: review set aside live menu/runtime behavior, forced termination, native disk-full, complex artwork fidelity, and large-document latency as requiring live evidence. Normal live capture/control/encoding tested; forced crash, native disk exhaustion, multi-hour/large-document stress remain explicitly untested. Cost: heavy real projects may expose performance or platform-specific failures not covered by the small sample.
Task 2: complete — live production and harness commands confirmed retained runtime and cross-command communication.
Task 4: complete — live resize pause/resume, closed-document interruption, interrupted-session export, saved-session retry, original installed final command, visual MP4 inspection verified. Final bundle installed byte-identically. Source/usage/verification and ZIP deliverables generated, ZIP integrity checked.
Final verification: suite 18/18; independent review no blocking findings. No running recorder left. Preserving projectless source rather than deleting it; no Git history exists.
Update 0.2.0: User approved automatic following across copies. Bounded change to current recorder. Follow actual artwork-edit events within original document, same dimensions; ignore selection/rename/root positioning/creation alone; paused edits retarget without adding frames until Resume. Keep one session with target history and frame provenance. Tests first. Replace crude sample with staged illustration.

0.2.0 completed: 25 automated tests pass. Live native edit events followed A→B after artwork edit while duplication/selection alone stayed on A. Paused B→C retarget tested through the unshipped queue harness while another document was foreground; background scripted edits intentionally ignored. Six real frames exported and visually checked. Reviewer metadata-routing finding fixed via RED/GREEN regression. Installed through Sketch Replace workflow, confirmed successful, and installed JS/manifest byte-match outputs. Temporary probes removed and original script reload preference restored. Garden SVG stages, editable Sketch file, final PNG, and slowed 8-second preview delivered. Detailed limits in outputs/sketch-timelapse-verification.md.


## 0.3.0
Implemented first-edit Ask/Automatic/Only manual flow, native controls, durable continuation and explicit Finish. 43 tests pass and build succeeds. Live QA verified new prompt, auto start, same-session reopen, paused reopen, prompted continuation, and finished-session protection. See outputs/sketch-timelapse-verification.md for limits and review details.

## 0.3.1 — prompt dismissal repair
Fixed zero-valued interval cleanup in prompts and recorder; closed prompts ignore queued ticks. Three failing regressions now pass; full suite 46/46. Live installed-plugin check confirms Not now remains dismissed after further edits. Retired pre-fix QA contexts to clear their surviving timers.

## 0.4.0 — toolbar indicator and faster capture (2026-12-03)
User reports: floating panel in the way; Sketch felt slower while recording. Live A/B on a 1600×2400 artboard: 0.3.1 stalled Sketch 2.1–2.8 s every ~6 s while idle (JS PNG decoding, not export). 0.4.0: no idle exports or stalls. Chunk-level PNG comparison replaces decoding; captures follow artwork edits, after 2 s quiet / 20 s max / 5 s min; upng-js is test-only. Floating controls replaced by a toolbar capsule placed via accessibility-measured free space, with a Pause/Finish/Folder menu. 61 tests pass. Git repo created (private GitHub: artlambi/artboard-timelapse); work on branch toolbar-indicator-and-faster-capture. Not verified live: clicking the capsule menu, edit-triggered capture during real work. Details in outputs/sketch-timelapse-verification.md.

## 0.4.1 — glass toolbar pill (2026-12-03)
User asked for the pill to use liquid glass at Sketch's own toolbar size. Inspection showed Sketch's groups are NSGlassEffectView: y 8, h 36, radius 18, regular style, 28 pt items inset 4, system 13 pt. The pill now uses NSGlassEffectView with those values (NSBox fallback before macOS 26), label-colour text, a 36 pt dot mode, and self-ignoring toolbar scan. 62 tests pass. Live preview in the user's window verified the Recording and Paused states. Dot mode, dark mode and the menu click were not checked live.

## 0.4.2 — centred pulsing dot, artboard picker (2026-12-03)
User reported the red dot sat off-centre, asked for a recording-light animation, and asked that starting with no artboard selected ask which artboard to record. The pill now draws the dot as its own layer, centred on the label's cap height, with a Core Animation pulse (skipped with Reduce Motion, stopped while paused). Start asks via Sketch's selection prompt, using one artboard automatically and staying silent on cancel. 65 tests pass. The pill was previewed live in both states; the picker dialog was not shown live.

## 0.4.3 — steady pill position (2026-12-03)
User saw the pill jump left or right while recording. Sketch's contextual toolbar changes its left extent with selection (515 to 616 pt), and the pill re-centred in the free gap on each 10 s rescan. Placement now starts at the window centre, stays put while the spot is clear (keeping its left edge as the count grows), and moves the shortest distance only when covered. 67 tests pass; stability during real work still needs the user's confirmation.

## 0.4.4 — recording-light animation (2026-12-03)
User asked for a pulsing ring like LottieFiles' "Dot recording light red". The dot is now a core layer that beats (1 to 1.15) plus a halo layer that grows to 1.9x and fades over a 1.6 s period, in Core Animation (off the main thread). It stops while paused and with Reduce Motion. The halo's fade has its own keyframes so it stays visible while large. 68 tests pass; previewed live in dark mode.
