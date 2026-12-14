// Recording one artboard on two Macs into the same synced folder (see session.js).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {jpeg,root,target}=require('./helpers');
const {createSession,appendFrame,loadSession,setSessionState,setMac,refreshFrames}=require('../src/session');
const read=(folder,name)=>JSON.parse(fs.readFileSync(path.join(folder,name),'utf8'));
test.afterEach(()=>setMac(null));

test('each Mac writes its own frames and frame list, and adding frames never rewrites session.json',t=>{
 setMac('mini');const a=createSession(root(t),target,{frameFormat:'jpg'});
 appendFrame(a,jpeg(1),1000);
 const shared=fs.readFileSync(path.join(a.folder,'session.json'),'utf8');
 appendFrame(a,jpeg(2),2000);
 setMac('book');const b=loadSession(a.folder);
 appendFrame(b,jpeg(3),3000);appendFrame(b,jpeg(4),4000);
 assert.equal(fs.readFileSync(path.join(a.folder,'session.json'),'utf8'),shared,'frames only go into each Mac’s own list');
 assert.deepEqual(read(a.folder,'frames-mini.json').frames.map(f=>f.file),['frame-mini-000001.jpg','frame-mini-000002.jpg']);
 assert.deepEqual(read(a.folder,'frames-book.json').frames.map(f=>f.file),['frame-book-000001.jpg','frame-book-000002.jpg']);
 assert.deepEqual(read(a.folder,'session.json').frames,[]);
});
test('every Mac’s frames load together, in the order they were taken',t=>{
 setMac('mini');const a=createSession(root(t),target,{frameFormat:'jpg'});
 appendFrame(a,jpeg(1),1000);
 setMac('book');const b=loadSession(a.folder);appendFrame(b,jpeg(2),2000);
 setMac('mini');appendFrame(a,jpeg(3),3000);
 const all=loadSession(a.folder).manifest.frames;
 assert.deepEqual(all.map(f=>f.file),['frame-mini-000001.jpg','frame-book-000001.jpg','frame-mini-000002.jpg']);
 assert.deepEqual(all.map(f=>f.capturedAt),[1000,2000,3000]);
});
test('Finish picks up frames the other Mac added since this one loaded the recording',t=>{
 setMac('mini');const a=createSession(root(t),target,{frameFormat:'jpg'});appendFrame(a,jpeg(1),1000);
 setMac('book');const b=loadSession(a.folder);appendFrame(b,jpeg(2),2000);
 setMac('mini');assert.equal(a.manifest.frames.length,1);
 refreshFrames(a);assert.deepEqual(a.manifest.frames.map(f=>f.capturedAt),[1000,2000]);
});
test('frames from before 0.7, in session.json, stay first and keep their names',t=>{
 setMac(null);const old=createSession(root(t),target,{frameFormat:'jpg'});appendFrame(old,jpeg(1),1000);
 setMac('mini');const s=loadSession(old.folder);appendFrame(s,jpeg(2),2000);
 const all=loadSession(old.folder).manifest.frames;
 assert.deepEqual(all.map(f=>f.file),['frame-000001.jpg','frame-mini-000001.jpg']);
 assert.deepEqual(read(old.folder,'session.json').frames.map(f=>f.file),['frame-000001.jpg']);
});
test('another Mac’s frames that haven’t synced yet are left out; this Mac’s own missing frame is an error',t=>{
 setMac('mini');const a=createSession(root(t),target,{frameFormat:'jpg'});appendFrame(a,jpeg(1),1000);
 setMac('book');const b=loadSession(a.folder);appendFrame(b,jpeg(2),2000);
 fs.unlinkSync(path.join(a.folder,'frame-book-000001.jpg'));
 fs.writeFileSync(path.join(a.folder,'frames-gone.json'),'{"version":1,"mac":"gone","frames":[{"file":"../escape.jpg","capturedAt":1}]}');
 setMac('mini');assert.deepEqual(loadSession(a.folder).manifest.frames.map(f=>f.file),['frame-mini-000001.jpg']);
 setMac('book');assert.throws(()=>loadSession(a.folder),/Missing frame: frame-book-000001\.jpg/);
});
test('pausing on one Mac writes session.json but leaves the other Mac’s frames alone',t=>{
 setMac('mini');const a=createSession(root(t),target,{frameFormat:'jpg'});appendFrame(a,jpeg(1),1000);
 setMac('book');const b=loadSession(a.folder);appendFrame(b,jpeg(2),2000);
 setMac('mini');setSessionState(a,'paused');
 assert.equal(read(a.folder,'session.json').state,'paused');
 assert.deepEqual(read(a.folder,'frames-book.json').frames.map(f=>f.file),['frame-book-000001.jpg']);
 assert.equal(loadSession(a.folder).manifest.frames.length,2);
});
