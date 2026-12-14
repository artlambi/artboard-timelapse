const fs = require('fs');
const path = require('path');

function id() { return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10); }
// Recording on more than one Mac: each Mac has a short tag, names its frames frame-<tag>-000001.jpg
// and keeps its own frame list in frames-<tag>.json. session.json holds what every Mac shares (and
// the frames listed before 0.7, untagged), and is written only when that shared part changes, so
// two Macs adding frames to the same synced folder never write the same file.
let MAC=null;
function setMac(tag){MAC=tag&&/^[a-z0-9]{2,12}$/.test(tag)?tag:null;}
const OWN=/^frames-([a-z0-9]{2,12})\.json$/;
function ownFile(mac){return 'frames-'+mac+'.json';}
function writeAtomic(session,name,text){
 const temporary=path.join(session.folder,'session-'+id()+'.tmp');
 session.io.writeFileSync(temporary,text,'utf8');
 try { session.io.renameSync(temporary,path.join(session.folder,name)); }
 catch(error) { try{session.io.unlinkSync(temporary);}catch(_){} throw error; }
}
const untag=({mac:_mac,...frame})=>frame;
function persist(session, manifest) {
 const {frames,...shared}=manifest;
 const common=JSON.stringify({...shared,frames:frames.filter(frame=>!frame.mac)});
 if(common!==session.written){writeAtomic(session,'session.json',common);session.written=common;}
 if(session.mac){
  const own=JSON.stringify({version:1,mac:session.mac,frames:frames.filter(frame=>frame.mac===session.mac).map(untag)});
  if(own!==session.ownWritten){writeAtomic(session,ownFile(session.mac),own);session.ownWritten=own;}
 }
 session.manifest=manifest;
}
// Every Mac's frames in the order they were taken. Frames listed before 0.7 come first on ties.
// Picks up frames other Macs added since this recording was loaded (for Finish and the review).
function refreshFrames(session){
 try{const fresh=loadSession(session.folder);session.manifest={...session.manifest,frames:fresh.manifest.frames};}catch(_){}
 return session;
}
function byTime(frames){return frames.map((frame,i)=>({frame,i})).sort((a,b)=>(a.frame.capturedAt||0)-(b.frame.capturedAt||0)||a.i-b.i).map(x=>x.frame);}
// The next file name: this Mac's own numbering when it has a tag, the shared one otherwise.
function nextFile(session,format){
 const m=session.manifest,mac=session.mac;
 let n=(mac?m.frames.filter(frame=>frame.mac===mac).length:m.frames.length)+1,file;
 do { file='frame-'+(mac?mac+'-':'')+String(n++).padStart(6,'0')+'.'+format; } while(session.io.existsSync(path.join(session.folder,file)));
 return file;
}
function newFrame(session,file,timestamp){const m=session.manifest;return {file,capturedAt:timestamp,layerId:m.layerId,...(session.mac?{mac:session.mac}:{})};}
const FORMATS={png:'png',jpg:'jpg'};
function frameFormat(manifest){return manifest&&manifest.frameFormat==='jpg'?'jpg':'png';}
// Finder-friendly names: no slashes or colons, no leading dot, at most 80 characters.
function safeName(text){return String(text||'').replace(/[\/:]+/g,'-').replace(/[\u0000-\u001f]/g,'').replace(/^[.\s]+/,'').trim().slice(0,80)||'Untitled';}
function uniquePath(folder,base,extension=''){
 let candidate=path.join(folder,base+extension),n=2;
 while(fs.existsSync(candidate))candidate=path.join(folder,base+' '+(n++)+extension);
 return candidate;
}
// Where a recording's files live. New recordings use one folder per recording, with the video at
// the top and the frames (and session.json) in a Frames subfolder. Older recordings kept
// everything in one flat folder.
function recordingFolder(session){return session.manifest&&session.manifest.layout==='recording'?path.dirname(session.folder):session.folder;}
// What Trash Recording moves to the Trash. The whole recording folder only when the frames are still
// in its Frames folder and it holds nothing else but the videos: a Frames folder moved (and relinked)
// into some other folder must not take that folder with it. `entries` lists the recording folder
// (Sketch's readdirSync lists every file inside it too, as "Frames/frame-000001.jpg": only the top level counts).
function trashTarget(session,entries){
 const frames=session.folder,parent=recordingFolder(session);
 if(parent===frames||path.basename(frames)!=='Frames')return frames;
 const others=entries.map(String).filter(name=>!name.includes('/')&&name!=='Frames'&&!name.startsWith('.')&&!/\.mp4$/i.test(name));
 return others.length?frames:parent;
}
// What Move Recording moves, and where to. The same part Trash Recording would take: the whole
// recording folder, or only Frames when its folder also holds other files (then Frames gets a new
// folder of the recording's name to live in). Returns null when it is already in `destination`.
function movePlan(session,entries,destination){
 const from=trashTarget(session,entries),dest=path.resolve(String(destination));
 if(dest===from||dest.startsWith(from+'/'))throw Error('Choose a folder outside the recording’s own folder.');
 if(path.dirname(from)===dest)return null;
 if(from===session.folder&&session.manifest&&session.manifest.layout==='recording'){
  const container=uniquePath(dest,path.basename(recordingFolder(session)));
  return {from,container,to:path.join(container,'Frames'),frames:path.join(container,'Frames')};
 }
 const to=uniquePath(dest,path.basename(from));
 return {from,container:null,to,frames:from===session.folder?to:path.join(to,path.relative(from,session.folder))};
}
function createSession(root, target, options={}) {
 if(!Number.isFinite(target.width)||!Number.isFinite(target.height)||target.width<=0||target.height<=0) throw Error('Invalid artboard dimensions.');
 const format=FORMATS[options.frameFormat]||'png';
 let folder,layout={};
 if(options.title){
  const recording=uniquePath(root,safeName(options.title+(options.stamp?' — '+options.stamp:'')));
  fs.mkdirSync(recording);folder=path.join(recording,'Frames');fs.mkdirSync(folder);
  layout={layout:'recording',title:safeName(options.title)};
 }else{
  const name=String(target.name||'Artboard').replace(/[^a-zA-Z0-9_-]/g,'-').slice(0,60);
  folder=path.join(root,name+'-'+id());fs.mkdirSync(folder);
 }
 const session={folder,io:fs,mac:MAC,manifest:{version:1,documentId:target.documentId,layerId:target.layerId,name:target.name,width:target.width,height:target.height,intervalMs:5000,fps:10,holdSeconds:2,state:'paused',frames:[],createdAt:Date.now(),frameFormat:format,...layout}};
 persist(session,session.manifest); return session;
}

