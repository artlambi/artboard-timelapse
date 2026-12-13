# Disk Space Check Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pause a recording instead of failing when the disk is nearly full, and refuse to start a video that won't fit.

**Architecture:** A small pure module (`src/disk.js`) holds the threshold, size formatting, messages and the video estimate. The recorder and `exportVideo` take an injected `freeSpace(folder)` (null when unknown); the Sketch adapter supplies the native one.

**Tech Stack:** CocoaScript plugin bundled with esbuild; node --test.

**Spec:** docs/superpowers/specs/2026-12-13-disk-space-design.md

## Global Constraints
- Pause threshold: 1 GB free (1e9 bytes). Video estimate: kept frames' bytes × 1.5 + 200 MB.
- Unknown free space (null) never blocks anything.
- Messages: "Your disk is almost full (640 MB left), so recording is paused. Free up some space, then Resume." / "Not enough disk space to make the video: it needs about 1.2 GB and 640 MB is free. Free up some space, then use Export Time-lapse Video."

## Review Focus
- Resume while still low: pauses again with the message, takes no snapshot (recorder test).
- freeSpace throws or returns null: recording carries on (recorder test).
- Finish refused for space: frames kept, the recording is finished, videoPending set so a later Export still counts as the owed video (lifecycle test).
- Space check runs before the staging folder is created (video test: no `.encoding-*` left).

---

### Task 1: disk.js helpers
**Files:** Create `src/disk.js`; Test `test/disk.test.js`
**Produces:** `LOW_SPACE`, `formatBytes(n)->string`, `lowSpaceMessage(free)`, `videoSpaceNeeded(frameBytes)->number`, `videoSpaceMessage(need,free)`.
- [ ] Tests: `formatBytes(640e6)==='640 MB'`, `formatBytes(1.234e9)==='1.2 GB'`, `videoSpaceNeeded(100e6)===350e6`, messages match the constraints.
- [ ] Implement, run `npm test`.

### Task 2: recorder pauses on low space
**Files:** Modify `src/recorder.js` (`sample`); Test `test/recorder.test.js`
**Consumes:** `LOW_SPACE`, `lowSpaceMessage`. New option `freeSpace=()=>null`, called with `session.folder`.
- [ ] Tests: start with 500 MB free → state `paused`, no frames, error message as above; free goes to 5 GB, `resume()` → one frame; throwing freeSpace → records normally.
- [ ] Check before `capture`, `transition('paused',message)`. Run tests.

### Task 3: video refuses up front
**Files:** Modify `src/video.js` (`exportVideo` takes `freeSpace`); `src/commands.js` (pass `adapter.freeSpace`; set `videoPending` when a finishing export fails); `src/sketch-adapter.js` (`freeSpace(folder)` via `NSFileManager.attributesOfFileSystemForPath_error`, `NSFileSystemFreeSize`, null on failure); usage doc.
- [ ] Tests: too little space → throws the message, no `.encoding-*` folder; enough → encodes.
- [ ] Implement, `npm test`, `npm run build`, live check, commit, PR.
