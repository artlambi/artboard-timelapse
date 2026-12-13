// Artboard Time-lapse's video encoder: macOS's own AVFoundation, so the plugin needs no FFmpeg.
//
//   timelapse-encoder job.json
//
// job.json: {"output": "/path/out.mp4", "width": 1180, "height": 1536, "end": 4.2,
//            "frames": [{"file": "/path/frame-000001.jpg", "start": 0}, ...]}
// Each frame shows from its start (seconds) until the next one; the last one until `end`.
// Frames are drawn at their own size from the top-left, on white (frames can be transparent PNGs).
// When the hardware encoder can't take the full size (very large artboards), the whole video is
// made again smaller, keeping the proportions. Exits 0 with the video written, or non-zero with
// the reason on stderr.
import AVFoundation
import CoreGraphics
import Foundation
import ImageIO

struct Frame: Decodable { let file: String; let start: Double }
struct Job: Decodable { let output: String; let width: Int; let height: Int; let end: Double; let frames: [Frame] }
struct Failure: Error { let message: String }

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

func image(_ file: String) throws -> CGImage {
    guard let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: file) as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else { throw Failure(message: "Can't read \(file).") }
    return image
}

// Makes the whole video at width × height, with frames drawn at `scale` of their pixel size.
func encode(width: Int, height: Int, scale: Double) throws {
    try? FileManager.default.removeItem(at: url)
    let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
    writer.shouldOptimizeForNetworkUse = true
    let why = { (what: String) in Failure(message: "\(what): \(writer.error?.localizedDescription ?? "unknown error")") }
    // Generous bitrate: frames are detailed design work, and most of a time-lapse is still images.
    let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
        AVVideoCodecKey: AVVideoCodecType.h264,
        AVVideoWidthKey: width,
        AVVideoHeightKey: height,
        AVVideoCompressionPropertiesKey: [
            AVVideoAverageBitRateKey: max(4_000_000, width * height * 4),
            AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
            AVVideoMaxKeyFrameIntervalDurationKey: 2,
        ],
    ])
    input.expectsMediaDataInRealTime = false
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey as String: width,
        kCVPixelBufferHeightKey as String: height,
    ])
    guard writer.canAdd(input) else { throw Failure(message: "Can't add the video track.") }
    writer.add(input)
    guard writer.startWriting() else { throw why("Can't start the video") }
    writer.startSession(atSourceTime: .zero)

    func buffer(_ picture: CGImage) throws -> CVPixelBuffer {
        var made: CVPixelBuffer?
        guard let pool = adaptor.pixelBufferPool, CVPixelBufferPoolCreatePixelBuffer(nil, pool, &made) == kCVReturnSuccess, let pixels = made
        else { throw why("Can't make a video frame") }
        CVPixelBufferLockBaseAddress(pixels, [])
        defer { CVPixelBufferUnlockBaseAddress(pixels, []) }
        guard let context = CGContext(data: CVPixelBufferGetBaseAddress(pixels), width: width, height: height, bitsPerComponent: 8,
                                      bytesPerRow: CVPixelBufferGetBytesPerRow(pixels), space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                      bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
        else { throw Failure(message: "Can't draw a video frame.") }
        context.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
        context.fill(CGRect(x: 0, y: 0, width: width, height: height))
        context.interpolationQuality = .high
        // Top-left (Core Graphics counts y from the bottom).
        let w = Double(picture.width) * scale, h = Double(picture.height) * scale
        context.draw(picture, in: CGRect(x: 0, y: Double(height) - h, width: w, height: h))
        return pixels
    }
    func append(_ pixels: CVPixelBuffer, at seconds: Double) throws {
        // A writer that has failed never becomes ready again: stop rather than wait forever.
        while !input.isReadyForMoreMediaData {
            guard writer.status == .writing else { throw why("The video stopped") }
            usleep(2_000)
        }
        guard adaptor.append(pixels, withPresentationTime: CMTime(seconds: seconds, preferredTimescale: 6000)) else { throw why("Can't add a frame") }
    }

    do {
        var last: CVPixelBuffer?
        var lastStart = 0.0
        for frame in job.frames {
            let pixels = try autoreleasepool { try buffer(try image(frame.file)) }
            try append(pixels, at: frame.start)
            last = pixels; lastStart = frame.start
        }
        // Show the last frame until the end: repeat it just before the end so every player holds it.
        let tail = job.end - 0.05
        if let last, tail > lastStart + 0.01 { try append(last, at: tail) }
    } catch {
        writer.cancelWriting()
        throw error
    }
    input.markAsFinished()
    writer.endSession(atSourceTime: CMTime(seconds: job.end, preferredTimescale: 6000))
    let done = DispatchSemaphore(value: 0)
    writer.finishWriting { done.signal() }
    done.wait()
    guard writer.status == .completed else { throw why("The video couldn't be finished") }
}

// Full size first; if the encoder refuses (too large), three-quarters of the size each time, down
// to a quarter. Proportions are kept and both sides stay even.
var scale = 1.0
while true {
    let width = scale == 1 ? job.width : max(2, Int((Double(job.width) * scale / 2).rounded(.down)) * 2)
    let height = scale == 1 ? job.height : max(2, Int((Double(job.height) * scale / 2).rounded(.down)) * 2)
    do {
        try encode(width: width, height: height, scale: scale)
        if scale < 1 { print("scaled \(width)x\(height)") }
        exit(0)
    } catch let failure as Failure {
        if failure.message.hasPrefix("Can't read") || scale < 0.3 { try? FileManager.default.removeItem(at: url); fail(failure.message) }
        scale *= 0.75
    } catch {
        if scale < 0.3 { try? FileManager.default.removeItem(at: url); fail(error.localizedDescription) }
        scale *= 0.75
    }
}
