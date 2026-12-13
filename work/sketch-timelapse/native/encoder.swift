// Artboard Time-lapse's video encoder: macOS's own AVFoundation, so the plugin needs no FFmpeg.
//
//   timelapse-encoder job.json
//
// job.json: {"output": "/path/out.mp4", "width": 1180, "height": 1536, "end": 4.2,
//            "frames": [{"file": "/path/frame-000001.jpg", "start": 0}, ...]}
// Each frame shows from its start (seconds) until the next one; the last one until `end`.
// Frames are drawn at their own size from the top-left, on white (frames can be transparent PNGs).
// Exits 0 with the video written, or non-zero with the reason on stderr.
import AVFoundation
import CoreGraphics
import Foundation
import ImageIO

struct Frame: Decodable { let file: String; let start: Double }
struct Job: Decodable { let output: String; let width: Int; let height: Int; let end: Double; let frames: [Frame] }

func fail(_ message: String) -> Never {
    FileHandle.standardError.write((message + "\n").data(using: .utf8)!)
    exit(1)
}

guard CommandLine.arguments.count == 2 else { fail("Usage: timelapse-encoder job.json") }
let job: Job
do { job = try JSONDecoder().decode(Job.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))) }
catch { fail("Can't read the job: \(error.localizedDescription)") }
guard !job.frames.isEmpty, job.width > 0, job.height > 0, job.width % 2 == 0, job.height % 2 == 0 else { fail("Invalid job.") }

let url = URL(fileURLWithPath: job.output)
try? FileManager.default.removeItem(at: url)
let writer: AVAssetWriter
do { writer = try AVAssetWriter(outputURL: url, fileType: .mp4) } catch { fail("Can't create the video: \(error.localizedDescription)") }
writer.shouldOptimizeForNetworkUse = true

// Generous bitrate: frames are detailed design work, and most of a time-lapse is still images.
let bitrate = max(4_000_000, job.width * job.height * 4)
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: job.width,
    AVVideoHeightKey: job.height,
    AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: bitrate,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
        AVVideoMaxKeyFrameIntervalDurationKey: 2,
    ],
])
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferWidthKey as String: job.width,
    kCVPixelBufferHeightKey as String: job.height,
])
guard writer.canAdd(input) else { fail("Can't add the video track.") }
writer.add(input)
guard writer.startWriting() else { fail("Can't start the video: \(writer.error?.localizedDescription ?? "unknown error")") }
writer.startSession(atSourceTime: .zero)

func image(_ file: String) -> CGImage {
    guard let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: file) as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else { fail("Can't read \(file).") }
    return image
}
func buffer(_ picture: CGImage) -> CVPixelBuffer {
    var made: CVPixelBuffer?
    guard let pool = adaptor.pixelBufferPool, CVPixelBufferPoolCreatePixelBuffer(nil, pool, &made) == kCVReturnSuccess, let pixels = made else { fail("Can't make a video frame.") }
    CVPixelBufferLockBaseAddress(pixels, [])
    defer { CVPixelBufferUnlockBaseAddress(pixels, []) }
    guard let context = CGContext(data: CVPixelBufferGetBaseAddress(pixels), width: job.width, height: job.height, bitsPerComponent: 8,
                                  bytesPerRow: CVPixelBufferGetBytesPerRow(pixels), space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                  bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
    else { fail("Can't draw a video frame.") }
    context.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
    context.fill(CGRect(x: 0, y: 0, width: job.width, height: job.height))
    context.interpolationQuality = .high
    // Top-left, at the frame's own pixel size (Core Graphics counts y from the bottom).
    context.draw(picture, in: CGRect(x: 0, y: job.height - picture.height, width: picture.width, height: picture.height))
    return pixels
}
func append(_ pixels: CVPixelBuffer, at seconds: Double) {
    while !input.isReadyForMoreMediaData { usleep(2_000) }
    guard adaptor.append(pixels, withPresentationTime: CMTime(seconds: seconds, preferredTimescale: 6000)) else {
        fail("Can't add a frame: \(writer.error?.localizedDescription ?? "unknown error")")
    }
}

var last: CVPixelBuffer?
var lastStart = 0.0
for frame in job.frames {
    let pixels = autoreleasepool { buffer(image(frame.file)) }
    append(pixels, at: frame.start)
    last = pixels; lastStart = frame.start
}
// Show the last frame until the end: repeat it just before the end so every player holds it.
let tail = max(lastStart + 0.001, job.end - 0.05)
if let last, tail > lastStart + 0.01 { append(last, at: tail) }
input.markAsFinished()
writer.endSession(atSourceTime: CMTime(seconds: job.end, preferredTimescale: 6000))
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
guard writer.status == .completed else { fail("The video couldn't be finished: \(writer.error?.localizedDescription ?? "unknown error")") }
