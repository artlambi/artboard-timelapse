const test=require('node:test'),assert=require('node:assert/strict');
const {root,png,target}=require('./helpers');
const {createSession,loadSession}=require('../src/session');
const {createRecorder}=require('../src/recorder');
function fixture(t){
 const session=createSession(root(t),target);let color=[255,0,0,255],open=true;
 const options={resolveTarget:()=>target,capture:()=>png(color),documentIsOpen:()=>open};
 return {session,recorder:createRecorder({session,...options}),options,color:v=>color=v,open:v=>open=v};
}
test('closing and reopening appends to the same recording without idle frames',async t=>{
 const f=fixture(t);await f.recorder.start();await f.recorder.suspend();
 let saved=loadSession(f.session.folder);assert.equal(saved.manifest.state,'suspended');assert.equal(saved.manifest.resumeState,'recording');
 f.color([0,255,0,255]);const next=createRecorder({session:saved,...f.options});await next.restore();
 assert.equal(next.status().state,'recording');assert.equal(saved.manifest.frames.length,2);assert.equal(saved.manifest.frames[0].file,'frame-000001.png');
 await next.finish();assert.equal(saved.manifest.state,'stopped');assert.ok(saved.manifest.finishedAt);
});
test('paused recordings reopen paused and Finish does not capture paused work',async t=>{
 const f=fixture(t);await f.recorder.start();f.recorder.pause();await f.recorder.suspend();f.color([0,255,0,255]);
 const saved=loadSession(f.session.folder),next=createRecorder({session:saved,...f.options});await next.restore();
 assert.equal(next.status().state,'paused');assert.equal(saved.manifest.frames.length,1);await next.finish();assert.equal(saved.manifest.frames.length,1);
});
test('disposal and closed-document detection preserve unfinished intent',async t=>{
 const f=fixture(t);await f.recorder.start();f.recorder.dispose();assert.equal(loadSession(f.session.folder).manifest.resumeState,'recording');
 const g=fixture(t);await g.recorder.start();g.recorder.pause();g.open(false);await g.recorder.tick();assert.equal(g.recorder.status().state,'suspended');assert.equal(g.session.manifest.resumeState,'paused');
});
test('a finished recording cannot be restored or appended by Start',async t=>{
 const f=fixture(t);await f.recorder.start();await f.recorder.finish();
 const next=createRecorder({session:loadSession(f.session.folder),...f.options});await assert.rejects(()=>next.restore(),/finished/i);
 await next.start();assert.equal(next.status().state,'stopped');assert.equal(next.status().count,1);
});
test('a persisted recording from abrupt runtime loss restores without overwriting history',async t=>{
 const f=fixture(t);await f.recorder.start();const saved=loadSession(f.session.folder);
 const next=createRecorder({session:saved,...f.options});await next.restore();assert.equal(saved.manifest.frames.length,1);
});
test('Finish rejects a failed state commit so export cannot report a finished session',async t=>{
 const f=fixture(t);await f.recorder.start();f.session.io={...f.session.io,writeFileSync(){throw Error('disk full');}};
 await assert.rejects(()=>f.recorder.finish(),/disk full/);assert.equal(f.recorder.status().state,'error');assert.equal(loadSession(f.session.folder).manifest.state,'recording');
});
test('recording identity can survive the first save changing the native document ID',async t=>{
 const f=fixture(t);await f.recorder.start();
 const {bindDocument}=require('../src/session');bindDocument(f.session,'saved-document','stable-recording-key');
 const stored=loadSession(f.session.folder);assert.equal(stored.manifest.documentId,'saved-document');assert.equal(stored.manifest.documentKey,'stable-recording-key');assert.equal(stored.manifest.frames.length,1);
});
