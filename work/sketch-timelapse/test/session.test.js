const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {png, root, target} = require('./helpers');
const {createSession, appendFrame, loadSession, setSessionState} = require('../src/session');

test('retains visual changes and suppresses duplicate PNG encodings', t => {
 const s=createSession(root(t),target);
 const image=png();
 assert.equal(appendFrame(s,image,1).count,1);
 assert.equal(appendFrame(s,Buffer.concat([image,Buffer.from('metadata')]),2).retained,false);
 assert.equal(appendFrame(s,png([0,255,0,255]),3).count,2);
 assert.deepEqual(loadSession(s.folder).manifest.frames.map(f=>f.capturedAt),[1,3]);
});
function withTextChunk(image){
 const data=Buffer.from('Comment\0exported again'),chunk=Buffer.alloc(12+data.length);
 chunk.writeUInt32BE(data.length,0);chunk.write('tEXt',4,'latin1');data.copy(chunk,8);
 return Buffer.concat([image.subarray(0,33),chunk,image.subarray(33)]);
}
test('ignores ancillary PNG metadata but keeps every pixel change', t => {
 const s=createSession(root(t),target);
 appendFrame(s,png(),1);
 assert.equal(appendFrame(s,withTextChunk(png()),2).retained,false);
 assert.equal(appendFrame(s,png([255,0,0,254]),3).retained,true);
 assert.equal(appendFrame(s,png(),4).retained,true);
});
test('deduplicates against the last saved frame after reopening', t => {
 const s=createSession(root(t),target);appendFrame(s,png(),1);
 const reopened=loadSession(s.folder);
 assert.equal(appendFrame(reopened,png(),2).retained,false);
 assert.equal(appendFrame(reopened,png([0,0,0,255]),3).count,2);
});
test('rejects truncated or non-PNG captures without saving them', t => {
 const s=createSession(root(t),target);
 assert.throws(()=>appendFrame(s,png().subarray(0,40),1),/valid PNG/);
 assert.throws(()=>appendFrame(s,Buffer.from('not an image at all, definitely not one'),1),/valid PNG/);
 assert.equal(loadSession(s.folder).manifest.frames.length,0);
});
test('same target creates separate sessions and roundtrips paused state', t=>{
 const dir=root(t), a=createSession(dir,target), b=createSession(dir,target);
 assert.notEqual(a.folder,b.folder);
 setSessionState(a,'paused'); assert.equal(loadSession(a.folder).manifest.state,'paused');
});
test('failed frame write does not advance history', t=>{
 const s=createSession(root(t),target);
 s.io={...fs,writeFileSync(p,...args){if(p.endsWith('.png')) throw Error('disk full');return fs.writeFileSync(p,...args);}};
 assert.throws(()=>appendFrame(s,png(),1),/disk full/);
 assert.equal(s.manifest.frames.length,0); assert.equal(loadSession(s.folder).manifest.frames.length,0);
});
test('failed manifest commit preserves orphan and cannot overwrite it', t=>{
 const s=createSession(root(t),target);
 s.io={...fs,renameSync(){throw Error('commit failed');}};
 assert.throws(()=>appendFrame(s,png(),1),/commit failed/);
 assert.equal(loadSession(s.folder).manifest.frames.length,0);
 const orphan=fs.readdirSync(s.folder).find(f=>f.endsWith('.png'));
 const original=fs.readFileSync(path.join(s.folder,orphan));
 s.io=fs;
 assert.equal(appendFrame(s,png([0,0,255,255]),2).count,1);
 assert.deepEqual(fs.readFileSync(path.join(s.folder,orphan)),original);
 assert.notEqual(s.manifest.frames[0].file,orphan);
});
test('rejects missing frames and traversal in imported manifests',t=>{
 const s=createSession(root(t),target); appendFrame(s,png(),1);
 const file=path.join(s.folder,'session.json');
 const manifest=JSON.parse(fs.readFileSync(file));
 manifest.frames[0].file='../outside.png'; fs.writeFileSync(file,JSON.stringify(manifest));
 assert.throws(()=>loadSession(s.folder),/frame|path/i);
 manifest.frames[0].file='frame-999999.png'; fs.writeFileSync(file,JSON.stringify(manifest));
 assert.throws(()=>loadSession(s.folder),/missing/i);
});
test('rejects changed image dimensions without corrupting history',t=>{
 const s=createSession(root(t),target); appendFrame(s,png(),1);
 assert.throws(()=>appendFrame(s,png([1,2,3,255],4,3),2),/dimensions/i);
 assert.equal(loadSession(s.folder).manifest.frames.length,1);
});

