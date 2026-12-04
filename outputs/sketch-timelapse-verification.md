# Verification — Artboard Time-lapse 0.4.4

## Recording-light animation — 0.4.4

The user asked for a light like LottieFiles' "Dot recording light red": a solid dot with a halo that pulses outward. Frames of that animation show:
- the core swelling slightly at the start of each beat;
- a soft filled halo growing from the core's edge to almost twice its size, then fading.

**What changed.** The opacity-only pulse from 0.4.2 is replaced by two Core Animation sublayers inside a 20 pt box centred on the dot. Plain sublayers scale about their centre; a view's own layer would scale from its corner.
- **Halo:** grows from 1× to 1.9× with an ease-out. It holds at 50% → 40% opacity for the first 45% of the period, then fades to 0.
- **Core:** beats 1 → 1.15 → 1 in the first 40% of each period.
- **Timing and cost:** the period is 1.6 s. Everything runs in the render server, so it adds no main-thread work.
- **When it stops:** it is removed while paused and skipped with Reduce Motion.

**Tests.** 68 automated tests pass. A new test checks that:
- the largest halo (15.2 pt) and core fit the box;
- the halo never reaches the label and stays inside the pill;
- both keyframe tracks end at time 1, with the halo fully faded.

**Live checks.** The production pill was previewed in the user's front window, in dark mode, then removed.
- Sampled presentation values: halo at 1.10× / 0.49 → 1.46× / 0.42, core at 1.09× → 1.15× → 1.01×.
- A capture shows the halo ring around the dot.
- An earlier version eased the whole group, which left the halo below 10% opacity once it was large. That is why the fade has its own keyframes.
- **Side effect:** the previews took the window-centre spot, so the user's real pill moved aside. It stays there until the document is reopened or the window is resized.

## Steady pill position — 0.4.3

The user reported that the pill sometimes jumped left or right while recording.

**Cause.** Sketch 2026.4's toolbar is contextual. In the same 1920 pt window, the left tool groups end at 515 pt with nothing selected and extend to about 616 pt when a layer is selected (measured live in both states). The pill was centred in the free gap, so each selection change moved that gap's centre by about 50 pt. The pill followed at its next 10-second rescan, which made the moves look random. Frame-count changes also re-centred it by a few points.

**Fix.**
- **Start:** the pill starts at the window centre.
- **Stay:** after that, it keeps its position, and keeps its left edge as the count widens, for as long as the spot is clear.
- **Move:** if a toolbar group would cover it, it moves the shortest distance to a clear spot, not back to a gap centre.
- **Resize:** resizing the window starts again from the centre.

**Tests.** 67 automated tests pass. New tests cover:
- the toolbar growing and shrinking under a fixed pill;
- the left edge holding as the count widens;
- an off-centre spot staying put;
- the shortest move when the toolbar grows into the pill.

**Not checked live.** The fix is placement logic, covered by tests built on toolbar positions measured live. A single preview can't show stability over time, so the user should confirm it during real work.

## Centred, pulsing dot and artboard picker — 0.4.2

Built and checked on 3 December 2026. 65 automated tests pass. The installed plugin matches the delivered bundle.

**Pill.** The dot sat low because it was an SF Symbol image inside the button's title layout.
- **Centring:** the dot is now its own 8 pt layer, placed on the label's cap-height centre using the font's ascender and cap-height metrics. A test checks the centres line up to within 0.25 pt.
- **Paused glyph:** the pause sign is drawn as two 3 pt bars at the same spot.
- **Clicks:** a transparent button covers the whole pill and opens the menu.
- **Pulse:** a Core Animation opacity animation (1 → 0.3, 0.9 s each way, ease-in-out) runs in the render server, so it adds no main-thread work. It isn't added when Reduce Motion is on, and it stops while paused.

**Artboard picker.** Start / Continue and Start New Recording no longer refuse when nothing is selected.
- **Picker:** they ask "Which artboard do you want to record?" using Sketch's standard input dialog.
  - The list shows the current page first, in layer-list order, then other pages.
  - Each artboard is listed with its size, plus its page when that isn't the current one. Duplicate names are numbered.
  - The default is the first artboard touched by any partial selection.
- **One artboard:** if the document has only one, it is used without asking.
- **No artboards:** the alert says so.
- **Cancel:** cancelling is silent.
- **Tests:** they cover the list, the default, cancel, pick-then-record, and the no-artboards message.

