const test=require('node:test'); const assert=require('node:assert/strict');
const {root,png,target}=require('./helpers'); const {createSession,loadSession}=require('../src/session');
const {createRecorder}=require('../src/recorder');
const {claim,enqueue,drain}=require('../src/control');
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
test('runtime ownership prevents duplicate Start and ignores stale controls',()=>{
 const values={};const settings={sessionVariable:k=>values[k],setSessionVariable:(k,v)=>values[k]=v};
 claim(settings,'first');assert.throws(()=>claim(settings,'second'),/already/i);
 enqueue(settings,'pause');assert.equal(drain(settings,'stale').length,0);
 assert.deepEqual(drain(settings,'first').map(r=>r.action),['pause']);
 assert.equal(drain(settings,'first').length,0);
});
