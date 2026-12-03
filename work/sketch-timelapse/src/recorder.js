const {appendFrame,setSessionState,retargetSession}=require('./session');
function createRecorder({session,capture,resolveTarget,clock=Date.now,notify=()=>{},documentIsOpen=()=>true}) {
 let state=session.manifest.finishedAt||session.manifest.state==='stopped'?'stopped':'paused',error=null,pending=null,finishing=false,nextAt=0,disposed=false;
 function transition(next,message,extra={}) {
  state=next;error=message||null;
  try{setSessionState(session,state,error,extra);}catch(e){state='error';error=String(e.message||e);}
  if(error) notify(error);
 }
 function sample() {
  if(pending) return pending;
  const run=async()=>{
   try {
    const target=resolveTarget(session.manifest.documentId,session.manifest.layerId);
    if(!target){transition('error','The recorded artboard or document is no longer open. Saved frames are safe.');return;}
    if(target.width!==session.manifest.width||target.height!==session.manifest.height){transition('paused','Artboard dimensions changed. Restore the original size to resume, or Finish the saved frames.');return;}
    const started=clock();const bytes=await capture(target);
    appendFrame(session,bytes,clock());session.lastCaptureMs=clock()-started;
   }catch(e){transition('error',String(e.message||e));}
  };
  pending=run().finally(()=>{pending=null;});return pending;
 }
 async function suspend(){
  if(disposed||finishing)return;
  const resumeState=state==='paused'?'paused':'recording';
  disposed=true;
  if(pending)await pending;
  if(state!=='error')transition('suspended',null,{resumeState});
 }
 return {
  suspend,
  async restore(){
   if(session.manifest.finishedAt||session.manifest.state==='stopped')throw Error('This recording is finished. Start a new recording.');
   const paused=session.manifest.state==='paused'||session.manifest.state==='suspended'&&session.manifest.resumeState==='paused';
   transition(paused?'paused':'recording');
   if(state==='recording')await sample();nextAt=clock()+5000;
  },
  async start(){if(disposed||finishing||state==='stopped')return;transition('recording');if(state==='recording')await sample();nextAt=clock()+5000;},
  async tick(){if(!disposed&&!finishing&&!documentIsOpen(session.manifest.documentId)){await suspend();return;}if(disposed||finishing||state!=='recording'||pending||clock()<nextAt)return;await sample();nextAt=clock()+5000;},
  pause(){if(state==='recording')transition('paused');},
  async resume(){if(disposed||finishing||state!=='paused')return;transition('recording');if(state==='recording')await sample();nextAt=clock()+5000;},
  async follow(target){
   if(disposed||finishing||!['recording','paused'].includes(state)||target.documentId!==session.manifest.documentId||target.layerId===session.manifest.layerId)return;
   if(pending)await pending;
   if(disposed||finishing||state==='error')return;
   try{
    const next=resolveTarget(target.documentId,target.layerId),m=session.manifest;
    if(!next||next.width!==m.width||next.height!==m.height)return;
    const old=resolveTarget(m.documentId,m.layerId);
    if(state==='recording'&&old&&old.width===m.width&&old.height===m.height)await sample();
    if(disposed||finishing||state==='error')return;
    retargetSession(session,{...target,width:next.width,height:next.height},clock());
    if(state==='recording')await sample();
    nextAt=clock()+5000;
    if(state!=='error')notify('Recording now follows '+target.name+'.');
   }catch(e){transition('error',String(e.message||e));}
  },
  async finish(){if(disposed)return session;finishing=true;if(pending)await pending;if(state==='recording'&&documentIsOpen(session.manifest.documentId))await sample();transition('stopped',null,{finishedAt:clock(),resumeState:null});if(state==='error'){finishing=false;throw Error(error);}disposed=true;return session;},
  dispose(){if(!disposed&&(state==='recording'||state==='paused'))transition('suspended',null,{resumeState:state});disposed=true;},
  status(){return {documentId:session.manifest.documentId,layerId:session.manifest.layerId,width:session.manifest.width,height:session.manifest.height,state,error,count:session.manifest.frames.length,folder:session.folder,name:session.manifest.name,lastCaptureMs:session.lastCaptureMs||0};}
 };
}
module.exports={createRecorder};
