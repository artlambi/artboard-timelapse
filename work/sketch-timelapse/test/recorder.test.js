const test=require('node:test'); const assert=require('node:assert/strict');
const {root,png,target}=require('./helpers'); const {createSession,loadSession}=require('../src/session');
const {createRecorder}=require('../src/recorder');
const {claim,enqueue,drain,setStatus,liveFor,recordingFor,liveRecordings}=require('../src/control');
function fixture(t,options={}) {
 let now=0, color=[255,0,0,255], live={...target}; const session=createSession(root(t),target);
 const recorder=createRecorder({session,capture:options.capture||(()=>png(color)),resolveTarget:(doc,id)=>{assert.equal(doc,'doc');assert.equal(id,'frame');return live;},clock:()=>now,notify:()=>{}});
 return {session,recorder,time:n=>now=n,color:c=>color=c,target:v=>live=v};
}
test('samples immediately and at five seconds, with pause/resume/final capture',async t=>{
 const f=fixture(t); await f.recorder.start(); assert.equal(f.session.manifest.frames.length,1);
 f.color([0,255,0,255]);f.time(4999);await f.recorder.tick();assert.equal(f.session.manifest.frames.length,1);
 f.time(5000);await f.recorder.tick();assert.equal(f.session.manifest.frames.length,2);
 f.recorder.pause();f.color([0,0,255,255]);f.time(10000);await f.recorder.tick();assert.equal(f.session.manifest.frames.length,2);
 await f.recorder.resume();assert.equal(f.session.manifest.frames.length,3);
 f.color([255,255,0,255]);await f.recorder.finish();assert.equal(f.session.manifest.frames.length,4);
 assert.equal(f.recorder.status().state,'stopped');f.time(20000);await f.recorder.tick();assert.equal(f.session.manifest.frames.length,4);
});
function editFixture(t){
 let now=0,changedAt=0,calls=0,color=[255,0,0,255];const session=createSession(root(t),target);
 const recorder=createRecorder({session,capture:()=>{calls++;return png(color);},resolveTarget:()=>target,clock:()=>now,lastChangeAt:()=>changedAt});
 return {session,recorder,calls:()=>calls,at:n=>now=n,edit:(n,c)=>{now=n;changedAt=n;if(c)color=c;}};
}
test('an idle recording never exports the artboard again',async t=>{
 const f=editFixture(t);await f.recorder.start();assert.equal(f.calls(),1);
 for(let n=5000;n<=120000;n+=250){f.at(n);await f.recorder.tick();}
 assert.equal(f.calls(),1);assert.equal(f.session.manifest.frames.length,1);
});
test('edits are captured once the canvas has been quiet for two seconds',async t=>{
 const f=editFixture(t);await f.recorder.start();
 f.edit(6000,[0,255,0,255]);await f.recorder.tick();assert.equal(f.calls(),1,'no export mid-edit');
 f.at(7999);await f.recorder.tick();assert.equal(f.calls(),1);
 f.at(8000);await f.recorder.tick();assert.equal(f.calls(),2);assert.equal(f.session.manifest.frames.length,2);
 f.at(30000);await f.recorder.tick();assert.equal(f.calls(),2,'nothing new since the last capture');
});
test('continuous editing is still captured every twenty seconds',async t=>{
 const f=editFixture(t);await f.recorder.start();
 for(let n=6000;n<26000;n+=250){f.edit(n,[n%256,0,0,255]);await f.recorder.tick();}
 assert.equal(f.calls(),1);
 f.edit(26000,[1,2,3,255]);await f.recorder.tick();assert.equal(f.calls(),2);
});
test('quiet captures keep the five-second minimum spacing',async t=>{
 const f=editFixture(t);await f.recorder.start();
 f.edit(100,[0,255,0,255]);f.at(2500);await f.recorder.tick();assert.equal(f.calls(),1);
 f.at(5000);await f.recorder.tick();assert.equal(f.calls(),2);
});
test('an edit during an export is captured afterwards, not lost',async t=>{
 let now=0,changedAt=0,calls=0,release;const session=createSession(root(t),target);
 const recorder=createRecorder({session,resolveTarget:()=>target,clock:()=>now,lastChangeAt:()=>changedAt,
  capture:()=>{calls++;if(calls===2)return new Promise(r=>release=r);return png([calls,0,0,255]);}});
 await recorder.start();changedAt=now=6000;now=9000;const slow=recorder.tick();
 changedAt=9100;release(png([9,9,9,255]));await slow;
 now=14200;await recorder.tick();assert.equal(calls,3);
});
test('resize pauses; finish preserves the last valid frames',async t=>{
 const f=fixture(t);await f.recorder.start();f.target({...target,width:5});f.time(5000);await f.recorder.tick();
 assert.equal(f.recorder.status().state,'paused');assert.match(f.recorder.status().error,/size|dimension/i);
 const s=await f.recorder.finish();assert.equal(s.manifest.frames.length,1);
});
test('deleted target interrupts without losing frames',async t=>{
 const f=fixture(t);await f.recorder.start();f.target(null);f.time(5000);await f.recorder.tick();
 assert.equal(f.recorder.status().state,'error');assert.equal((await f.recorder.finish()).manifest.frames.length,1);
});
test('failed write stops recording and reports actual retained count',async t=>{
 const f=fixture(t);await f.recorder.start();f.color([0,0,255,255]);
 f.session.io={...f.session.io,writeFileSync(){throw Error('disk full');}};
 f.time(5000);await f.recorder.tick(); assert.equal(f.recorder.status().state,'error');
 assert.match(f.recorder.status().error,/disk full/);assert.equal(f.recorder.status().count,1);
 assert.equal(loadSession(f.session.folder).manifest.frames.length,1);
});
test('finish waits for pending capture and never overlaps exports',async t=>{
 let release, calls=0;const f=fixture(t,{capture:()=>{calls++;return calls===1?new Promise(r=>release=r):png([0,0,255,255]);}});
 const started=f.recorder.start();const finished=f.recorder.finish();
 await f.recorder.tick();assert.equal(calls,1);release(png());await started;await finished;
 assert.equal(calls,2);assert.equal(f.recorder.status().state,'stopped');assert.equal(f.session.manifest.frames.length,2);
});
test('runtime ownership allows one recording per document and ignores stale controls',()=>{
 const values={};const settings={sessionVariable:k=>values[k],setSessionVariable:(k,v)=>values[k]=v};
 claim(settings,'first','doc-a');assert.throws(()=>claim(settings,'second','doc-a'),/already recording/i);
 enqueue(settings,'first','pause');assert.equal(drain(settings,'stale').length,0);
 assert.deepEqual(drain(settings,'first').map(r=>r.action),['pause']);
 assert.equal(drain(settings,'first').length,0);
});
test('two documents record side by side, each with its own requests',()=>{
 const values={};const settings={sessionVariable:k=>values[k],setSessionVariable:(k,v)=>values[k]=v};
 claim(settings,'a','doc-a');claim(settings,'b','doc-b');
 assert.deepEqual(liveRecordings(settings).map(s=>s.token).sort(),['a','b']);
 assert.equal(liveFor(settings,'doc-a').token,'a');assert.equal(liveFor(settings,'doc-b').token,'b');assert.equal(liveFor(settings,'doc-c'),null);
 enqueue(settings,'a','toggle');enqueue(settings,'b','finish');
 assert.deepEqual(drain(settings,'b').map(r=>r.action),['finish']);assert.deepEqual(drain(settings,'a').map(r=>r.action),['toggle']);
 // An ended recording frees its document and is still found for Finish's fallback.
 setStatus(settings,'a',{token:'a',state:'suspended',documentId:'doc-a',folder:'/a'});
 assert.equal(liveFor(settings,'doc-a'),null);assert.equal(recordingFor(settings,'doc-a').folder,'/a');
 assert.throws(()=>enqueue(settings,'a','toggle'),/No active recording/);
 // Starting again in the same document replaces its ended recording; the other is untouched.
 claim(settings,'a2','doc-a');assert.deepEqual(Object.keys(values.recordingsV2).sort(),['a2','b']);
});

