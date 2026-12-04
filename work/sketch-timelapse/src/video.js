const fs=require('fs'),path=require('path');
const {id,loadSession,frameFormat,recordingFolder,uniquePath,safeName}=require('./session');
function buildVideoArgs(session,outputPath) {
 const m=session.manifest,ext=frameFormat(m), w=Math.ceil(m.pixelWidth/2)*2,h=Math.ceil(m.pixelHeight/2)*2;
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)throw Error('Invalid video dimensions.');
 return ['-hide_banner','-loglevel','error','-nostdin','-n','-framerate','10','-start_number','1','-i','frame-%06d.'+ext,
 '-filter_complex',`color=c=white:s=${w}x${h}:r=10,format=rgba[bg];[bg][0:v]overlay=shortest=1:format=auto,format=yuv420p,tpad=stop_mode=clone:stop_duration=2[v]`,
 '-map','[v]','-an','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-r','10','-movflags','+faststart',outputPath];
}
// New recordings put the video next to the Frames folder, named after the recording;
// older flat sessions keep timestamped videos beside their frames.
function videoPath(session,token){
 const m=session.manifest;
 if(m.layout==='recording')return uniquePath(recordingFolder(session),safeName(m.title||m.name||'Time-lapse'),'.mp4');
 return path.join(session.folder,'timelapse-'+token+'.mp4');
}
async function exportVideo(session,{ffmpegPath,spawn}) {
 session=loadSession(session.folder);
 if(!session.manifest.frames.length)throw Error('No frames have been saved in this session.');
 if(!ffmpegPath||ffmpegPath[0]!=='/'||!fs.existsSync(ffmpegPath))throw Error('FFmpeg encoder not found. Install FFmpeg, then use Export Saved Session.');
 const token=id(), staging=path.join(session.folder,'.encoding-'+token);
 fs.mkdirSync(staging);
 const ext=frameFormat(session.manifest), temporary=path.join(staging,'result.mp4');
 try {
  session.manifest.frames.forEach((f,i)=>fs.copyFileSync(path.join(session.folder,f.file),path.join(staging,'frame-'+String(i+1).padStart(6,'0')+'.'+ext)));
  const args=buildVideoArgs(session,temporary);
  await new Promise((resolve,reject)=>{
   let stderr='',settled=false;
   const failed=e=>{if(!settled){settled=true;reject(e);}};
   let process;
   try { process=spawn(ffmpegPath,args,{cwd:staging}); }catch(e){failed(e);return;}
   process.on('error',failed);
   process.stderr.on('data',chunk=>{stderr=(stderr+String(chunk)).slice(-32000);});
   process.stdout.on('data',()=>{});
   process.on('close',code=>{
    if(settled)return;settled=true;
    if(code!==0)reject(Error('FFmpeg encoding failed ('+code+'). '+stderr));else resolve();
   });
   if(process.stdin)process.stdin.end();
  });
  if(!fs.existsSync(temporary)||fs.statSync(temporary).size===0)throw Error('FFmpeg produced no video.');
  const output=videoPath(session,token);
  fs.renameSync(temporary,output);
  return {path:output};
 }catch(e){
  try{fs.writeFileSync(path.join(session.folder,'encoding-error.log'),String(e.stack||e),'utf8');}catch(_){}
  throw e;
 }finally{
  try{for(const file of fs.readdirSync(staging))fs.unlinkSync(path.join(staging,file));fs.rmdirSync(staging);}catch(_){}
 }
}
module.exports={buildVideoArgs,exportVideo,videoPath};
