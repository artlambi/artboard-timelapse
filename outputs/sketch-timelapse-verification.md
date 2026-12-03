# Verification — Artboard Time-lapse 0.3.1

Built and tested on 21 October 2026 using Sketch 2026.3.1. The final plugin is installed, and the installed JavaScript and manifest match the delivered bundle byte for byte.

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
