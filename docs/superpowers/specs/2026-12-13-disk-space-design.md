# Disk space check — design (approved 2026-12-13)

## Why
A long recording on a nearly full drive fails badly: the snapshot that can't be written puts the
recording in its error state with macOS's raw "No space left on device", and resuming needs Start
Recording. Making the video can fail halfway through, in its staging folder. session.json itself is
safe (written to a temporary file and renamed), and saved frames are kept.

## Goals
- Before each snapshot, read the free space on the recording folder's volume.
- Under 1 GB free: pause (not error) with "Your disk is almost full (640 MB left), so recording is
  paused. Free up some space, then Resume." Resume checks again and pauses again if still short.
- Before making a video: estimate the space it needs from the frames' size and refuse up front,
  saying how much to free, leaving the frames untouched.

## Non-goals
- No earlier warning threshold, no cap on recording length.

## Approaches
1. **Check before each snapshot and before encoding (chosen).** Cheap (one file-system attributes
   call), keeps the recording resumable, and stops the video failing partway.
2. Catch the write error and turn it into a pause. Reacts only after a failed write, and depends on
   recognising error text; rejected.
3. Early warning at 5 GB as well. More noise for little gain; left out.

## Builder's calls
- Free space is read through an injected `freeSpace(folder)` (NSFileManager
  `attributesOfFileSystemForPath_error`, `NSFileSystemFreeSize`), so the recorder and export logic
  stay testable in node. If it can't be read, recording carries on as today.
- Video estimate (revised after code review): from the encoder's bitrate, max(4 Mbit/s,
  width×height×4 bit/s), times the full and 30-second videos' running time, × 1.25, plus 200 MB.
  Snapshot file size was a poor guide: lossless PNG frames made it many times too high.
- Only a refusal for space marks a Finish's video as owed (videoPending); other failures don't.
- 0 bytes free is a real reading (pauses), not "unknown".
- Sizes in messages are rounded: "640 MB", "1.2 GB".