test('an ended recording ignores leftover requests, and a recording from an earlier build still holds its document',()=>{
 const values={};const settings={sessionVariable:k=>values[k],setSessionVariable:(k,v)=>values[k]=v};
 claim(settings,'a','doc-a');enqueue(settings,'a','toggle');
 setStatus(settings,'a',{token:'a',state:'suspended',documentId:'doc-a'});
 assert.deepEqual(drain(settings,'a'),[],'stale requests are not run');
 values.recorder={token:'old',state:'paused',documentId:'doc-b'};
 assert.equal(liveFor(settings,'doc-b').token,'old');
 assert.throws(()=>claim(settings,'new','doc-b'),/already recording/);
 enqueue(settings,'old','finish');assert.deepEqual(values.requests,[{token:'old',action:'finish'}],'the old build reads its own queue');
});
test('a due capture waits while the person is using Sketch, up to forty-five seconds',async t=>{
 let now=0,changedAt=0,calls=0,idle=true,color=[255,0,0,255];const session=createSession(root(t),target);
 const recorder=createRecorder({session,capture:()=>{calls++;return png(color);},resolveTarget:()=>target,clock:()=>now,lastChangeAt:()=>changedAt,isIdle:()=>idle});
 await recorder.start();assert.equal(calls,1);
 now=6000;changedAt=6000;color=[0,255,0,255];idle=false;await recorder.tick();
 now=9000;await recorder.tick();assert.equal(calls,1,'settled, but the pointer is moving');
 idle=true;now=9250;await recorder.tick();assert.equal(calls,2,'captured once the person is idle');
 now=20000;changedAt=20000;color=[0,0,255,255];idle=false;await recorder.tick();
 now=64999;await recorder.tick();assert.equal(calls,2);
 now=65000;await recorder.tick();assert.equal(calls,3,'never held back longer than forty-five seconds');
});
test('a nearly full disk pauses the recording instead of failing, and Resume checks again',async t=>{
 let free=500e6,asked=null;const session=createSession(root(t),target);
 const recorder=createRecorder({session,capture:()=>png([255,0,0,255]),resolveTarget:()=>target,clock:()=>0,freeSpace:folder=>{asked=folder;return free;}});
 await recorder.start();
 assert.equal(asked,session.folder);assert.equal(recorder.status().state,'paused');assert.equal(session.manifest.frames.length,0);
 assert.equal(recorder.status().error,'Your disk is almost full (500 MB left), so recording is paused. Free up some space, then Resume.');
 await recorder.resume();assert.equal(recorder.status().state,'paused');assert.equal(session.manifest.frames.length,0);
 free=5e9;await recorder.resume();assert.equal(recorder.status().state,'recording');assert.equal(recorder.status().error,null);assert.equal(session.manifest.frames.length,1);
});
test('free space that can’t be read never stops a recording',async t=>{
 const session=createSession(root(t),target);
 const recorder=createRecorder({session,capture:()=>png([255,0,0,255]),resolveTarget:()=>target,clock:()=>0,freeSpace:()=>{throw Error('no volume');}});
 await recorder.start();assert.equal(recorder.status().state,'recording');assert.equal(session.manifest.frames.length,1);
});
test('layers past the edges that can’t be cropped pause the recording with what to do, instead of failing it',async t=>{
 let overflow=true;const session=createSession(root(t),target);
 const message='Layers outside “paused” make its image bigger (312×166 instead of 256×160). Turn on Clip Content, or move them inside the artboard, then Resume.';
 const recorder=createRecorder({session,resolveTarget:()=>target,clock:()=>0,capture:()=>{if(overflow){const e=Error(message);e.overflow=true;throw e;}return png([255,0,0,255]);}});
 await recorder.start();assert.equal(recorder.status().state,'paused');assert.equal(recorder.status().error,message);assert.equal(session.manifest.frames.length,0);
 overflow=false;await recorder.resume();assert.equal(recorder.status().state,'recording');assert.equal(session.manifest.frames.length,1);
});
