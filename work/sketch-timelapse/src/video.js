const fs=require('fs'),path=require('path');
const {id,loadSession,recordingFolder,uniquePath,safeName}=require('./session');
const {fullPlan,shortPlan,needsShort,FPS,HOLD,SHORT}=require('./video-plan'),{keptFrames}=require('./review');
const {videoSpaceNeeded,videoSpaceMessage,readFree}=require('./disk');
// The plugin clears the download flag before running the encoder, so this should only happen if
// macOS has since blocked it some other way.
const BLOCKED='In System Settings › Privacy & Security, click Open Anyway for “timelapse-encoder”, then use Export Time-lapse Video. Your frames are safe.';
// Videos are named after the recording: beside the Frames folder for new recordings, beside the
// frames for older flat sessions. A second export adds " 2" instead of overwriting.
// The suffix (" — 30 s") is added after the name is shortened, so a long title never loses it.
function videoPath(session,suffix=''){
 const m=session.manifest,name=safeName(m.title||m.name||'Time-lapse');
 return uniquePath(recordingFolder(session),(suffix?name.slice(0,80-suffix.length).trim():name)+suffix,'.mp4');
}
function videoSize(m){
 const width=Math.ceil(m.pixelWidth/2)*2,height=Math.ceil(m.pixelHeight/2)*2;
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid video dimensions.');
 return {width,height};
}
// Runs the bundled encoder (native/encoder.swift) on one plan; resolves once the video is written.
// It's stopped if it runs far longer than encoding could take (a minute, plus a second a frame).
function runEncoder(encoderPath,spawn,job,jobFile,{timeoutMs=60000+job.frames.length*1000}={}){
 fs.writeFileSync(jobFile,JSON.stringify(job),'utf8');
 return new Promise((resolve,reject)=>{
  let stderr='',settled=false;
  const failed=e=>{if(!settled){settled=true;reject(e);}};
  let child;
  try{child=spawn(encoderPath,[jobFile]);}catch(e){failed(e);return;}
  const timer=setTimeout(()=>{try{child.kill('SIGKILL');}catch(_){}failed(Error('Video encoding took too long and was stopped.'));},timeoutMs);
  const settle=()=>clearTimeout(timer);
  child.on('error',e=>{settle();failed(e);});
  if(child.stderr)child.stderr.on('data',chunk=>{stderr=(stderr+String(chunk)).slice(-32000);});
  if(child.stdout)child.stdout.on('data',()=>{});
  child.on('close',(code,signal)=>{
   settle();if(settled)return;settled=true;
   // Killed before writing anything: macOS refused to run the encoder (a quarantined download).
   // Node reports the signal; in Sketch the process reports code 9 (SIGKILL) instead.
   if((signal||code===9)&&!stderr.trim())reject(Error('macOS stopped the plugin’s video encoder from running ('+signal+'). '+BLOCKED));
   else if(code!==0)reject(Error('Video encoding failed ('+(code===null?signal:code)+'). '+stderr.trim()));
   else if(!fs.existsSync(job.output)||fs.statSync(job.output).size===0)reject(Error('The encoder produced no video.'));
   else resolve();
  });
  if(child.stdin)child.stdin.end();
 });
}
async function exportVideo(session,{encoderPath,spawn,freeSpace=()=>null}) {
 session=loadSession(session.folder);
 const m=session.manifest;
 if(!m.frames.length)throw Error('No frames have been saved in this session.');
 // Only the snapshots kept in the review window (all of them if it was never used).
 const kept=keptFrames(m),count=kept.length;
 if(!count)throw Error('Every snapshot is left out of this recording. Put some back in the review window to make a video.');
 if(!encoderPath||encoderPath[0]!=='/'||!fs.existsSync(encoderPath))throw Error('The video encoder is missing from the plugin. Reinstall Artboard Time-lapse, then use Export Time-lapse Video.');
 // Refused up front rather than failing halfway through, when the videos clearly won't fit.
 const free=readFree(freeSpace,session.folder);
 if(free!==null){
  let bytes=0;for(const f of kept){try{bytes+=fs.statSync(path.join(session.folder,f.file)).size;}catch(_){}}
  const need=videoSpaceNeeded(bytes);if(free<need)throw Error(videoSpaceMessage(need,free));
 }
 const size=videoSize(m),staging=path.join(session.folder,'.encoding-'+id());
 fs.mkdirSync(staging);
 try {
  const files=kept.map(f=>path.join(session.folder,f.file));
  const make=async(plan,name)=>{
   const output=path.join(staging,name+'.mp4');
   await runEncoder(encoderPath,spawn,{output,...size,end:plan.end,frames:plan.frames.map(f=>({file:files[f.index],start:f.start}))},path.join(staging,name+'.json'));
   return output;
  };
  // Both are made before either is moved into place, so a failure leaves no half-finished pair.
  const full=await make(fullPlan(count),'full'),short=needsShort(count)?await make(shortPlan(count),'short'):null;
  const result={path:videoPath(session),short:null};
  fs.renameSync(full,result.path);
  if(short){result.short=videoPath(session,' — '+SHORT+' s');fs.renameSync(short,result.short);}
  return result;
 }catch(e){
  try{fs.writeFileSync(path.join(session.folder,'encoding-error.log'),String(e.stack||e),'utf8');}catch(_){}
  throw e;
 }finally{
  try{for(const file of fs.readdirSync(staging))fs.unlinkSync(path.join(staging,file));fs.rmdirSync(staging);}catch(_){}
 }
}
module.exports={exportVideo,runEncoder,videoPath,fullPlan,shortPlan,needsShort,FPS,HOLD,SHORT};