**Live checks.** The production pill code was previewed in the user's front window through the unshipped harness, then removed.
- Recording: the dot is centred on the text. Two captures a moment apart show different dot opacity, and the harness confirmed the pulse animation is attached.
- Paused: the bars are centred and there is no pulse.
- **Not checked live:** the picker dialog itself. Showing it would have interrupted the user's open documents, so the user should try it.

## Glass toolbar pill — 0.4.1

Built and checked on 3 December 2026 with Sketch 2026.4.1 on macOS 27.0.1. 62 automated tests pass. The installed plugin matches the delivered bundle.

**What Sketch uses.** A read-only inspection of Sketch's window showed that its toolbar groups are `NSGlassEffectView`s:
- 36 pt tall and 8 pt from the top of the window;
- corner radius 18, regular style, no tint;
- 28 pt items inset by 4 pt, with system 13 pt text.

**What changed.**
- **Glass:** the pill is now an `NSGlassEffectView` with those exact values, replacing the 30 pt NSBox capsule. Where macOS has no glass view (before macOS 26), it falls back to the old capsule at the new size.
- **Text:** the title uses full-strength label colour, matching Sketch's icons.
- **Dot mode:** on narrow windows the pill shrinks to a 36 pt circle, the same size as Sketch's one-button groups.
- **Placement scan:** it now ignores any toolbar element inside the pill's own frame. Without this, the inset button would have made the pill avoid itself.

**Live checks.** The production pill code was shown in the user's own window, next to the running 0.4.0 pill, through the unshipped harness (`preview` / `unpreview`), then removed.
- The Recording and Paused states rendered at Sketch's group height, with matching glass edges and text weight.
- The harness confirmed the titles " Recording · 5" and " Paused · 12".
- **Not checked live:** dot mode, dark mode, and opening the menu from the glass pill.

The harness build now uses one script name for every command. A millisecond mismatch had left Sketch unable to find the script.

## Toolbar indicator and faster capture — 0.4.0

Built and tested on 3 December 2026 with Sketch 2026.4.1. The installed plugin matches the delivered bundle byte for byte. 61 automated tests pass.

**Cause of the slowdown.** A live A/B test used the same disposable 1600×2400 artboard (500 gradient ovals with shadows), with a 16 ms timer measuring main-thread stalls over 20 idle seconds of recording.

- **0.3.1:** Sketch stalled for 2.1–2.8 seconds every 6–7 seconds while idle. Each export took only 0.2 seconds; the rest was decoding PNGs in JavaScript for duplicate detection.
- **0.4.0:** no exports and no stalls of 150 ms or longer over the same 20 seconds. The worst timer gap was 97 ms.

Exports of the user's own artboards measured 0.36 s (1920×1440) and 0.69 s (1600×5600). Decoding those PNGs took a further 0.08–0.17 s in JIT JavaScript and 0.8–2.9 s without JIT.

**What changed.**

- **Duplicate detection:** compares the PNG's image-defining chunks (IHDR, PLTE, tRNS, IDAT) instead of decoding pixels. Repeated exports of unchanged artwork were byte-identical in Sketch 2026.4.1. Metadata-only differences are ignored, and real pixel changes are kept (tests cover both).
- **Capture timing:** captures follow artwork edits reported by Sketch. Selection, naming, locking, layer-list, ruler and root-position changes don't count. A capture runs once the canvas has been quiet for 2 seconds, or after 20 seconds of continuous editing, and never more than once every 5 seconds. Start, Resume, retargeting and Finish still capture immediately.
- **Polling:** the 250 ms poll writes shared state only when it changes.
- **Bundle size:** the shipped bundle no longer includes the PNG decoder, which takes it from 272 KB to 101 KB.

**Indicator.** The floating panel is replaced by a capsule inside the recorded document's window, aligned with Sketch's toolbar buttons. Sketch 2026.4 draws its toolbar in SwiftUI without an NSToolbar, and a standard right-side title-bar accessory landed underneath Sketch's own avatar and share buttons. The capsule therefore reads the toolbar row's free space through the window's accessibility tree (about 40 ms, at most every 10 seconds or on a width change). It is placed in the fitting gap nearest the window centre, shrinks to a dot when space is tight, and hides when there is none. Placement tests use toolbar positions measured live.

**Live checks.**

