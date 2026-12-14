# Artboard Time-lapse

A local Sketch plugin that follows your artwork across artboards and records its progress as snapshots and turns them into an MP4.

## Use it — version 0.6.2

1. Start drawing inside an artboard. On the first artwork edit, the plugin asks **Record this exploration?** in a small prompt centred over the document's window. It doesn't take the keyboard, so you can keep working while it's open; once you click into it, Return records and Esc means Not now. Opening a blank document alone does not trigger it.
2. The prompt's **Save in** menu shows where the recording will go, with *Google Drive*, *iCloud Drive*, *Dropbox* or *Only on this Mac* under it. It starts on the folder this document's last recording used, or the folder the Sketch file is saved in, or the folder you picked last, or your default folder from Settings, whichever comes first. The menu also lists your recent folders and the default, and **Choose…** picks any other folder. Choose **Record**. Check **Always start and continue automatically** to make future recording automatic. **Not now** suppresses further new-recording prompts for that document; you can still start from the menu.
3. Work normally. After you change the artwork, the plugin waits until you pause for two seconds, exports the artboard at 1× and keeps the image if it changed. Exporting briefly holds up Sketch (about a quarter of a second for a 1180×1536 artboard), so it also waits until the pointer has been still for a second and no mouse button is held, which keeps it from landing mid-drag or mid-pan. It takes at most one snapshot every five seconds, and while you edit without a break, one about every twenty seconds once you let go of the pointer (never held back more than 45 seconds). Frames are written by Sketch straight to disk and compared there. While you are not editing, it does no work at all. Artwork edits in another same-sized artboard in the active recorded document move recording there automatically.
4. The recording indicator sits in the recorded document's toolbar, centred in the window, as two glass groups like Sketch's own: a round **recording light**, then a capsule with **Pause** (▶ **Resume** while paused), **Stop** and the frame count, **120f** (f for frames). It stays where it is while you work, even as Sketch's toolbar changes with your selection, and only moves if a toolbar group would cover it. The light's red dot beats gently while a red halo ripples out and fades, every 1.6 seconds. While paused the dot stays still and turns grey; the animation also stops when macOS Reduce Motion is on. The icons and count are drawn at 70% like Sketch's own toolbar icons, the count in SF Mono. **Stop** takes a last snapshot and opens the review window: **Create Video** there ends the recording and makes the video, and **Cancel** carries on recording (or stays paused) as if you hadn't clicked. Hover over a button or the count for a moment and a small tooltip appears below it, as in Sketch's own toolbar: the buttons show what they do, and the count shows the frames and how long the video will run (*120 frames · 14 s of video*). Click the light for a menu with **Pause / Resume Recording**, **Finish & Create Video**, **Show Recording Folder**, **Move Recording…** and **Trash Recording…**. Move Recording moves the recording's folder, with its frames and videos, into a folder you pick (if its folder also holds other files, only the frames move, into a new folder of the recording's name). Recording carries on there, and the document finds it there next time. Trash Recording is for a false start: after you confirm, the recording stops without a video and its folder moves to the macOS Trash (you can put it back from there). The document then stays quiet, like **Not now**, even in Automatic mode; use **Start Recording** to begin a new one. On a narrower window the capsule drops the count, then the indicator shrinks to the light alone (which shows pause bars while paused, since there is no Resume button beside it), and it hides if the toolbar has no room. The same commands are under **Plugins → Artboard Time-lapse**.
5. **Finish & Create Video** ends that recording permanently, opens the **review window** (below), and creates the MP4 in the recording's folder, plus a 30-second version when the full video runs longer than 30 seconds. A **Time-lapse saved** banner appears at the bottom of the canvas, in the same liquid glass and size as Sketch's own export banner: click its arrow to show the video in Finder, or its ⓧ to close it. A ring around the ⓧ fills as the banner counts down; it closes by itself after ten seconds, and Finder does not open unless you click the arrow. **Start New Recording…** creates a separate recording.

Every open document can record at the same time, one recording per document, each with its own indicator in its own window. The menu's **Pause or Resume**, **Finish Recording** and **Show Recordings** act on the document in front.

## Where recordings are saved

Every recording gets its own folder inside the folder you pick in the Record prompt, holding the video and its frames together. Pick your project's folder to keep the time-lapse with the rest of the project:

```
Time-lapses/
  Garden — Hero — 4 Dec 2026 14.32/
    Garden — Hero.mp4        ← created when you Finish
    Garden — Hero — 30 s.mp4 ← the whole session in 30 seconds, for longer recordings
    Frames/                  ← snapshots and session.json
```

The folder is named after the document, the artboard (once, if they share a name), and when the recording started. Exporting again never overwrites a video; it adds `Garden — Hero 2.mp4` (and `Garden — Hero — 30 s 2.mp4`). Recordings that start automatically go to the prompt's suggested folder; Automatic mode asks with the prompt for your very first recording. Recordings made before 0.5.0 stay where they are and keep working. From 0.6.0, their folders and videos lose the random code at the end of their names the next time the plugin runs: `signal-visual-mx7mgu86-36gd42oh` becomes `signal visual — 4 Dec 2026 10.12`, and `timelapse-mx7nbifr-bkstv9yx.mp4` becomes `signal visual.mp4`. A recording that is running is left alone until next time.

Snapshots are JPEG at 90% quality, about a quarter of the size of PNG and quicker to export, with no visible difference in the video. Recordings started before 0.5.0 keep using PNG, so one recording never mixes formats.

## Settings

**Plugins → Artboard Time-lapse → Settings…** opens a small window in three groups, laid out like System Settings:

- **Recording › When you edit a document**: Ask before recording (default), Record automatically, or Only when I start it. A line underneath says what the chosen mode does.
- **Default folder**: the folder new recordings fall back to when nothing better is suggested, with **Show in Finder** and **Change…**. The first folder you ever record into becomes the default; later picks in the Record prompt don't change it.
- **Frames › Delete frames after the video is made** (switch): off by default. When on, Finish keeps only the video in the recording's folder.
- **Frames › Lossless frames (PNG)** (switch): off by default. About four times larger; applies to new recordings.

**Start Recording…** and **Start New Recording…** open the same prompt, with its **Save in** menu, so you choose where each recording goes. **Start Recording…** manually starts or restores a recording at any time when this document isn't already recording. If no artboard is selected, it asks **Which artboard do you want to record?** and lists the current page's artboards first, with their sizes. If the document has only one artboard, it records that one without asking.

## Coming back tomorrow

Close your saved Sketch document and reopen it later on this Mac. An unfinished recording keeps the same folder and frame history. In Ask mode, choose **Continue** when prompted. In Automatic mode, it resumes by itself. Closed or idle time adds no duplicate frames.

A paused recording reopens paused. A finished recording stays finished; further artwork edits can begin a new recording according to your preference. Only manual mode leaves starting and continuing to the menu.

Save the Sketch document so you can reopen it. The plugin stores a small recording identifier in document metadata and keeps a local folder/path index. Artwork and export presets are unchanged. A separate copied document is treated as a separate project. Moving or renaming files between sessions may require starting a new recording; the previous session remains exportable. Keep recording folders in their chosen location, or use **Move Recording…** to move one.

Only one recording can run at a time. Close its document or Finish before recording another document. Sessions already stopped by version 0.2 remain finished; they are still exportable.

### Working on two Macs

Save the recording in a synced folder (Google Drive, iCloud Drive, Dropbox, OneDrive) and you can carry on from either Mac. The document remembers where its recording lives inside the drive, so when you open it on your other Mac, the plugin finds the same folder there, even when the drive's folder name differs, as Google Drive's does with the account in it, and keeps recording into it. Each Mac names its frames with its own short tag (`frame-k3x9-000123.jpg`) and keeps its own list of them (`frames-k3x9.json`), so the two Macs never write the same file. The review window and the video put every Mac's frames together, in the order they were taken. If the folder isn't on that Mac (the drive isn't set up there, or it hasn't synced yet), the plugin asks you to find the recording or start a new one there. Recordings saved under *Only on this Mac* stay on that Mac.

### Reviewing before the video is made

Finish and Export Time-lapse Video first open a review window (Export skips it when a recording has a single snapshot; Stop always shows it). The header names the recording and when it ran (*300 snapshots · 01:00 – 01:25*). Below it is one snapshot at a time, with its position and time in a pill at the bottom and a red *Left out* (or grey *Trimmed*) badge when it won't be in the video. Under that is a filmstrip of thumbnails with a yellow trim frame round the part that goes in the video, like QuickTime's trim bar. Trimmed parts are washed out, left-out snapshots are tinted red with red ticks above and below, and a white line marks where you are. Click or drag anywhere else on the strip to scrub.

- **▶** (or Space) plays the video as it will be made: only the snapshots you keep, at its speed of 10 per second, from the snapshot on screen (or from the start, at the end). Press it or Space again to pause; stepping or clicking the filmstrip also stops it. Leave Out, I and O pause it first, so they act on the snapshot on screen.
- **‹ ›** or the arrow keys step one snapshot at a time.
- **Drag the yellow handles** at either end of the frame to trim; the big preview shows the snapshot under the handle as you drag, and the handles stop at each other. For finer control, press and hold a handle for half a second before dragging (or hold Option): the handles turn orange and each snapshot takes about 10 points of travel instead of a sliver.
- **I** and **O** set the start and end at the snapshot you're on, as in video editors.
- **Leave Out** (or ⌫) drops just this snapshot; on a left-out or trimmed one it becomes **Put Back**.
- The line at the bottom says what you'll get, for example "200 of 300 snapshots · 22 s video". **Reset** keeps every snapshot again.
- **Create Video** (Return) makes the videos from the kept snapshots. **Cancel** (Esc) makes no video. After Stop or Finish on a live recording, it simply carries on recording. Otherwise the recording, its snapshots and its earlier cuts stay as they were, and Export Time-lapse Video picks up from there.

Cuts are saved in the recording's `session.json` as `edit`, by snapshot file name (`from`, `to` and `leftOut`), so they keep meaning the same snapshots. The snapshot files are never deleted by reviewing, so cuts can be changed or undone the next time you export; snapshots recorded after an export reopen the end. "Delete frames after the video is made" still deletes the whole Frames folder after Finish, cut or not. If you cancel the review at Finish, the export that later makes the video deletes them instead. While the review window is open, other documents' recordings pause, as they do for Sketch's own dialogs.

The video plays ten captured snapshots per second, then holds the last image for two seconds. A session with 300 distinct snapshots produces about 32 seconds of video. Idle periods disappear.

When that full video would run longer than 30 seconds, Finish also makes a 30-second version beside it: the whole session sped up, ending on the same two-second hold. It shows every snapshot while they fit at up to 30 per second (840 snapshots, about 70 minutes of steady work); beyond that it picks evenly spaced ones, always starting with the first snapshot and ending with the last. Changes made and undone between snapshots may be missed. Sketch reports edits without saying which document they came from, so edits count only while the recorded document is the one in front.

## Working with copies

Duplicate your artboard, then keep drawing on the copy. The first artwork edit moves recording to that copy, with a short message. The previous artboard’s final state and the copy’s changes stay in the same session and video. You can repeat this, or return to an earlier version and edit it again.

While paused, artwork edits can change the target but add no frames. Resume captures the latest target. **Show Recordings** says which artboard each document is recording. Copies must keep the original dimensions.

Automatic following applies to any same-sized artboard you edit in the original active document; it does not identify a copy’s ancestry. If you work on an unrelated artboard of that size, it will follow that too. Editing background documents through scripts is outside this workflow.

## Installation

The plugin is supplied as `Artboard Time-lapse.zip`. Unzip it and double-click `Artboard Time-lapse.sketchplugin`. Sketch copies it into its Plugins folder. To update an installed version, open the new bundle and replace the previous copy when prompted.

Tested with Sketch **2026.3.1** on this Mac. Videos are made by macOS's own video encoder, through a small program inside the plugin (`Contents/Resources/timelapse-encoder`, built from `native/encoder.swift` for Apple silicon and Intel), so nothing else needs installing. The encoder isn't notarized by Apple, so when the plugin arrives as a download, macOS would refuse to run it; the plugin clears the "downloaded from the internet" flag on that one bundled file right before running it, and touches nothing else. The plugin does not download anything or upload artwork.

## Interrupted recording

- Keep the recorded artboard at its original size. Resizing pauses capture; restore the dimensions and Resume, or Finish to export the existing frames.
- Layers hanging over the edges of an artboard that doesn't clip its content are left out of the snapshots: Sketch exports them, making the image bigger, and the plugin cuts the artboard back out. When it can't tell exactly where the artboard sits (a shadow or blur reaching past an edge, say), it pauses with *Layers outside “Header” make its image bigger…*: turn on Clip Content or move those layers inside, then Resume.
- Keep some disk space free. Before each snapshot the plugin checks the drive holding the recording: with less than 1 GB left it pauses (*Your disk is almost full (640 MB left), so recording is paused*) instead of failing; free up space and Resume. Before making the video it estimates the space the videos need from their length and pixel size (about 270 MB for 300 snapshots of a 1180×1536 artboard, margin included); when that isn't free, the video isn't started and the message says how much is needed. The snapshots are kept, and a Finish refused this way is completed by the next Export Time-lapse Video (including deleting the frames, if that setting is on).
- Closing the document suspends an unfinished recording. Deleting its target interrupts capture; saved frames remain available.
- After Sketch quits or a recording runtime stops, choose **Export Time-lapse Video…** and select the recording's `Frames` folder (or, for recordings before 0.5.0, the folder containing `session.json`). It creates a new video (and 30-second version, for longer recordings) without overwriting a prior one.
- A failure after video preparation begins leaves the frames intact and writes `encoding-error.log` in the `Frames` folder. If either video fails, neither is kept. A missing encoder (reinstall the plugin) or failure to create its staging folder is reported in an alert without a log. Retry with Export Time-lapse Video after resolving the error.
- Moved a recording's folder, for example into iCloud? The next time you open, continue or finish that document, the plugin asks **Can’t find this document’s recording**. Choose **Find Folder…** and select the recording's `Frames` folder (or, before 0.5.0, the folder with `session.json`) to carry on where you left off, or **Start New Recording** to leave it behind.
- Reopening an unfinished recording uses your Ask / Automatic / Only manual preference. Missing files or an interrupted error state show a recovery message instead of silently losing history.

Keep the frames and `session.json` together. An incomplete image left by an interrupted write may remain in the folder but is not included in the video unless it was committed in the manifest.

## Output and limits

Transparent areas become white in the MP4 (and in JPEG frames); PNG frames keep transparency. The video uses H.264 and adds at most one white pixel along the right or bottom edge when necessary for even video dimensions. Only one artboard is captured at a time, with switches stored in the session history.

Live checks covered captured edits, unchanged-frame suppression, pause/resume, selection changes, automatic pause on resize, Finish, and exporting a saved session after the recorder stopped. Exporting a large artboard briefly blocks Sketch (about 0.2–0.7 seconds for 1600–1920 pt wide artboards in tests), which is why 0.4.0 waits for a pause in your editing and skips exports entirely while you are idle. No multi-hour stress test or forced Sketch crash was performed.

## Remove it

Choose **Plugins → Manage Plugins…**, select **Artboard Time-lapse**, then uninstall it. Saved recording folders remain yours to keep or remove.

## Source

`Artboard Time-lapse Source.zip` contains the source, tests, dependency lockfile, and build script. Unzip in its own folder, run `npm ci`, then `npm test` and `npm run build`. The build script writes the plugin into the `outputs` directory two levels above the source folder, matching the supplied workspace layout; adjust its output path if building elsewhere.

## Preview

`Garden preview.sketch` contains editable exploration stages. `Garden preview.png` shows the finished artwork. `Garden progress preview.mp4` uses six actual captured frames, slowed to one snapshot per second with a final two-second hold so the short example is easy to inspect. Normal plugin export remains ten snapshots per second.