const {jpeg} = require('./helpers');
const {jpegInfo, recordingFolder} = require('../src/session');
test('new recordings get their own folder with a Frames subfolder and JPEG frames', t => {
 const base=root(t);
 const s=createSession(base,target,{title:'Garden / plan — Header',stamp:'4 Dec 2026 14.32',frameFormat:'jpg'});
 assert.equal(path.basename(s.folder),'Frames');
 assert.equal(path.basename(recordingFolder(s)),'Garden - plan — Header — 4 Dec 2026 14.32');
 const again=createSession(base,target,{title:'Garden / plan — Header',stamp:'4 Dec 2026 14.32',frameFormat:'jpg'});
 assert.equal(path.basename(recordingFolder(again)),'Garden - plan — Header — 4 Dec 2026 14.32 2');
 assert.equal(appendFrame(s,jpeg(1),1).count,1);
 assert.equal(appendFrame(s,jpeg(1),2).retained,false,'identical JPEG bytes are a duplicate');
 assert.equal(appendFrame(s,jpeg(2),3).count,2);
 const saved=loadSession(s.folder).manifest;
 assert.equal(saved.frameFormat,'jpg');assert.deepEqual(saved.frames.map(f=>f.file),['frame-000001.jpg','frame-000002.jpg']);
 assert.equal(saved.pixelWidth,3);assert.equal(saved.pixelHeight,3);
});
test('older sessions without a frame format stay PNG and reject JPEG captures', t => {
 const s=createSession(root(t),target);
 assert.equal(s.manifest.frameFormat,'png');assert.equal(recordingFolder(s),s.folder);
 assert.throws(()=>appendFrame(s,jpeg(1),1));
 delete s.manifest.frameFormat;appendFrame(s,png(),1);
 assert.equal(loadSession(s.folder).manifest.frames[0].file,'frame-000001.png');
});
test('jpegInfo reads the size from the start-of-frame marker and rejects truncated files', () => {
 assert.deepEqual([jpegInfo(jpeg(0,1920,1440)).width,jpegInfo(jpeg(0,1920,1440)).height],[1920,1440]);
 assert.throws(()=>jpegInfo(jpeg().subarray(0,10)));assert.throws(()=>jpegInfo(png()));
});
// A stand-in for a frame Sketch wrote to disk (sketch-adapter's native frame).
function nativeFrame(dir,bytes){
 fs.mkdirSync(dir,{recursive:true});const file=path.join(dir,'board.png');fs.writeFileSync(file,bytes);let discarded=false;
 return {native:true,header:()=>bytes.subarray(0,64),tail:()=>bytes.subarray(Math.max(0,bytes.length-16)),bytes:()=>fs.readFileSync(file),sameAs:other=>Buffer.compare(fs.readFileSync(other),fs.readFileSync(file))===0,
  moveTo:destination=>{if(fs.existsSync(destination))throw Error('exists');fs.renameSync(file,destination);},discard:()=>{discarded=true;fs.rmSync(dir,{recursive:true,force:true});},discarded:()=>discarded};
}
test('frames Sketch wrote to disk are moved into place, duplicates dropped, and the scratch folder cleared',t=>{
 const s=createSession(root(t),target),scratch=path.join(s.folder,'.capture');
 const first=nativeFrame(scratch,png());assert.equal(appendFrame(s,first,1).count,1);assert.equal(first.discarded(),true);
 assert.equal(s.manifest.pixelWidth,3);assert.ok(fs.existsSync(path.join(s.folder,'frame-000001.png')));
 const same=nativeFrame(scratch,png());assert.equal(appendFrame(s,same,2).retained,false);assert.equal(fs.existsSync(scratch),false);
 const changed=nativeFrame(scratch,png([0,0,255,255]));assert.equal(appendFrame(s,changed,3).count,2);
 assert.equal(loadSession(s.folder).manifest.frames.length,2);
 const wrong=nativeFrame(scratch,png([0,0,0,255],4,4));assert.throws(()=>appendFrame(s,wrong,4),/dimensions changed/);assert.equal(wrong.discarded(),true);
});
test('frames from disk: PNG metadata differences are still duplicates, cut-off files are refused',t=>{
 const s=createSession(root(t),target),scratch=path.join(s.folder,'.capture');
 appendFrame(s,nativeFrame(scratch,png()),1);
 // Same pixels, an extra ancillary chunk before IEND: different bytes, same image.
 const image=png(),iend=image.length-12,text=Buffer.from([0,0,0,1,0x74,0x45,0x58,0x74,0x41,0,0,0,0]);
 assert.equal(appendFrame(s,nativeFrame(scratch,Buffer.concat([image.subarray(0,iend),text,image.subarray(iend)])),2).retained,false);
 const cut=nativeFrame(scratch,png([0,255,0,255]).subarray(0,40));assert.throws(()=>appendFrame(s,cut,3),/not a valid PNG/);assert.equal(cut.discarded(),true);
 assert.equal(s.manifest.frames.length,1);
});
test('frames from disk: a JPEG whose size comes after 64 KB of metadata is read in full',t=>{
 const s=createSession(root(t),target,{frameFormat:'jpg'}),scratch=path.join(s.folder,'.capture');
 const {jpeg}=require('./helpers'),base=jpeg(7);
 const app=Buffer.alloc(4+65530);app[0]=0xFF;app[1]=0xE1;app[2]=0xFF;app[3]=0xFC;
 const big=Buffer.concat([base.subarray(0,2),app,app,base.subarray(2)]);
 const frame=nativeFrame(scratch,big);frame.header=()=>big.subarray(0,65536);
 assert.equal(appendFrame(s,frame,1).count,1);assert.equal(s.manifest.pixelWidth,3);
 const cut=nativeFrame(scratch,big.subarray(0,big.length-2));assert.throws(()=>appendFrame(s,cut,2),/not a valid JPEG/);
});

