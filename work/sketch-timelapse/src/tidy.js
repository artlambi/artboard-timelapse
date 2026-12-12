// One-time tidy-up for recordings made before 0.5.0, whose folders and videos ended in a random
// identifier. Renames "signal-visual-mx7mgu86-36gd42oh" to "signal visual — 4 Dec 2026 10.12" and
// "timelapse-mx7nbifr-bkstv9yx.mp4" to "signal visual.mp4", then points the document index at the
// new folder so continuing and exporting keep working. Running recordings are never touched.
const fs=require('fs'),path=require('path');
const {loadSession,setSessionState,uniquePath,safeName}=require('./session');
const {stamp,recordingTitle,LEGACY_FOLDER,LEGACY_VIDEO}=require('./naming'),{recordings,setStatus}=require('./control');
const INDEX='documentRecordingsV1';
function videoAge(name){return parseInt(name.split('-')[1],36)||0;}
function tidyLegacyNames(settings,{activeFolders=[],log=()=>{}}={}){
 const index=settings.settingForKey(INDEX)||{},renamed={};
 const folders=[...new Set(Object.values(index).filter(r=>r&&r.folder).map(r=>r.folder))];
 for(const folder of folders){
  if(activeFolders.includes(folder)||!LEGACY_FOLDER.test(path.basename(folder)))continue;
  try{
   if(!fs.existsSync(path.join(folder,'session.json')))continue;
   const session=loadSession(folder),m=session.manifest;
   const record=Object.values(index).find(r=>r&&r.folder===folder&&r.path);
   const title=recordingTitle(record&&record.path,m.name);
   setSessionState(session,m.state,m.error,{title});
   const videos=fs.readdirSync(folder).filter(name=>LEGACY_VIDEO.test(name)).sort((a,b)=>videoAge(a)-videoAge(b));
   for(const video of videos)fs.renameSync(path.join(folder,video),uniquePath(folder,safeName(title),'.mp4'));
   const next=uniquePath(path.dirname(folder),safeName(title+' — '+stamp(m.createdAt||Date.now())));
   fs.renameSync(folder,next);renamed[folder]=next;
  }catch(e){log('Could not rename '+folder+': '+String(e.message||e));}
 }
 if(Object.keys(renamed).length){
  const latest=settings.settingForKey(INDEX)||{},updated={};
  for(const [key,record] of Object.entries(latest))updated[key]=record&&renamed[record.folder]?{...record,folder:renamed[record.folder]}:record;
  settings.setSettingForKey(INDEX,updated);
  const last=settings.settingForKey('lastSession');if(renamed[last])settings.setSettingForKey('lastSession',renamed[last]);
  // A suspended recording's status still names its folder; Finish falls back to it.
  if(settings.sessionVariable)for(const [token,status] of Object.entries(recordings(settings)))if(status&&renamed[status.folder])setStatus(settings,token,{...status,folder:renamed[status.folder]});
 }
 return renamed;
}
module.exports={tidyLegacyNames};
