# Sketch Time-lapse Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task if the user selects native execution; otherwise use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver an installable Sketch plugin that captures one illustration's progress and produces a local MP4.

**Architecture:** A retained Sketch plugin runtime owns recording, with separate modules for session persistence and video export. Menu commands communicate through Sketch's public session settings; the live runtime processes control requests and samples the original target. Pure recording logic receives platform adapters so failure handling can be tested independently of Sketch.

**Tech Stack:** JavaScript, Sketch 2026.3.1 public JavaScript API and supported runtime modules, a bundled PNG decoder, Node's test runner, and the existing FFmpeg/FFprobe executables.

**Spec:** [sketch-timelapse-design.md](sketch-timelapse-design.md)

## Global Constraints

- One recording may run at a time.
- Artwork and export presets remain unchanged. Version 0.3 stores a recording identifier in document metadata.
- Five-second sampling interval, PNG exports at 1×, ten distinct snapshots per second of video, and a two-second hold on the final artwork.
- Keep a new frame only if its rendered pixels differ from the preceding frame.
- The target is bound to document and layer IDs.
- Keep all source frames; update the JSON manifest atomically after committing each frame.
- Encode H.264 MP4 with compatible pixel format, a white background for transparent regions, and padding to even pixel dimensions.
- FFmpeg receives an argument array, rather than a shell command assembled from document names.
- Version 0.3 supersedes this initial limitation with persistent continuation.
- Live Sketch validation is required in addition to automated checks.

## Review Focus

- Paths with spaces, Unicode, percent signs, or shell metacharacters must remain literal paths; video tests cover these names.
- Separate menu-command runtimes must not create competing recorders; integration tests cover duplicate Start and stale control requests.
- A crash between frame commit and manifest commit must not overwrite a saved image; storage tests simulate this interruption.
- A slow export or a request to finish during capture must never overlap writes; recorder tests use delayed adapters.
- A resized or deleted target must still allow exporting the already captured sequence; recorder and live checks cover this behavior.

## File Map

Build sources and tests live in `work/sketch-timelapse/`. User-facing output is `outputs/Artboard Time-lapse.sketchplugin`, a ZIP of that bundle, and `outputs/sketch-timelapse-usage.md`.

| Source file | Responsibility |
| --- | --- |
| `package.json`, `build.mjs` | Repeatable bundle and test commands; pin the PNG decoder and bundler versions |
| `src/manifest.json`, `src/commands.js` | Sketch menu commands, destination selection, messages, and control requests |
| `src/recorder.js` | Recording state machine and sampling schedule |
| `src/session.js` | PNG comparison, numbered frame storage, manifest validation and persistence |
| `src/sketch-adapter.js` | Target resolution, PNG export, retained runtime and timer lifecycle |
| `src/video.js` | FFmpeg argument generation, process lifecycle, logs and output verification |
| `test/session.test.js`, `test/recorder.test.js`, `test/video.test.js` | Behavior and failure tests |
| `test/fixtures/` | Small transparent PNGs, duplicate encodings, and odd-size image sequences |

All paths in the following tasks are relative to `work/sketch-timelapse/`.

### Task 1: Durable capture sessions

**Files:** `package.json`, `src/session.js`, `test/session.test.js`, `test/fixtures/`.

**Interfaces:** `createSession(root, target, settings) -> Session`; `appendFrame(session, pngBytes, timestamp) -> {retained, count}`; `loadSession(folder) -> Session`; `setSessionState(session, state, error?) -> void`. A Session has `folder` and a versioned `manifest`. The manifest records `documentId`, `layerId`, `width`, `height`, `intervalMs: 5000`, `fps: 10`, `holdSeconds: 2`, `state`, and `frames: [{file, capturedAt}]`.

