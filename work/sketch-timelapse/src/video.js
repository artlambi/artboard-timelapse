const fs=require('fs'),path=require('path');
const {id,loadSession,recordingFolder,uniquePath,safeName}=require('./session');
// Every recording gets a full-length video: each snapshot for a tenth of a second, then the last one
// held for two seconds. When that runs longer than SHORT seconds, a second video shows the whole
// session in SHORT seconds (the same two-second hold at the end): every snapshot when they fit at
// up to 30 per second, otherwise evenly spaced ones.
const FPS=10,HOLD=2,SHORT=30,SHORT_FPS=30;
function fullPlan(count){return {frames:Array.from({length:count},(_,i)=>({index:i,start:i/FPS})),end:count/FPS+HOLD};}
function needsShort(count){return count/FPS+HOLD>SHORT;}
function shortPlan(count){
 const room=SHORT-HOLD,most=room*SHORT_FPS;
 if(count<=most){const step=room/count;return {frames:Array.from({length:count},(_,i)=>({index:i,start:i*step})),end:SHORT};}
 return {frames:Array.from({length:most},(_,i)=>({index:Math.round(i*(count-1)/(most-1)),start:i/SHORT_FPS})),end:SHORT};
}
// Videos are named after the recording: beside the Frames folder for new recordings, beside the
// frames for older flat sessions. A second export adds " 2" instead of overwriting.
function videoPath(session,suffix=''){
 const m=session.manifest;
 return uniquePath(recordingFolder(session),safeName((m.title||m.name||'Time-lapse')+suffix),'.mp4');
}
function videoSize(m){
 const width=Math.ceil(m.pixelWidth/2)*2,height=Math.ceil(m.pixelHeight/2)*2;
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid video dimensions.');
 return {width,height};
}
// Runs the bundled encoder (native/encoder.swift) on one plan; resolves once the video is written.
function runEncoder(encoderPath,spawn,job,jobFile){
 fs.writeFileSync(jobFile,JSON.stringify(job),'utf8');
 return new Promise((resolve,reject)=>{
  let stderr='',settled=false;
  const failed=e=>{if(!settled){settled=true;reject(e);}};
  let child;
  try{child=spawn(encoderPath,[jobFile]);}catch(e){failed(e);return;}
  child.on('error',failed);
  if(child.stderr)child.stderr.on('data',chunk=>{stderr=(stderr+String(chunk)).slice(-32000);});
  if(child.stdout)child.stdout.on('data',()=>{});
  child.on('close',code=>{
   if(settled)return;settled=true;
   if(code!==0)reject(Error('Video encoding failed ('+code+'). '+stderr.trim()));
   else if(!fs.existsSync(job.output)||fs.statSync(job.output).size===0)reject(Error('The encoder produced no video.'));
   else resolve();
  });
  if(child.stdin)child.stdin.end();
 });
}
async function exportVideo(session,{encoderPath,spawn}) {
 session=loadSession(session.folder);
 const m=session.manifest,count=m.frames.length;
 if(!count)throw Error('No frames have been saved in this session.');
 if(!encoderPath||encoderPath[0]!=='/'||!fs.existsSync(encoderPath))throw Error('The video encoder is missing from the plugin. Reinstall Artboard Time-lapse, then use Export Time-lapse Video.');
 const size=videoSize(m),staging=path.join(session.folder,'.encoding-'+id());
 fs.mkdirSync(staging);
 try {
  const files=m.frames.map(f=>path.join(session.folder,f.file));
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
module.exports={exportVideo,videoPath,fullPlan,shortPlan,needsShort,FPS,HOLD,SHORT};