- **Done in Sketch 2026.4.1:** on the disposable document, the capsule rendered between the tool groups ("Recording · 1"). Pause changed it to "Paused · 1" with a grey pause icon. Resume captured edits made while paused. Finish stopped the recording, removed the capsule and wrote a valid H.264/yuv420p 1600×2400 MP4. A probe confirmed that menu items built this way fire their actions.
- **Not done live:**
  - Clicking the capsule to open its menu.
  - Edit-triggered capture during real canvas work. The user was editing another document at the time, and Sketch attributes edits to the front document, so scripted edits in the background QA window were correctly ignored. Command-level tests cover this path, including idle ticks with no exports and selection-only changes leaving no edit marker.
  - Narrow-window placement on a real window. This is covered by placement tests only.

The QA harness (`build-qa.mjs`, `test/qa-04-entry.js`) is not shipped. Both QA plugins and the disposable document were removed or closed after testing.

## Earlier versions

0.3.1 was built and tested on 21 October 2026 using Sketch 2026.3.1. The final plugin is installed, and the installed JavaScript and manifest match the delivered bundle byte for byte.

## Automated verification

46 tests pass with Node 22.18.0. Tests cover decoded-pixel duplicate detection, changed pixels, failed frame writes, failed manifest commits and preserved orphan images, unique session creation, missing/unsafe frame paths, image dimension changes, recording cadence, Pause/Resume/Finish, interrupted targets, serialized captures, duplicate Start and stale controls, checked native-write failure handling, and selection ambiguity.

Real FFmpeg/FFprobe tests verify H.264/yuv420p, transparent pixels rendered white, odd dimensions padded, visual frame order, 2.3-second output for three snapshots, 2.1-second output for one snapshot, literal paths with Unicode/spaces/percent signs/shell metacharacters, failed encoder processes, retry, and preservation of existing videos.

## Persistent recording and entry prompts — 0.3.0

Fresh full-suite run: 43 passed, zero failed. The production build completed successfully. New tests cover persisted continuation, paused restoration, finished-session protection, abrupt runtime loss, failed Finish commits, close/control races, first-save ID changes, copied-document separation, discarded metadata, and remembered dismissals.

Live checks used an isolated QA plugin identifier and a disposable saved Sketch document. Native artwork events opened the Record prompt, and its automatic checkbox started recording. Closing and reopening restored the same session folder and frame history automatically, with unchanged images deduplicated. Pause survived close/reopen. Ask mode displayed Continue this recording; accepting it resumed the same recording. Finish produced an MP4 and a durable finished marker. Finished sessions stayed stopped when reopened in both Ask and Automatic modes. A later artwork edit in Automatic mode created a separate recording. A second prompted continuation/Finish/reopen sequence also stayed stopped.

Independent review found and verified fixes for failed Finish persistence, close/control request ordering, copied document identity, and discarded unsaved metadata. The reviewer added lifecycle regressions and reported no remaining Important findings.

A live first Finish observation initially still showed the preceding suspended manifest even though video export existed. Repeating the sequence with explicit state inspections confirmed durable stopped state before and after closure, including a fresh prompted session. This observation was not reproduced; no speculative code change was made.

Actual document close/reopen was tested; a full Sketch restart, forced termination, and an overnight wait were not performed because other documents were open. Abrupt runtime restoration is covered by automated tests. Moving files to a new path and cross-Mac continuation are not supported guarantees.

## Automatic following — 0.2.0

Seven new automated tests cover artwork-change routing, ignored selection/rename/root positioning/creation and layer-list/ruler metadata, ambiguous multi-artboard batches, A→B→A history and per-frame provenance, paused retargeting, cross-document/dimension rejection, failed manifest commits, and finalized-session protection.

Live Sketch event testing confirmed that duplicating/selecting B kept A targeted, and replacing artwork inside B automatically moved recording to B. Both artboards contributed frames to one session. A subsequent third-copy test ran while another document was foreground: those background edits were intentionally ignored. An unshipped harness then queued the same follow request directly; it confirmed paused retargeting without increasing the frame count, followed by resumed capture. Paused event routing itself is covered by the handler state filter and unit tests, not a complete native UI test.

The garden session retained six frames from three artboards and three target-history entries, then exported successfully. The presentation preview uses these frames at one snapshot per second (8 seconds total), distinct from normal 10 fps export. The final PNG was visually inspected.

The reviewer identified layer-list disclosure and ruler metadata as potential false edit signals. A regression test was observed failing, then passed after both were excluded. No further Critical/Important findings were reported. Sketch’s documented event API does not identify the source document, so routing is scoped to the active original document and resolves its indexed paths. Simultaneous programmatic edits across background documents and index changes within complex batched events remain unverified.

