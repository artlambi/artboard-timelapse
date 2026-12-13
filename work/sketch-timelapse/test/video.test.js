const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawn,execFileSync}=require('node:child_process');
const {root,png,target}=require('./helpers');const {createSession,appendFrame,recordingFolder}=require('../src/session');
const {exportVideo,fullPlan,shortPlan,needsShort}=require('../src/video');
// The plugin's own encoder (built by `npm test`'s pretest step). FFmpeg is only used here to inspect results.
const encoderPath=path.resolve(__dirname,'../native/build/timelapse-encoder');
const ffmpeg='/opt/homebrew/bin/ffmpeg';
function info(file){return JSON.parse(execFileSync('/opt/homebrew/bin/ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]));}
// The first frame shown at or after `at` seconds.
function pixel(file,at){return execFileSync(ffmpeg,['-v','error','-ss',String(at),'-i',file,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','pipe:1']);}
const options={encoderPath,spawn};
test('encodes ordered odd-sized transparent PNGs on white, in a literal unusual path',async t=>{
 const dir=path.join(root(t),'é space % $() `tick`');fs.mkdirSync(dir);const s=createSession(dir,target);
 appendFrame(s,png([0,0,0,0]),1);appendFrame(s,png([255,0,0,255]),2);appendFrame(s,png([0,0,255,255]),3);
 const {path:video,short}=await exportVideo(s,options);assert.equal(short,null,'no 30-second version of a 2.3 s video');
 const meta=info(video);assert.equal(meta.streams[0].width,4);assert.equal(meta.streams[0].height,4);
 assert.equal(meta.streams[0].codec_name,'h264');assert.equal(meta.streams[0].pix_fmt,'yuv420p');
 assert.ok(Math.abs(Number(meta.format.duration)-2.3)<0.11);
 assert.ok(pixel(video,0)[0]>240 && pixel(video,0)[1]>240,'transparent shows white');
 const middle=pixel(video,0.1);assert.ok(middle[0]>middle[2]+50);
 const end=pixel(video,2);assert.ok(end[2]>end[0]+50);
 assert.equal(fs.readdirSync(s.folder).filter(f=>f.endsWith('.png')).length,3);
});
test('single-frame session exports with hold and retry preserves existing video',async t=>{
 const s=createSession(root(t),target);appendFrame(s,png(),1);
 const a=await exportVideo(s,options);const bytes=fs.readFileSync(a.path);
 assert.ok(Math.abs(Number(info(a.path).format.duration)-2.1)<0.11);
 const b=await exportVideo(s,options);assert.notEqual(a.path,b.path);assert.deepEqual(fs.readFileSync(a.path),bytes);
});
test('missing encoder and failed process keep source frames retryable',async t=>{
 const s=createSession(root(t),target);appendFrame(s,png(),1);
 await assert.rejects(exportVideo(s,{encoderPath:'/missing/timelapse-encoder',spawn}),/encoder is missing/);
 await assert.rejects(exportVideo(s,{encoderPath:'/usr/bin/false',spawn}),/encoding failed/);
 assert.equal(fs.readdirSync(s.folder).filter(f=>f.endsWith('.mp4')).length,0);
 assert.equal(fs.readdirSync(s.folder).filter(f=>f.endsWith('.png')).length,1);
 assert.ok(fs.readFileSync(path.join(s.folder,'encoding-error.log'),'utf8').length>0);
 const result=await exportVideo(s,options);assert.ok(fs.existsSync(result.path));
});
function realJpeg(color){return execFileSync(ffmpeg,['-v','error','-f','lavfi','-i',`color=c=${color}:s=5x3`,'-frames:v','1','-q:v','2','-f','mjpeg','pipe:1']);}
test('encodes JPEG frames into a video named after the recording, next to its Frames folder',async t=>{
 const s=createSession(root(t),target,{title:'Garden — Header',stamp:'4 Dec 2026 14.32',frameFormat:'jpg'});
 appendFrame(s,realJpeg('red'),1);appendFrame(s,realJpeg('blue'),2);
 const first=await exportVideo(s,options);
 assert.equal(first.path,path.join(recordingFolder(s),'Garden — Header.mp4'));
 const meta=info(first.path);assert.equal(meta.streams[0].width,6);assert.equal(meta.streams[0].height,4);
 const second=await exportVideo(s,options);
 assert.equal(path.basename(second.path),'Garden — Header 2.mp4','a second export never overwrites the first');
 assert.deepEqual(fs.readdirSync(s.folder).filter(f=>f.startsWith('.encoding')),[]);
});
test('the 30-second version shows the whole session: every frame when they fit, evenly spaced ones when not',()=>{
 assert.deepEqual(fullPlan(3),{frames:[{index:0,start:0},{index:1,start:0.1},{index:2,start:0.2}],end:2.3});
 assert.equal(needsShort(280),false,'28 s plus the hold is exactly 30 s');assert.equal(needsShort(281),true);
 const fits=shortPlan(560);assert.equal(fits.frames.length,560);assert.equal(fits.end,30);
 assert.ok(Math.abs(fits.frames[1].start-0.05)<1e-9,'560 frames in 28 s: one every 0.05 s');
 const many=shortPlan(5000);assert.equal(many.frames.length,840,'30 per second for 28 s');
 assert.equal(many.frames[0].index,0);assert.equal(many.frames.at(-1).index,4999,'starts at the first snapshot and ends at the last');
 assert.ok(many.frames.every((f,i)=>i===0||f.index>many.frames[i-1].index),'in order, none repeated');
 assert.ok(Math.abs(many.frames.at(-1).start-839/30)<1e-9);
});
test('a long recording gets a full-length video and a 30-second version beside it',async t=>{
 const s=createSession(root(t),target,{title:'Garden — Header',stamp:'4 Dec 2026 14.32'});
 for(let i=0;i<300;i++)appendFrame(s,png([i%256,(i*7)%256,(i*13)%256,255]),i);
 const result=await exportVideo(s,options);
 assert.equal(path.basename(result.path),'Garden — Header.mp4');assert.equal(path.basename(result.short),'Garden — Header — 30 s.mp4');
 assert.ok(Math.abs(Number(info(result.path).format.duration)-32)<0.11,'300 frames at 10 per second, plus the hold');
 assert.ok(Math.abs(Number(info(result.short).format.duration)-30)<0.11);
});

test('a long title keeps the 30-second suffix, and a stuck or blocked encoder fails with a clear reason',async t=>{
 const {videoPath}=require('../src/video');
 const s=createSession(root(t),target,{title:'A very long document name that goes on and on — A very long artboard name too',stamp:'4 Dec 2026 14.32'});
 const full=path.basename(videoPath(s)),short=path.basename(videoPath(s,' — 30 s'));
 assert.ok(short.endsWith(' — 30 s.mp4'),short);assert.ok(short.length<=84,short);assert.notEqual(full,short);
 appendFrame(s,png(),1);
 const dir=root(t),stuck=path.join(dir,'stuck'),blocked=path.join(dir,'blocked');
 fs.writeFileSync(stuck,'#!/bin/sh\nsleep 30\n',{mode:0o755});fs.writeFileSync(blocked,'#!/bin/sh\nkill -9 $$\n',{mode:0o755});
 const {runEncoder}=require('../src/video');
 const job={output:path.join(dir,'x.mp4'),frames:[]};
 await assert.rejects(runEncoder(stuck,spawn,job,path.join(dir,'j.json'),{timeoutMs:300}),/took too long/);
 await assert.rejects(runEncoder(blocked,spawn,job,path.join(dir,'j2.json')),/macOS stopped the plugin’s video encoder/);
});
test('a video that won’t fit is refused before anything is written',async t=>{
 const s=createSession(root(t),target);appendFrame(s,png([255,0,0,255]),1);appendFrame(s,png([0,0,255,255]),2);
 let asked=null;
 await assert.rejects(exportVideo(s,{...options,freeSpace:folder=>{asked=folder;return 150e6;}}),{message:'Not enough disk space to make the video: it needs about 200 MB and 150 MB is free. Free up some space, then use Export Time-lapse Video.'});
 assert.equal(asked,s.folder);
 assert.deepEqual(fs.readdirSync(s.folder).filter(f=>f.startsWith('.encoding-')||f.endsWith('.mp4')),[]);
 const made=await exportVideo(s,{...options,freeSpace:()=>5e9});assert.ok(fs.existsSync(made.path));
 const unknown=await exportVideo(s,{...options,freeSpace:()=>{throw Error('no volume');}});assert.ok(fs.existsSync(unknown.path));
});
