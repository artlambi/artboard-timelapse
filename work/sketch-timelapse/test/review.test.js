const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const {root,png,target}=require('./helpers');
const {createSession,appendFrame,saveEdit,loadSession}=require('../src/session');
const R=require('../src/review');
const frames=n=>Array.from({length:n},(_,i)=>({file:'frame-'+String(i+1).padStart(6,'0')+'.jpg',capturedAt:Date.UTC(2026,11,13,9,0,i*5)}));
test('an edit trims the start and end and leaves single snapshots out',()=>{
 const f=frames(10);let e=R.normalEdit(null,f);
 assert.deepEqual(e,{start:0,end:null,leftOut:[]});assert.equal(R.isEdited(e),false);
 e=R.startAt(e,2);e=R.endAt(e,7,10);e=R.toggle(e,f[4].file);
 assert.deepEqual(R.keptFrames({frames:f,edit:e}).map(x=>x.file),[2,3,5,6,7].map(i=>f[i].file));
 assert.deepEqual(R.runs(f,e).map(r=>[r.from,r.to,r.kind]),[[0,1,'trimmed'],[2,3,'kept'],[4,4,'out'],[5,7,'kept'],[8,9,'trimmed']]);
 assert.equal(R.kindOf(f,R.toggle(e,f[4].file),4),'kept','putting it back');
 assert.deepEqual(R.endAt(e,9,10).end,null,'ending on the last snapshot means no end trim');
 assert.deepEqual(R.startAt(e,8),{...e,start:8,end:null},'a start after the end clears the end');
 assert.deepEqual(R.endAt(e,1,10).start,0,'an end before the start clears the start');
});
test('a stored edit is cleaned up against the recording it belongs to',()=>{
 assert.deepEqual(R.normalEdit({start:50,end:3,leftOut:['a','a',3]},frames(10)),{start:9,end:null,leftOut:['a']});
 assert.deepEqual(R.normalEdit({start:-1,end:9},frames(10)),{start:0,end:null,leftOut:[]});
 assert.deepEqual(R.normalEdit('junk',frames(4)),{start:0,end:null,leftOut:[]});
});
test('cuts are stored by snapshot name, so they still mean the same snapshots when the list changes',()=>{
 const f=frames(10),e={start:4,end:7,leftOut:[f[5].file]};
 const saved=R.stored(e,f);assert.deepEqual(saved,{from:f[4].file,to:f[7].file,leftOut:[f[5].file]});
 assert.deepEqual(R.normalEdit(saved,f),e);
 // A partial clean-up left only snapshots 3, 7, 9 and 10 (indexes 2, 6, 8, 9).
 const left=[f[2],f[6],f[8],f[9]];
 assert.deepEqual(R.keptFrames({frames:left,edit:saved}).map(x=>x.file),[f[6].file],'the cut still spans snapshots 5 to 8');
 assert.deepEqual(R.stored(R.normalEdit(null,f),f),{from:null,to:null,leftOut:[]});
});
test('the summary says how long the videos will be',()=>{
 const f=frames(300);
 assert.equal(R.summary(f,R.normalEdit(null,f)).text,'300 snapshots · 32 s video and a 30-second version');
 assert.equal(R.summary(f,R.endAt(R.normalEdit(null,f),99,300)).text,'100 of 300 snapshots · 12 s video');
 assert.equal(R.summary(frames(1),R.normalEdit(null,frames(1))).text,'1 snapshot · 2.1 s video');
 const none=R.summary(frames(1),R.toggle(R.normalEdit(null,frames(1)),'frame-000001.jpg'));assert.equal(none.kept,0);assert.match(none.text,/Every snapshot is left out/);
 assert.match(R.position(f,R.toggle(R.normalEdit(null,f),f[41].file),41),/^Snapshot 42 of 300 · \d\d:\d\d · Left out$/);
});
test('edits are saved in session.json, and an undone edit leaves no trace',t=>{
 const s=createSession(root(t),target);for(let i=0;i<4;i++)appendFrame(s,png([i*60,0,0,255]),i);
 saveEdit(s,{from:'frame-000002.png',to:'frame-000003.png',leftOut:['frame-000003.png']});
 assert.deepEqual(loadSession(s.folder).manifest.edit,{from:'frame-000002.png',to:'frame-000003.png',leftOut:['frame-000003.png']});
 appendFrame(s,png([250,0,0,255]),9);
 assert.deepEqual(loadSession(s.folder).manifest.edit,{from:'frame-000002.png',to:null,end:null,leftOut:['frame-000003.png']},'new snapshots reopen the end');
 saveEdit(s,{from:null,to:null,leftOut:[]});assert.equal('edit' in loadSession(s.folder).manifest,false);
});
test('the videos are made from the kept snapshots only, and the frames stay on disk',async t=>{
 const {exportVideo}=require('../src/video');
 const s=createSession(root(t),target);for(let i=0;i<5;i++)appendFrame(s,png([i*50,0,0,255]),i);
 saveEdit(s,{from:'frame-000002.png',to:'frame-000004.png',leftOut:['frame-000003.png']});
 const {execFileSync}=require('node:child_process');
 const result=await exportVideo(s,{encoderPath:path.resolve(__dirname,'../native/build/timelapse-encoder'),spawn});
 const duration=Number(JSON.parse(execFileSync('/opt/homebrew/bin/ffprobe',['-v','error','-show_format','-of','json',result.path])).format.duration);
 assert.ok(Math.abs(duration-2.2)<0.11,'two kept snapshots plus the hold, got '+duration);
 assert.equal(fs.readdirSync(s.folder).filter(f=>f.endsWith('.png')).length,5);
 saveEdit(s,{from:null,to:null,leftOut:['frame-000001.png','frame-000002.png','frame-000003.png','frame-000004.png','frame-000005.png']});
 await assert.rejects(exportVideo(s,{encoderPath:path.resolve(__dirname,'../native/build/timelapse-encoder'),spawn}),/Every snapshot is left out/);
});
test('playing previews the video: kept snapshots only, from the one on screen, at the video frame rate',()=>{
 const f=frames(10);let e=R.normalEdit(null,f);e=R.startAt(e,2);e=R.endAt(e,7,10);e=R.toggle(e,f[4].file);
 const played=from=>{const list=[];let i=R.playFrom(f,e,from);while(i!==null){list.push(i);i=R.playNext(f,e,i);}return list;};
 assert.deepEqual(played(0),[2,3,5,6,7],'from a trimmed snapshot before the start: the first kept one');
 assert.deepEqual(played(3),[3,5,6,7],'from the snapshot on screen');
 assert.deepEqual(played(4),[5,6,7],'from a left-out snapshot: the next kept one');
 assert.deepEqual(played(7),[2,3,5,6,7],'from the last kept one: starts over');
 assert.deepEqual(played(9),[2,3,5,6,7],'from past the end: starts over');
 assert.equal(R.playNext(f,R.toggle(e,f[5].file),3),6,'a snapshot left out while playing is skipped');
 assert.equal(R.playFrom(f,{start:0,end:null,leftOut:f.map(x=>x.file)},0),null,'nothing to play when every snapshot is cut');
 assert.equal(R.PLAY_INTERVAL,1/require('../src/video-plan').FPS);
 assert.deepEqual(R.playAdvance(f,e,2,1),{at:3,ended:false});
 assert.deepEqual(R.playAdvance(f,e,2,3),{at:6,ended:false},'a slow tick skips ahead, past left-out snapshots');
 assert.deepEqual(R.playAdvance(f,e,6,5),{at:7,ended:true},'stops on the last kept snapshot');
});