test('Trash Recording takes the whole recording folder only when it holds just the recording',()=>{
 const {trashTarget}=require('../src/session');
 const at=(folder,layout='recording')=>({folder,manifest:{layout}});
 // The usual layout: Frames inside the recording folder, with its videos.
 assert.equal(trashTarget(at('/r/Rec/Frames'),['Frames','Rec.mp4','Rec — 30 s.mp4','.DS_Store']),'/r/Rec');
 // Sketch's readdirSync lists every file inside, recursively: only the top level counts.
 assert.equal(trashTarget(at('/r/Rec/Frames'),['Frames','Frames/frame-000001.jpg','Frames/session.json','Rec.mp4']),'/r/Rec');
 assert.equal(trashTarget(at('/p/ClientX/Frames'),['Frames','Frames/session.json','docs','docs/brief.pdf']),'/p/ClientX/Frames');
 // Frames moved into someone's project folder: only Frames goes.
 assert.equal(trashTarget(at('/p/ClientX/Frames'),['Frames','brief.pdf']),'/p/ClientX/Frames');
 // Relinked to a folder not named Frames: only that folder.
 assert.equal(trashTarget(at('/p/ClientX/frames-copy'),['frames-copy','brief.pdf']),'/p/ClientX/frames-copy');
 assert.equal(trashTarget(at('/p/ClientX/frames-copy'),['frames-copy']),'/p/ClientX/frames-copy');
 // Recordings from before 0.5.0 keep session.json in the recording folder itself.
 assert.equal(trashTarget(at('/r/old','legacy'),['x']),'/r/old');
});

test('Move Recording takes the whole recording folder, or only Frames when that folder holds other files',t=>{
 const {movePlan,createSession}=require('../src/session');
 const os=require('node:os'),base=fs.mkdtempSync(path.join(os.tmpdir(),'move-')),dest=fs.mkdtempSync(path.join(os.tmpdir(),'dest-'));
 t.after(()=>{fs.rmSync(base,{recursive:true,force:true});fs.rmSync(dest,{recursive:true,force:true});});
 const session=createSession(base,{documentId:'d',layerId:'l',name:'Header',width:3,height:3},{title:'Logo',stamp:'1 Dec'});
 const recording=path.dirname(session.folder),name=path.basename(recording);
 assert.deepEqual(movePlan(session,['Frames','Logo.mp4','.DS_Store'],dest),{from:recording,container:null,to:path.join(dest,name),frames:path.join(dest,name,'Frames')});
 fs.mkdirSync(path.join(dest,name));
 assert.equal(movePlan(session,['Frames'],dest).to,path.join(dest,name+' 2'),'never over another folder');
 assert.deepEqual(movePlan(session,['Frames','notes.txt'],dest),{from:session.folder,container:path.join(dest,name+' 2'),to:path.join(dest,name+' 2','Frames'),frames:path.join(dest,name+' 2','Frames')});
 assert.equal(movePlan(session,['Frames'],base),null,'already there');
 assert.throws(()=>movePlan(session,['Frames'],session.folder),/outside the recording/);
 const flat=createSession(base,{documentId:'d',layerId:'l',name:'Old',width:3,height:3});
 assert.equal(movePlan(flat,[],dest).frames,path.join(dest,path.basename(flat.folder)));
});