// Decoding a large PNG in JavaScript took hundreds of milliseconds on Sketch's
// main thread. Sketch's exporter is deterministic, so two captures show the same
// pixels exactly when their image-defining chunks match. Ancillary metadata and
// trailing bytes are ignored.
const SIGNATURE=[137,80,78,71,13,10,26,10];
const PIXEL_CHUNKS=['IHDR','PLTE','tRNS','IDAT'];
function invalid(){return Error('Captured image is not a valid PNG.');}
function pngInfo(bytes) {
 if(!bytes||bytes.length<33) throw invalid();
 for(let i=0;i<SIGNATURE.length;i++) if(bytes[i]!==SIGNATURE[i]) throw invalid();
 const u32=at=>bytes[at]*16777216+(bytes[at+1]<<16)+(bytes[at+2]<<8)+bytes[at+3];
 const chunks=[];let offset=8,width=0,height=0,ended=false;
 while(offset+12<=bytes.length) {
  const length=u32(offset),start=offset+8,end=start+length;
  if(end+4>bytes.length) throw invalid();
  const type=String.fromCharCode(bytes[offset+4],bytes[offset+5],bytes[offset+6],bytes[offset+7]);
  if(type==='IHDR'){width=u32(start);height=u32(start+4);}
  if(PIXEL_CHUNKS.includes(type)) chunks.push({start:offset+4,end});
  offset=end+4;
  if(type==='IEND'){ended=true;break;}
 }
 if(!ended||!width||!height) throw invalid();
 return {width,height,bytes,chunks};
}
// JPEG frames: Sketch's JPEG export is also deterministic, so identical bytes mean identical
// pixels. Dimensions come from the start-of-frame marker.
function invalidJpeg(){return Error('Captured image is not a valid JPEG.');}
function jpegInfo(bytes) {
 if(!bytes||bytes.length<4||bytes[bytes.length-2]!==0xFF||bytes[bytes.length-1]!==0xD9) throw invalidJpeg();
 return {...jpegDimensions(bytes),bytes};
}
function jpegDimensions(bytes) {
 if(!bytes||bytes.length<4||bytes[0]!==0xFF||bytes[1]!==0xD8) throw invalidJpeg();
 let offset=2;
 while(offset+9<bytes.length){
  if(bytes[offset]!==0xFF) throw invalidJpeg();
  const marker=bytes[offset+1];
  if(marker===0xFF){offset++;continue;}
  if(marker===0x01||(marker>=0xD0&&marker<=0xD7)){offset+=2;continue;}
  const length=(bytes[offset+2]<<8)|bytes[offset+3];
  if(marker>=0xC0&&marker<=0xCF&&marker!==0xC4&&marker!==0xC8&&marker!==0xCC){
   const height=(bytes[offset+5]<<8)|bytes[offset+6],width=(bytes[offset+7]<<8)|bytes[offset+8];
   if(!width||!height) throw invalidJpeg();
   return {width,height};
  }
  if(length<2) throw invalidJpeg();
  offset+=2+length;
 }
 throw invalidJpeg();
}
function imageInfo(bytes,format){return format==='jpg'?jpegInfo(bytes):pngInfo(bytes);}
function completeImage(tail,format){
 if(!tail||tail.length<12) return false;
 const n=tail.length;
 if(format==='jpg') return tail[n-2]===0xFF&&tail[n-1]===0xD9;
 return String.fromCharCode(tail[n-8],tail[n-7],tail[n-6],tail[n-5])==='IEND';
}
// Pixel size from the start of a file: PNG's IHDR, or JPEG's start-of-frame marker.
function imageSize(bytes,format){
 if(format!=='jpg'){
  if(!bytes||bytes.length<24)throw invalid();
  for(let i=0;i<SIGNATURE.length;i++)if(bytes[i]!==SIGNATURE[i])throw invalid();
  if(String.fromCharCode(bytes[12],bytes[13],bytes[14],bytes[15])!=='IHDR')throw invalid();
  const u32=at=>bytes[at]*16777216+(bytes[at+1]<<16)+(bytes[at+2]<<8)+bytes[at+3];
  return {width:u32(16),height:u32(20)};
 }
 return jpegDimensions(bytes);
}
function sameImage(a,b){
 if(!a||!b||a.width!==b.width||a.height!==b.height) return false;
 if(a.chunks&&b.chunks) return samePixels(a,b);
 if(a.chunks||b.chunks||a.bytes.length!==b.bytes.length) return false;
 for(let i=0;i<a.bytes.length;i++) if(a.bytes[i]!==b.bytes[i]) return false;
 return true;
}
function samePixels(a,b) {
 if(!a||a.width!==b.width||a.height!==b.height||a.chunks.length!==b.chunks.length) return false;
 for(let c=0;c<a.chunks.length;c++) {
  const x=a.chunks[c],y=b.chunks[c],length=x.end-x.start;
  if(length!==y.end-y.start) return false;
  for(let i=0;i<length;i++) if(a.bytes[x.start+i]!==b.bytes[y.start+i]) return false;
 }
 return true;
}
// A frame Sketch already wrote to disk (see sketch-adapter): its bytes stay native. It is compared
// with the last frame natively and moved into place; only its first bytes are read, for the size.
function appendNativeFrame(session,frame,timestamp) {
 const m=session.manifest,format=frameFormat(m);
 try{
  // A complete file only: a JPEG ends with its end-of-image marker, a PNG with its IEND chunk.
  if(!completeImage(frame.tail(),format)) throw format==='jpg'?invalidJpeg():invalid();
  // The size is usually in the first 64 KB; a JPEG with large metadata first is read in full.
  let picture;try{picture=imageSize(frame.header(),format);}catch(_){picture=imageSize(frame.bytes(),format);}
  if(m.pixelWidth && (picture.width!==m.pixelWidth||picture.height!==m.pixelHeight)) throw Error('Image dimensions changed. Restore the original artboard size.');
  const last=m.frames.length?path.join(session.folder,m.frames[m.frames.length-1].file):null;
  if(last&&frame.sameAs(last)) return {retained:false,count:m.frames.length};
  // PNGs that differ only in metadata or trailing bytes show the same pixels: compare their image
  // chunks, as the Buffer path does (pngInfo also checks the whole file's structure).
  if(format==='png'){
   const current=pngInfo(frame.bytes());
   let previous=null;if(last){try{previous=pngInfo(session.io.readFileSync(last));}catch(_){previous=null;}}
   if(previous&&samePixels(previous,current)) return {retained:false,count:m.frames.length};
  }
  const file=nextFile(session,format);
  frame.moveTo(path.join(session.folder,file));
  const next={...m,...openEnd(m),pixelWidth:picture.width,pixelHeight:picture.height,frames:m.frames.concat(newFrame(session,file,timestamp))};
  persist(session,next);
  session.previous=null;
  return {retained:true,count:next.frames.length};
 }finally{frame.discard();}
}
function appendFrame(session,bytes,timestamp) {
 if(bytes&&bytes.native) return appendNativeFrame(session,bytes,timestamp);
 const m=session.manifest,format=frameFormat(m),picture=imageInfo(bytes,format);
 if(m.pixelWidth && (picture.width!==m.pixelWidth||picture.height!==m.pixelHeight)) throw Error('Image dimensions changed. Restore the original artboard size.');
 if(!session.previous && m.frames.length) {
  try { session.previous=imageInfo(session.io.readFileSync(path.join(session.folder,m.frames[m.frames.length-1].file)),format); }
  catch(_) { session.previous=null; }
 }
 if(sameImage(session.previous,picture)) return {retained:false,count:m.frames.length};
 const file=nextFile(session,format);
 session.io.writeFileSync(path.join(session.folder,file),bytes,{flag:'wx'});
 const next={...m,...openEnd(m),pixelWidth:picture.width,pixelHeight:picture.height,frames:m.frames.concat(newFrame(session,file,timestamp))};
 persist(session,next);
 session.previous=picture;
 return {retained:true,count:next.frames.length};
}
function setSessionState(session,state,error,extra={}) {
 persist(session,{...session.manifest,state,error:error||null,updatedAt:Date.now(),...extra});
}
function retargetSession(session,target,timestamp){
 const m=session.manifest;
 if(target.documentId!==m.documentId||target.width!==m.width||target.height!==m.height)throw Error('Incompatible artboard.');
 const history=m.targetHistory||[{layerId:m.layerId,name:m.name,startedAt:m.createdAt}];
 persist(session,{...m,layerId:target.layerId,name:target.name,targetHistory:history.concat({layerId:target.layerId,name:target.name,startedAt:timestamp})});
}
// The review window's cuts (see review.js). An unedited recording has no `edit` at all.
function saveEdit(session,edit){
 const {edit:_old,...rest}=session.manifest;
 const keep=edit&&(edit.from||edit.to||(edit.leftOut&&edit.leftOut.length));
 persist(session,keep?{...rest,edit:{from:edit.from||null,to:edit.to||null,leftOut:(edit.leftOut||[]).slice()}}:rest);
}
// New snapshots after an export: an end cut made then would hide them, so the end is reopened.
function openEnd(m){return m.edit&&(m.edit.to||Number.isInteger(m.edit.end))?{edit:{...m.edit,to:null,end:null}}:{};
}
function bindDocument(session,documentId,documentKey){persist(session,{...session.manifest,documentId,documentKey});}
// Reads session.json and every Mac's frame list. Frames another Mac listed but that haven't synced
// here yet are left out for now; a missing frame of this Mac's own, or a shared one, is an error.
function loadSession(folder) {
 const text=fs.readFileSync(path.join(folder,'session.json'),'utf8'),m=JSON.parse(text);
 if(m.version!==1 || !Number.isFinite(m.width)||m.width<=0||!Number.isFinite(m.height)||m.height<=0||!Array.isArray(m.frames)||m.fps!==10||m.holdSeconds!==2) throw Error('Unsupported or invalid session manifest.');
 const seen={},ext=frameFormat(m)==='jpg'?'jpg':'png';
 const shared=new RegExp('^frame-\\d{6,}\\.'+ext+'$'),tagged=mac=>new RegExp('^frame-'+mac+'-\\d{6,}\\.'+ext+'$');
 const check=(frame,pattern,strict)=>{
  if(!frame||!pattern.test(frame.file)||seen[frame.file]){if(strict) throw Error('Invalid frame path in session.');return false;}
  const file=path.join(folder,frame.file);
  if(!fs.existsSync(file)){if(strict) throw Error('Missing frame: '+frame.file);return false;}
  if(fs.lstatSync(file).isSymbolicLink()) throw Error('Invalid frame path: symbolic link.');
  seen[frame.file]=true;return true;
 };
 for(const frame of m.frames) check(frame,shared,true);
 let frames=m.frames.slice(),ownWritten;
 for(const name of fs.readdirSync(folder).map(String).filter(name=>OWN.test(name)).sort()){
  const mac=name.match(OWN)[1],mine=mac===MAC;let list;
  try{const raw=fs.readFileSync(path.join(folder,name),'utf8');list=JSON.parse(raw);if(mine)ownWritten=raw;}
  catch(error){if(mine)throw error;continue;}
  if(!list||list.version!==1||list.mac!==mac||!Array.isArray(list.frames)){if(mine)throw Error('Invalid frame list: '+name);continue;}
  for(const frame of list.frames) if(check(frame,tagged(mac),mine)) frames.push({...frame,mac});
 }
 return {folder,manifest:{...m,frames:byTime(frames)},io:fs,mac:MAC,written:text,ownWritten};
}
module.exports={refreshFrames,setMac,ownFile,movePlan,trashTarget,saveEdit,createSession,appendFrame,imageSize,loadSession,setSessionState,retargetSession,bindDocument,pngInfo,jpegInfo,frameFormat,recordingFolder,uniquePath,safeName,id};
