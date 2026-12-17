# Artboard Time-lapse

A Sketch plugin that records your artboard as you draw and turns it into a time-lapse video.

![The review window, playing a recording](docs/screenshots/review-play/review-playing.png)

- **Records as you work.** On your first edit it asks whether to record. After that it takes a snapshot whenever you pause and the artwork has changed. Idle time adds nothing.
- **Follows your copies.** Duplicate an artboard and keep drawing on the copy: the recording moves with you.
- **Picks up tomorrow.** Close the document and reopen it later. The recording continues in the same folder.
- **Review before the video.** Trim the start and end, or leave out single snapshots, in a QuickTime-style review window. Space plays it back.
- **Local MP4s.** macOS's own encoder makes an H.264 video at 10 snapshots per second, plus a 30-second version for longer sessions. Nothing is uploaded.

## Install

1. Download `Artboard.Time-lapse.sketchplugin.zip` from the [latest release](https://github.com/artlambi/artboard-timelapse/releases/latest).
2. Unzip it and double-click `Artboard Time-lapse.sketchplugin`.

Needs Sketch 2026.3 or later on macOS. Sketch offers updates when a new version comes out.

The plugin includes a small video encoder (`Contents/Resources/timelapse-encoder`) that isn't notarized by Apple. So that macOS will run it, the plugin removes the "downloaded from the internet" flag from that one file, and from nothing else.

## Use it

Start drawing in an artboard and choose **Record**. A recording light and a frame count appear in the document's toolbar. Click **Stop** (or **Plugins → Artboard Time-lapse → Finish Recording**) to review the snapshots and make the video. Each recording gets its own folder with the video and its frames.

The full guide covers settings, where recordings are saved, resuming, and recovery: [docs/usage.md](docs/usage.md).

## Build from source

```sh
cd work/sketch-timelapse
npm ci
npm test
npm run build
```

`npm run build` writes the plugin to `outputs/Artboard Time-lapse.sketchplugin`. It needs Xcode's command-line tools to compile the encoder from `native/encoder.swift`.

## License

[MIT](LICENSE)
