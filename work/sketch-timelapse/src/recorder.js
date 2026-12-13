const {appendFrame,setSessionState,retargetSession}=require('./session'),{LOW_SPACE,lowSpaceMessage,readFree}=require('./disk');
// Exporting a large artboard blocks Sketch for several hundred milliseconds.
// With lastChangeAt, ticks export only after an artwork edit, once the canvas has
// been quiet for SETTLE_MS (or after MAX_WAIT_MS of continuous editing), and
// never more often than INTERVAL_MS. Without it, ticks sample every interval.
// It also waits until the person isn't using Sketch (isIdle), so the export doesn't land
// mid-drag or mid-pan, unless that has kept it waiting for MAX_IDLE_WAIT_MS.
const INTERVAL_MS=5000,SETTLE_MS=2000,MAX_WAIT_MS=20000,MAX_IDLE_WAIT_MS=45000;
function createRecorder({session,capture,resolveTarget,clock=Date.now,notify=()=>{},documentIsOpen=()=>true,lastChangeAt=null,isIdle=()=>true,freeSpace=()=>null}) {
 let state=session.manifest.finishedAt||session.manifest.state==='stopped'?'stopped':'paused',error=null,pending=null,finishing=false,nextAt=0,disposed=false;
 let sampledAt=-Infinity,waitingSince=null;
 function due(now){
  if(!lastChangeAt)return now>=nextAt;
  const changed=Number(lastChangeAt())||0;
  if(!(changed>=sampledAt)){waitingSince=null;return false;}
  if(waitingSince===null)waitingSince=now;
  return now>=nextAt&&(now-changed>=SETTLE_MS||now-waitingSince>=MAX_WAIT_MS)&&(isIdle()||now-waitingSince>=MAX_IDLE_WAIT_MS);
 }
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
    // A nearly full disk pauses rather than failing the snapshot; Resume checks again.
    const free=readFree(freeSpace,session.folder);
    if(free!==null&&free<LOW_SPACE){transition('paused',lowSpaceMessage(free));return;}
    const started=clock();sampledAt=started+1;waitingSince=null;const bytes=await capture(target);
    appendFrame(session,bytes,clock());session.lastCaptureMs=clock()-started;
   }catch(e){
    // Layers over the artboard's edges that couldn't be cropped away: fixable, so pause and say how.
    if(e&&e.overflow)transition('paused',String(e.message));else transition('error',String(e.message||e));
   }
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
   if(state==='recording')await sample();nextAt=clock()+INTERVAL_MS;
  },
  async start(){if(disposed||finishing||state==='stopped')return;transition('recording');if(state==='recording')await sample();nextAt=clock()+INTERVAL_MS;},
  async tick(){if(!disposed&&!finishing&&!documentIsOpen(session.manifest.documentId)){await suspend();return;}if(disposed||finishing||state!=='recording'||pending||!due(clock()))return;await sample();nextAt=clock()+INTERVAL_MS;},
  // A snapshot now, if recording (Finish takes one before its review window).
  async capture(){if(disposed||finishing)return;if(pending)await pending;if(state==='recording'&&documentIsOpen(session.manifest.documentId)){await sample();nextAt=clock()+INTERVAL_MS;}},
  pause(){if(state==='recording')transition('paused');},
  async resume(){if(disposed||finishing||state!=='paused')return;transition('recording');if(state==='recording')await sample();nextAt=clock()+INTERVAL_MS;},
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
    nextAt=clock()+INTERVAL_MS;
    if(state!=='error')notify('Recording now follows '+target.name+'.');
   }catch(e){transition('error',String(e.message||e));}
  },
  async finish({sample:last=true}={}){if(disposed)return session;finishing=true;if(pending)await pending;if(last&&state==='recording'&&documentIsOpen(session.manifest.documentId))await sample();transition('stopped',null,{finishedAt:clock(),resumeState:null});if(state==='error'){finishing=false;throw Error(error);}disposed=true;return session;},
  dispose(){if(!disposed&&(state==='recording'||state==='paused'))transition('suspended',null,{resumeState:state});disposed=true;},
  status(){return {documentId:session.manifest.documentId,layerId:session.manifest.layerId,width:session.manifest.width,height:session.manifest.height,state,error,count:session.manifest.frames.length,folder:session.folder,name:session.manifest.name,lastCaptureMs:session.lastCaptureMs||0};}
 };
}
module.exports={createRecorder,INTERVAL_MS,SETTLE_MS,MAX_WAIT_MS,MAX_IDLE_WAIT_MS};