- [ ] Add failing tests: equal decoded pixels with different PNG metadata retain one frame; a one-pixel change retains two; frame-write failure leaves the manifest unchanged; manifest-write failure leaves the completed image recoverable; creating two sessions with identical names never collides.
- [ ] Run `node --test test/session.test.js` and confirm failures are caused by missing behavior.
- [ ] Implement the storage interfaces with injected filesystem operations, normalized decoded RGBA comparison, unique session directories, atomic replacement of manifests, and exclusive numbered frame creation. Validate loaded manifest versions, positive dimensions, and frame filenames contained inside the session. Ignore uncommitted orphan images during video assembly and preserve them on disk.
- [ ] Run `node --test test/session.test.js`; require all assertions to pass, including reopening a saved session and rejecting traversal paths or missing committed images.

### Task 2: Recorder and Sketch controls

**Files:** `src/recorder.js`, `src/sketch-adapter.js`, `src/commands.js`, `src/manifest.json`, `build.mjs`, `test/recorder.test.js`.

**Interfaces:** `createRecorder({session, capture, resolveTarget, clock, notify}) -> Recorder`; methods `start()`, `tick()`, `pause()`, `resume()`, `finish()`, `dispose()`, `status()`. `capture(target)` returns PNG bytes; `resolveTarget(documentId, layerId)` returns a live target with dimensions or a missing-target result. `finish()` returns the session after the final capture attempt and timer shutdown. It must return captured history even when the target is missing or resized.

- [ ] Add failing tests using a fake clock: initial capture immediately; next capture at 5000 ms; Pause stops sampling; Resume captures immediately; Finish captures pending changes exactly once; no concurrent captures; selection changes never alter target IDs.
- [ ] Add failing tests for resize pausing, missing-target interruption, write-error interruption, duplicate Start, stale control tokens, and Finish during a delayed capture. Assert that each case preserves prior frames and terminates or pauses timers as specified.
- [ ] Run `node --test test/recorder.test.js` and confirm expected failures.
- [ ] Implement the recorder with explicit recording, paused, stopped, and error states. Dispose timers on runtime cleanup, and report errors with the actual frame count and destination.
- [ ] Implement the Sketch adapter using public layer lookup and export APIs, `sketch/async` fibers and supported timers. Use a unique runtime token plus serialized requests in `sketch/settings` session variables so separate command contexts cannot assume shared JavaScript globals. Poll control requests every 250 ms, sample only at the five-second deadline, and reject a second active recorder.
- [ ] Implement Start, Pause / Resume, Finish, Status, and Export Saved Session menu entries. Resolve a single top-level Frame from selected layers; reject ambiguous selections. Use a standard macOS directory picker in plugin code. Do not use private Sketch model APIs. Bundle the PNG decoder and local modules while leaving Sketch runtime modules external.
- [ ] Run `node --test test/session.test.js test/recorder.test.js` and `npm run build`; require passing tests and a bundle whose manifest references existing command handlers.

### Task 3: Video assembly and recovery

**Files:** `src/video.js`, `src/commands.js`, `test/video.test.js`, `test/fixtures/`.

**Interfaces:** `buildVideoArgs(session, outputPath) -> string[]`; `exportVideo(session, {ffmpegPath, spawn}) -> Promise<{path}>`. The exporter consumes the validated manifest and committed frame order from Task 1. Finish and Export Saved Session invoke the same exporter.

- [ ] Add failing tests for literal argument handling with unusual destination names, an odd-sized transparent sequence, one frame, an unavailable executable, nonzero process exit, and retry after a failed export. Assert that failures retain all PNGs and never report a completed video.
- [ ] Run `node --test test/video.test.js` and confirm expected failures.
- [ ] Implement asynchronous FFmpeg launch through the supported process module. Normalize the committed PNG list into a safe encoding sequence, preserve frame order, composite on white, pad dimensions to even numbers, encode H.264/yuv420p at ten snapshots per second, and hold the final frame for two seconds. Write to a unique temporary MP4 and rename on successful completion. Keep an encoding error log and never overwrite an existing completed video silently.
- [ ] Wire completion messages and Finder reveal to successful process completion; expose retry through Export Saved Session. Resolve FFmpeg from the existing installation, with a clear missing-tool error.
- [ ] Run `node --test test/video.test.js`; run the real encoder integration tests with `/opt/homebrew/bin/ffmpeg` and inspect outputs with `/opt/homebrew/bin/ffprobe`. Require a three-frame sequence to last approximately 2.3 seconds and a one-frame sequence approximately 2.1 seconds, within one output frame. Verify transparency is rendered white and image order is correct.