Sketch cached the previous bundle during early tests. A separate temporary harness loaded the updated code, and the production update was subsequently installed using Sketch’s Replace workflow; Sketch confirmed 0.2.0 installed successfully. The temporary probe/harness plugins and script-reload preference were removed after testing.

## Initial live Sketch verification

- Production Start opened its destination picker and began recording the disposable artboard.
- Saved initial artwork, a purple circle edit, and the orange circle/final-text edit in chronological order.
- Unchanged samples did not add frames. Pause held the count at two, and Resume/Finish preserved the final changed state.
- A selection change to an inner layer did not change the recording target.
- A 641×361 artboard produced a 642×362 H.264/yuv420p MP4 lasting 2.3 seconds. Extracted video frames were visually inspected.
- The recording runtime stopped, and saved-session export produced a second distinct MP4 while preserving the original.
- Resizing the second test artboard from width 641 to 650 paused recording with a clear message. Restoring 641 and resuming returned it to recording.
- Closing the disposable document stopped capture with its frame intact. Finish still exported that saved frame successfully. The final installed plugin also exported the preserved session.
- Observed capture times on the small test artboard were approximately 14–34 ms.

The first disposable test document was closed. The garden demo is saved separately as an editable deliverable. No recording is left running.

## Independent review

A fresh reviewer read the source, build script, plan, and design and ran the full test suite. The initial version had no Critical or Important findings; the 0.2.0 finding and fix are documented above. One minor finding is deferred: missing-encoder and staging-folder-creation failures display an alert but do not create `encoding-error.log`. Failures after video preparation starts do create that log; PNGs remain available in either case.

## Implementation decisions

- This projectless workspace has no Git repository. Source and tests are preserved and packaged instead of creating worktree/branch machinery. Trade-off: no Git commit history.
- Sketch 2026.3.1 does not bundle the `fs` module. The plugin bundles Sketch's filesystem and process compatibility packages. Trade-off: a slightly larger bundle.
- The filesystem package does not report native write failures reliably or enforce exclusive-write flags. A checked Foundation NSData adapter supplies those guarantees without using private Sketch APIs. Trade-off: a small macOS-specific adapter.
- Sketch's legacy script preprocessor must be disabled in the manifest for the bundled JavaScript. This was verified by rerunning the failed live Start command after correcting the setting.
- A separate, unshipped test harness supplied the local test destination and logged runtime state while invoking the same product functions. Production Start and its destination picker were also exercised. Trade-off: less automated menu-navigation coverage than core function coverage.
- Live runtime behavior was verified on a small disposable document. Forced Sketch termination, a physically full disk, multi-hour sessions, and complex/large artwork were not stress-tested. Reviewer's unverified platform/performance concerns are preserved here rather than treated as proven by unit tests.

## Local data

All artwork, frames, manifests, logs, and videos stay local. The plugin has no network code. It uses the existing local FFmpeg executable and retains source PNGs after video creation.


## Prompt dismissal fix — 0.3.1

The user reported Not now leaving recording prompts visible. Initial inspection found 15 retained panels, four visible, with QA labels. Closing the native windows only hid them temporarily. A fresh production prompt also reappeared after Not now, despite its dismissal being saved. The initial assumption that removed QA contexts alone caused the problem was incorrect.

Root cause: Sketch's bundled @skpm/timers returns zero for its first interval ID. Both prompt cleanup paths checked if(timer), skipped cancellation for ID 0, and left a repeating callback that showed the closed window again. Recorder cleanup used the same check. Version 0.3.1 checks timer!==undefined and the prompt callback also returns immediately when closed, protecting against an already queued tick.

Three new tests exercise the actual native-ui module with Cocoa boundary doubles and a zero-based scheduler: Not now, Record, and runtime cleanup. All three first failed because the window reopened on a subsequent tick; after the fix all 46 tests passed and the build succeeded.

Live verification used the installed 0.3.1 plugin on a fresh disposable saved document. Not now dismissed the offer; inspection after more timer cycles and another artwork edit confirmed it stayed hidden. The document was saved and closed. Old QA prompt contexts were identified by exact window title and known test-artwork labels, then their CocoaScript fibers were cleaned up so their already-running old timers could no longer resurrect windows. No user documents were closed or edited. No Sketch restart was required.

Future QA cleanup must check window visibility after subsequent timer cycles, not just immediately after a click. Test bundles and repair commands are excluded from deliverable archives.

