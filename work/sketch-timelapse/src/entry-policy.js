const INDEX='documentRecordingsV1';
function lookup(settings,documentId){return (settings.settingForKey(INDEX)||{})[documentId]||null;}
function write(settings,documentId,record){settings.setSettingForKey(INDEX,{...(settings.settingForKey(INDEX)||{}),[documentId]:record});}
// born: when the document's file was created. Sketch keeps it across saves; a different file later
// saved at the same path (a new "Untitled 2") has a different one.
function rememberSession(settings,session,documentPath,born=null){const record={folder:session.folder,path:documentPath||null,...(born?{born}:{})};write(settings,session.manifest.documentKey||session.manifest.documentId,record);if(documentPath)write(settings,'path:'+documentPath,record);}
// The frames were deleted after the video was made: the recording is done, not missing.
function rememberFinished(settings,session){const index=settings.settingForKey(INDEX)||{};for(const [key,record] of Object.entries(index))if(record&&record.folder===session.folder)write(settings,key,{...record,finished:true});}
// The person found a moved recording folder: every record of the old folder now points to the new one.
function moveFolder(settings,from,to){const index=settings.settingForKey(INDEX)||{};for(const [key,record] of Object.entries(index))if(record&&record.folder===from)write(settings,key,{...record,folder:to,finished:false});}
// The person chose to start over without a moved recording: stop asking about it.
function forgetFolder(settings,folder){const index=settings.settingForKey(INDEX)||{};for(const [key,record] of Object.entries(index))if(record&&record.folder===folder)write(settings,key,{...record,finished:true});}
function rememberDismissal(settings,documentId,documentPath,born=null){const record={dismissed:true,path:documentPath||null,...(born?{born}:{})};write(settings,documentId,record);if(documentPath)write(settings,'path:'+documentPath,record);}
function entryAction({event,hasTarget,mode='ask',record,manifest,seen=false,busy=false}){
 if(busy||seen||mode==='manual')return 'none';
 if(record&&record.folder){
  if(!manifest&&!record.finished)return 'recover';
  if(manifest&&!manifest.finishedAt&&manifest.state!=='stopped'){
   if(manifest.state==='error')return 'recover';
   if(manifest.state==='paused'||manifest.resumeState==='paused'&&manifest.state==='suspended')return 'restore-paused';
   return mode==='auto'?'resume':'prompt-resume';
  }
 }
 if(record&&record.dismissed||event!=='edit'||!hasTarget)return 'none';
 return mode==='auto'?'start-new':'prompt-new';
}
module.exports={entryAction,lookup,rememberSession,rememberDismissal,rememberFinished,moveFolder,forgetFolder};