### Task 4: Live validation and delivery

**Files:** final plugin bundle and ZIP, `outputs/sketch-timelapse-usage.md`, and verification notes under `work/sketch-timelapse/`.

- [ ] Run the full automated suite and build. Review lifecycle, persistence, literal process arguments, manifest validation, and source-document preservation before installation.
- [ ] Install the bundle through Sketch's normal plugin installation flow. Use a disposable test document for live validation. Use the Sketch MCP only through public APIs and its documented guides; never use it to call native internals. If the connection or required installation access is unavailable, preserve the build and state the exact untested step.
- [ ] Record initial artwork, multiple visible edits separated by capture intervals, an idle interval, Pause / Resume, a selection change, and the final state. Inspect screenshots and saved PNGs. Confirm menu commands communicate with the active recorder and no document or export-preset changes are introduced by recording.
- [ ] Test resize, missing target, and saved-session export after restarting Sketch only when doing so will not disrupt user work. Otherwise perform a controlled plugin-runtime restart and clearly report the limit of that check. Measure capture latency on the test document and report results as test-document measurements.
- [ ] Inspect the MP4 visually and with FFprobe. Confirm correct dimensions, ordered changes, idle-frame suppression, and final hold. Retry an export from the saved session.
- [ ] Package the verified bundle as ZIP and write concise installation, Start/Finish, recovery, and removal instructions. Include tested version, FFmpeg dependency, and any remaining validation limits. Link the deliverables in the final response.

## Execution and Review

Recommended approach: native execution in this chat because storage, recording, and export share a small set of interfaces and benefit from a single live Sketch session. After implementation, perform the independent final review required by the execution skill. Preserve intermediate work in this projectless workspace; no remote repository or publishing is required.

Self-review: all design requirements map to the four tasks. Review-focus conditions have explicit tests. Sources, session fields, and function names are consistent across tasks. The user-facing recording settings are unchanged from the approved design.

## API References

- [Sketch JavaScript environment and retained runtime](https://developer.sketch.com/plugins/javascript-environment)
- [Sketch JavaScript API](https://developer.sketch.com/reference/api/)
- [Sketch plugin installation](https://developer.sketch.com/plugins/)


## Approved 0.2.0 update

Automatic following supersedes the original fixed-target behavior. Follow artwork edits to same-sized artboards within the original active document. Ignore selection, duplication alone, renaming, root positioning, layer-list disclosure, and ruler guides. Preserve one session with target history and frame provenance. Paused edits retarget without capturing. See the updated usage and verification documents for behavior and test limits.


## Approved 0.3.0 update — implemented

- Ask once on the first meaningful artwork edit, with Not now and an automatic-recording checkbox; opening a blank file alone does nothing.
- Ask / Automatic / Only manual preferences and floating recording controls.
- Persist document identity and a local path index; continue unfinished sessions after reopening without idle frames. Preserve Pause and permanent Finish intent.
- Keep copied documents separate; survive native document ID changes on first save and discarded unsaved identity metadata at the same saved path.
- Process queued Pause/Finish before document closure. Failed Finish persistence must not report success or start encoding.
- Verify with 43 automated tests and live saved-document close/reopen checks. Full Sketch termination and overnight elapsed time were not exercised.

See the usage and verification documents for current behavior; this update supersedes conflicting initial-version lifecycle details above.