Final check: native panel inventory returned an empty list after targeted fiber cleanup. Independent read-only review reported no Critical/Important findings and independently ran all 46 tests successfully. Installed 0.3.1 files match the delivered bundle.

## 0.5.0 — one folder per recording, JPEG frames, Settings (2026-12-04)

Requests: stop asking for a folder at every start; keep the video and frames together; make frames smaller.

- **Save location.** Asked once, then remembered (`captureRoot`; an existing value counts). A missing folder is asked for again. Each recording gets `<root>/<Doc> — <Artboard> — <d Mon yyyy HH.MM>/` holding `Frames/` (images and `session.json`) and, after Finish, `<Doc> — <Artboard>.mp4`. Re-exports add ` 2`, never overwrite. Older flat sessions keep their layout and timestamped videos.
- **Finish.** Shows "Time-lapse saved in …"; Finder no longer opens. The pill's Show Recording Folder opens the recording folder rather than Frames.
- **JPEG frames.** New recordings export JPEG at 0.9. Measured on a 1920×1440 artboard: PNG 703 KB / 395 ms, JPEG 190 KB / 280 ms, 44.6 dB PSNR against PNG (the H.264 encode alone is about 41 dB). Sketch's export is deterministic, so duplicates are detected by byte equality; the size comes from the start-of-frame marker. Sessions without `frameFormat` stay PNG, including when continued.
- **Settings…** replaces Recording Preferences: when to record, the save folder (Change…, Show in Finder), Delete frames after the video is made (off), Lossless frames (PNG) (off). Deleting frames removes `Frames/` after a successful finish and marks the document's index record `finished`, so reopening the document is not reported as a recording needing attention.

Tests: 76 pass. New coverage: folder naming and uniqueness, JPEG append/dedup/loadSession, legacy PNG sessions, a real FFmpeg-made JPEG encoded to a video beside Frames with a non-overwriting second export, ask-once (no panel when the folder exists), re-ask when missing, Lossless, frame deletion with the finished index record, and the entry policy for deleted frames.

Live (Sketch 2026.4.1, QA harness on a disposable 1600×2400 document): Sketch's JPEG export parsed and stored as `frame-000001.jpg` (251 KB) in `Timelapse QA — Timelapse QA — 4 Dec 2026 11.01/Frames`; Finish wrote `Timelapse QA — Timelapse QA.mp4` (H.264, 1600×2400) beside it. Not checked live: frame deletion, the Settings window's appearance and the first-run folder prompt. Sketch stopped answering harness commands while an unrelated "Open" panel was up.

## 0.6.0 — readable names, Pause and Stop on the pill (2026-12-04)

- **Readable names.** New titles are "<Doc> — <Artboard>", written once when both names match. Recordings from before 0.5.0 (folders like `signal-visual-mx7mgu86-36gd42oh`, videos `timelapse-<id>.mp4`) are renamed once per Sketch session to "<title> — <d Mon yyyy HH.MM>" and "<title>.mp4" (then " 2", oldest first). The document index and `lastSession` follow the new path, so continuing and exporting keep working; the running recording is skipped. Unit-tested with a legacy session, two legacy videos, an untouched running recording and the index update.
- **Pill controls (option A).** Pause/Resume and Stop are 28 pt toolbar-style SF Symbol buttons inset 4 pt, as in Sketch's tool groups; Stop shows *Finish this time-lapse?* first. The status area keeps the menu. Narrow windows fall back to dot + Pause (64 pt), then the dot (36 pt), then hidden.
- **Live.** Recording and paused pills previewed in the QA window: glass group, buttons aligned, ▶ shown while paused. Pressing Stop on a running QA recording showed *Finish this time-lapse?* (“Recording “Timelapse QA” stops and the video is made from its 1 frame…”, with Finish & Create Video and Cancel). Finishing with Delete frames on left only `Timelapse QA.mp4` (H.264, 1600×2400) in `Timelapse QA — 4 Dec 2026 12.18`, the name written once because document and artboard match. Run inside Sketch, the legacy rename turned `Timelapse-QA-mx7ot3un-rhhvlyea` into `Timelapse QA — 3 Dec 2026 16.05` and `timelapse-mx7p1fqo-35eero9o.mp4` into `Timelapse QA.mp4`, and the index followed. The earlier stalls came from harness commands missing from the QA manifest, not from the folder pickers.
- Tests: 78 pass.
