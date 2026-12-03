const INDEX='documentRecordingsV1';
function lookup(settings,documentId){return (settings.settingForKey(INDEX)||{})[documentId]||null;}
function write(settings,documentId,record){settings.setSettingForKey(INDEX,{...(settings.settingForKey(INDEX)||{}),[documentId]:record});}
function rememberSession(settings,session,documentPath){const record={folder:session.folder,path:documentPath||null};write(settings,session.manifest.documentKey||session.manifest.documentId,record);if(documentPath)write(settings,'path:'+documentPath,record);}
function rememberDismissal(settings,documentId,documentPath){const record={dismissed:true,path:documentPath||null};write(settings,documentId,record);if(documentPath)write(settings,'path:'+documentPath,record);}
function entryAction({event,hasTarget,mode='ask',record,manifest,seen=false,busy=false}){
 if(busy||seen||mode==='manual')return 'none';
 if(record&&record.folder){
  if(!manifest)return 'recover';
  if(!manifest.finishedAt&&manifest.state!=='stopped'){
   if(manifest.state==='error')return 'recover';
   if(manifest.state==='paused'||manifest.resumeState==='paused'&&manifest.state==='suspended')return 'restore-paused';
   return mode==='auto'?'resume':'prompt-resume';
  }
 }
 if(record&&record.dismissed||event!=='edit'||!hasTarget)return 'none';
 return mode==='auto'?'start-new':'prompt-new';
}
module.exports={entryAction,lookup,rememberSession,rememberDismissal};
