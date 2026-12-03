const fs = require('fs');
const path = require('path');
const UPNG = require('upng-js');

function id() { return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10); }
function persist(session, manifest) {
 const temporary=path.join(session.folder,'session-'+id()+'.tmp');
 session.io.writeFileSync(temporary,JSON.stringify(manifest,null,2),'utf8');
 try { session.io.renameSync(temporary,path.join(session.folder,'session.json')); }
 catch(error) { try{session.io.unlinkSync(temporary);}catch(_){} throw error; }
 session.manifest=manifest;
}
function createSession(root, target, settings={}) {
 if(!Number.isFinite(target.width)||!Number.isFinite(target.height)||target.width<=0||target.height<=0) throw Error('Invalid artboard dimensions.');
 const name=String(target.name||'Artboard').replace(/[^a-zA-Z0-9_-]/g,'-').slice(0,60);
 const folder=path.join(root,name+'-'+id());
 fs.mkdirSync(folder);
 const session={folder,io:fs,manifest:{version:1,documentId:target.documentId,layerId:target.layerId,name:target.name,width:target.width,height:target.height,intervalMs:5000,fps:10,holdSeconds:2,state:'paused',frames:[],createdAt:Date.now()}};
 persist(session,session.manifest); return session;
}
function decoded(bytes) {
 const array=new Uint8Array(bytes.length); for(let i=0;i<bytes.length;i++) array[i]=bytes[i];
 const decoded=UPNG.decode(array.buffer);
 return {width:decoded.width,height:decoded.height,pixels:new Uint8Array(UPNG.toRGBA8(decoded)[0])};
}
function equalPixels(a,b) {
 if(!a||a.width!==b.width||a.height!==b.height||a.pixels.length!==b.pixels.length) return false;
 for(let i=0;i<a.pixels.length;i++) if(a.pixels[i]!==b.pixels[i]) return false;
 return true;
}
function appendFrame(session,bytes,timestamp) {
 const picture=decoded(bytes), m=session.manifest;
 if(m.pixelWidth && (picture.width!==m.pixelWidth||picture.height!==m.pixelHeight)) throw Error('Image dimensions changed. Restore the original artboard size.');
 if(!session.previous && m.frames.length) session.previous=decoded(session.io.readFileSync(path.join(session.folder,m.frames[m.frames.length-1].file)));
 if(equalPixels(session.previous,picture)) return {retained:false,count:m.frames.length};
 let n=m.frames.length+1, file;
 do { file='frame-'+String(n++).padStart(6,'0')+'.png'; } while(session.io.existsSync(path.join(session.folder,file)));
 session.io.writeFileSync(path.join(session.folder,file),bytes,{flag:'wx'});
 const next={...m,pixelWidth:picture.width,pixelHeight:picture.height,frames:m.frames.concat({file,capturedAt:timestamp,layerId:m.layerId})};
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
function bindDocument(session,documentId,documentKey){persist(session,{...session.manifest,documentId,documentKey});}
function loadSession(folder) {
 const m=JSON.parse(fs.readFileSync(path.join(folder,'session.json'),'utf8'));
 if(m.version!==1 || !Number.isFinite(m.width)||m.width<=0||!Number.isFinite(m.height)||m.height<=0||!Array.isArray(m.frames)||m.fps!==10||m.holdSeconds!==2) throw Error('Unsupported or invalid session manifest.');
 const seen={};
 for(const frame of m.frames) {
  if(!/^frame-\d{6,}\.png$/.test(frame.file)||seen[frame.file]) throw Error('Invalid frame path in session.');
  seen[frame.file]=true;
  const file=path.join(folder,frame.file);
  if(!fs.existsSync(file)) throw Error('Missing frame: '+frame.file);
  if(fs.lstatSync(file).isSymbolicLink()) throw Error('Invalid frame path: symbolic link.');
 }
 return {folder,manifest:m,io:fs};
}
module.exports={createSession,appendFrame,loadSession,setSessionState,retargetSession,bindDocument,decoded,id};
