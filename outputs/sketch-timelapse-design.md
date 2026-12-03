# Sketch time-lapse — first version

## Purpose

Record the evolution of one illustration in Sketch with minimal interruption. The user chose periodic artboard exports: the video shows the artwork in a stationary view while they freely zoom, pan, and select layers in Sketch.

This design targets the installed Sketch 2026.3.1 on this Mac. FFmpeg is already available at `/opt/homebrew/bin/ffmpeg` for video assembly. Artwork and export presets remain unchanged. Version 0.3 stores a recording identifier in document metadata.

## Experience

The plugin appears under **Plugins → Artboard Time-lapse**, with Start, Pause / Resume, Finish, Status, and Export Saved Session commands. One recording may run at a time.

1. Select an artboard (a top-level Frame in current Sketch) or a layer inside it and choose Start. If the selection does not identify exactly one target, explain how to select one.
2. Choose a local destination folder. Create a uniquely named session folder there and capture the initial artwork immediately.
3. Every five seconds, render that same artboard to PNG. Keep a new frame only if its rendered pixels differ from the preceding frame. The target is bound to document and layer IDs, so renaming and selection changes do not change what is recorded.
4. Pause stops capture; Resume captures the current state and restarts the interval. Status reports the target, recording state, number of retained frames, and destination.
5. Finish captures the current state, stops recording, and creates an MP4 in the session folder. Keep all source frames. Reveal the finished output in Finder.

These defaults are proposed for the first version: a five-second sampling interval, PNG exports at 1×, ten distinct snapshots per second of video, and a two-second hold on the final artwork. For example, 300 retained snapshots produce approximately 32 seconds of video. Timing represents visual progress; idle time is omitted. Changes made and undone between samples may not appear.

## Components and data

- **Recorder:** Sketch plugin commands and a retained runtime/timer. Resolve the target on each capture, export without changing selection or document contents, prevent overlapping captures, and release timers when stopped.
- **Session storage:** numbered PNG files and an atomically updated JSON manifest containing target IDs, original artboard dimensions, settings, timestamps, retained-frame count, and state. Commit each frame before recording it in the manifest. Compare decoded pixels rather than PNG metadata when deciding whether a frame is a duplicate.
- **Video export:** a separate FFmpeg process receives an argument array, rather than a shell command assembled from document names. Encode H.264 MP4 with compatible pixel format, a white background for transparent regions, and padding to even pixel dimensions. Retain the original aspect ratio and source PNG transparency. Record errors locally and provide a retry command.

Sampling the live target every five seconds avoids depending on document-change event coverage for the first version. Rendering occurs on Sketch's supported execution thread; video encoding runs separately. Measure export latency before considering event-based optimizations or a different default interval.

## Interruptions and edge cases

- Switching selections, pages, or documents does not retarget the recording, provided the target document remains open.
- If the target is deleted or its document is closed, stop capture, preserve frames, and report the interruption. A stopped session remains exportable.
- If artboard dimensions change, pause and explain that the first version requires consistent dimensions. Restore the original dimensions to resume, or finish the captured sequence and start another recording.
- On export or disk-write failure, stop capture and report the problem; never imply that recording continues successfully.
- A Sketch crash or quit can lose the current unsaved capture, but completed PNG files remain available. Export Saved Session can assemble a video from the committed frames after restarting. Version 0.3 supersedes this initial limitation with persistent continuation.
- If FFmpeg is unavailable or fails, preserve the frames and explain how to retry. Finishing with one captured frame produces a still video with the final hold.

## Validation before delivery

Use a disposable Sketch document to verify initial and final frames, several visible edits, duplicate suppression, Pause / Resume, stable targeting after selection changes, and correct handling of a resized or missing target. Verify frame persistence, export failures, and video retry. Inspect the MP4's dimensions and duration and visually check that its frame order matches the saved PNG sequence. Measure capture time during a short drawing session and report any noticeable interruption or untested behavior.

Deliver an installable `.sketchplugin` bundle and brief installation/use instructions. Any automated checks must cover actual failure risks, such as session persistence and safe video argument construction. Live Sketch validation is required in addition to those checks.

## Reference

Sketch's official JavaScript API documents layer lookup and image export: https://developer.sketch.com/reference/api/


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
