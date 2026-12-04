const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawn,execFileSync}=require('node:child_process');
const {root,png,target}=require('./helpers');const {createSession,appendFrame}=require('../src/session');
const {exportVideo}=require('../src/video');
const ffmpeg='/opt/homebrew/bin/ffmpeg';
function info(file){return JSON.parse(execFileSync('/opt/homebrew/bin/ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]));}
function pixel(file,at){return execFileSync(ffmpeg,['-v','error','-ss',String(at),'-i',file,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','pipe:1']);}
test('encodes ordered odd-sized transparent PNGs in a literal unusual path',async t=>{
 const dir=path.join(root(t),'é space % $() `tick`');fs.mkdirSync(dir);const s=createSession(dir,target);
 appendFrame(s,png([0,0,0,0]),1);appendFrame(s,png([255,0,0,255]),2);appendFrame(s,png([0,0,255,255]),3);
 const {path:video}=await exportVideo(s,{ffmpegPath:ffmpeg,spawn});
 const meta=info(video);assert.equal(meta.streams[0].width,4);assert.equal(meta.streams[0].height,4);
 assert.equal(meta.streams[0].codec_name,'h264');assert.equal(meta.streams[0].pix_fmt,'yuv420p');
 assert.ok(Math.abs(Number(meta.format.duration)-2.3)<0.11);
 assert.ok(pixel(video,0)[0]>240 && pixel(video,0)[1]>240);
 const middle=pixel(video,0.1);assert.ok(middle[0]>middle[2]+50);
 const end=pixel(video,2);assert.ok(end[2]>end[0]+50);
 assert.equal(fs.readdirSync(s.folder).filter(f=>f.endsWith('.png')).length,3);
});
test('single-frame session exports with hold and retry preserves existing video',async t=>{
 const s=createSession(root(t),target);appendFrame(s,png(),1);
 const a=await exportVideo(s,{ffmpegPath:ffmpeg,spawn});const bytes=fs.readFileSync(a.path);
 assert.ok(Math.abs(Number(info(a.path).format.duration)-2.1)<0.11);
 const b=await exportVideo(s,{ffmpegPath:ffmpeg,spawn});assert.notEqual(a.path,b.path);assert.deepEqual(fs.readFileSync(a.path),bytes);
});
test('missing encoder and failed process keep source frames retryable',async t=>{
 const s=createSession(root(t),target);appendFrame(s,png(),1);
 await assert.rejects(exportVideo(s,{ffmpegPath:'/missing/ffmpeg',spawn}),/FFmpeg|encoder/i);
 await assert.rejects(exportVideo(s,{ffmpegPath:'/usr/bin/false',spawn}),/encoding|FFmpeg/i);
 assert.equal(fs.readdirSync(s.folder).filter(f=>f.endsWith('.mp4')).length,0);
 assert.equal(fs.readdirSync(s.folder).filter(f=>f.endsWith('.png')).length,1);
 assert.ok(fs.readFileSync(path.join(s.folder,'encoding-error.log'),'utf8').length>0);
 const result=await exportVideo(s,{ffmpegPath:ffmpeg,spawn});assert.ok(fs.existsSync(result.path));
});

const {buildVideoArgs}=require('../src/video'),{recordingFolder}=require('../src/session');
function realJpeg(color){return execFileSync(ffmpeg,['-v','error','-f','lavfi','-i',`color=c=${color}:s=5x3`,'-frames:v','1','-q:v','2','-f','mjpeg','pipe:1']);}
test('encodes JPEG frames into a video named after the recording, next to its Frames folder',async t=>{
 const s=createSession(root(t),target,{title:'Garden — Header',stamp:'4 Dec 2026 14.32',frameFormat:'jpg'});
 appendFrame(s,realJpeg('red'),1);appendFrame(s,realJpeg('blue'),2);
 assert.ok(buildVideoArgs(s,'out.mp4').includes('frame-%06d.jpg'));
 const first=await exportVideo(s,{ffmpegPath:ffmpeg,spawn});
 assert.equal(first.path,path.join(recordingFolder(s),'Garden — Header.mp4'));
 const meta=info(first.path);assert.equal(meta.streams[0].width,6);assert.equal(meta.streams[0].height,4);
 const second=await exportVideo(s,{ffmpegPath:ffmpeg,spawn});
 assert.equal(path.basename(second.path),'Garden — Header 2.mp4','a second export never overwrites the first');
 assert.deepEqual(fs.readdirSync(s.folder).filter(f=>f.startsWith('.encoding')),[]);
});
