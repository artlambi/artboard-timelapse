const sketch=require('sketch'),settings=require('sketch/settings'),asyncAPI=require('sketch/async');
const timers=require('timers'),fs=require('fs'),{spawn}=require('child_process');
const {selectedTarget,artboardChoices,touchedArtboard}=require('./target'),{findEditedTarget,hasArtworkChange}=require('./follow');
const {createSession,loadSession,setSessionState,bindDocument,id}=require('./session');
const {createRecorder}=require('./recorder'),adapter=require('./sketch-adapter');
const {claim,enqueue,drain,KEY}=require('./control');
const {entryAction,lookup,rememberSession,rememberDismissal}=require('./entry-policy');
const {exportVideo}=require('./video'),ui=require('./native-ui');
const terminal=['stopped','error','suspended'],CHANGED='lastArtworkChange';
function report(error){sketch.UI.alert('Artboard Time-lapse',String(error.message||error));}
function getDocument(documentId){return sketch.getDocuments().find(doc=>doc.id===documentId);}
function busy(){const active=settings.sessionVariable(KEY);return !!active&&!terminal.includes(active.state);}
function documentKey(doc){return settings.documentSettingForKey(doc,'recordingIdentity')||doc.id;}
function ensureDocumentKey(doc,preferred){let key=settings.documentSettingForKey(doc,'recordingIdentity');const linked=key&&lookup(settings,key);if(!key||linked&&linked.path&&doc.path&&linked.path!==doc.path){key=preferred||id();settings.setDocumentSettingForKey(doc,'recordingIdentity',key);}return key;}
function seenKey(doc){return 'entrySeen:'+documentKey(doc);}
function mode(){return settings.settingForKey('recordingMode')||'ask';}
function documentWindow(documentId){const doc=getDocument(documentId);try{return doc&&doc.sketchObject&&doc.sketchObject.windowForSheet()||null;}catch(_){return null;}}
function reveal(folder){NSWorkspace.sharedWorkspace().activateFileViewerSelectingURLs([NSURL.fileURLWithPath(folder)]);}
function visible(doc){const current=sketch.getSelectedDocument();return !current||current.id===doc.id;}
function pickFolder(message){
 const panel=NSOpenPanel.openPanel();panel.setMessage(message);panel.setCanChooseDirectories(true);panel.setCanChooseFiles(false);panel.setAllowsMultipleSelection(false);panel.setCanCreateDirectories(true);
 return Number(panel.runModal())===1?String(panel.URL().path()):null;
}
function ffmpeg(){return ['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(p=>fs.existsSync(p));}
async function encode(session){
 sketch.UI.message('Creating your time-lapse…');
 const result=await exportVideo(session,{ffmpegPath:ffmpeg(),spawn});
 NSWorkspace.sharedWorkspace().activateFileViewerSelectingURLs([NSURL.fileURLWithPath(result.path)]);
 sketch.UI.message('Time-lapse saved. Your original frames are kept too.');return result;
}
function recordFor(doc){const pathRecord=doc.path&&lookup(settings,'path:'+doc.path);if(pathRecord)return pathRecord;const record=lookup(settings,documentKey(doc));return record&&record.path&&doc.path&&record.path!==doc.path?null:record;}
function savedFor(doc){
 const record=recordFor(doc);if(!record||!record.folder)return null;
 const session=loadSession(record.folder);
 if(session.manifest.documentId!==doc.id){if(session.manifest.documentKey!==documentKey(doc)&&!(doc.path&&record.path===doc.path))throw Error('This recording belongs to another document.');bindDocument(session,doc.id,session.manifest.documentKey||documentKey(doc));}
 return session;
}
function validateSavedTarget(doc,session){
 const layer=doc.getLayerWithID(session.manifest.layerId);
 if(!layer||!layer.isFrame)throw Error('The recorded artboard is missing. Your frames are safe. Use Start New Recording to begin a separate session.');
}
function launch(session,restore=false){
 let fiber,recorder,token;
 try{
  if(busy())throw Error('A time-lapse is already running. Close that document or Finish it first.');
  const doc=getDocument(session.manifest.documentId);if(!doc)throw Error('Open the recorded document first.');
  validateSavedTarget(doc,session);token=id();claim(settings,token);bindDocument(session,doc.id,ensureDocumentKey(doc,session.manifest.documentKey));
  rememberSession(settings,session,doc.path);settings.setSettingForKey('lastSession',session.folder);settings.setSessionVariable(seenKey(doc),true);
  const lastChangeAt=()=>{const change=settings.sessionVariable(CHANGED);return change&&change.documentId===session.manifest.documentId?change.at:0;};
  fiber=asyncAPI.createFiber();recorder=createRecorder({session,...adapter,lastChangeAt,notify:message=>sketch.UI.message(message,doc)});
  let timer,busyTick=false,cleaned=false,controls,published='';
  function publish(extra={}){
   const status=recorder.status(),value={token,...status,...extra},serial=JSON.stringify(value);
   if(serial!==published){settings.setSessionVariable(KEY,value);published=serial;}
   if(controls&&!terminal.includes(status.state))controls.update(status);
  }
  function cleanup(){if(cleaned)return;cleaned=true;if(timer!==undefined)timers.clearInterval(timer);if(controls)controls.close();recorder.dispose();publish();if(!getDocument(doc.id))settings.setSessionVariable(seenKey(doc),null);}
  fiber.onCleanup(cleanup);
  async function run(){
   if(busyTick||cleaned)return;busyTick=true;
   try{
    if(session.manifest.documentId!==doc.id){bindDocument(session,doc.id,documentKey(doc));rememberSession(settings,session,doc.path);}
    for(const request of drain(settings,token)){
     if(request.action==='suspend')continue;
     if(request.action==='follow'&&adapter.documentIsOpen(doc.id))await recorder.follow(request.target);
     if(request.action==='toggle'){if(recorder.status().state==='recording')recorder.pause();else if(adapter.documentIsOpen(doc.id))await recorder.resume();}
     if(request.action==='finish'){
      const saved=await recorder.finish();timers.clearInterval(timer);if(controls){controls.close();controls=null;}publish({state:'encoding'});
      try{await encode(saved);}finally{cleanup();fiber.cleanup();}return;
     }
    }
    if(!adapter.documentIsOpen(doc.id)){await recorder.suspend();cleanup();fiber.cleanup();return;}
    await recorder.tick();publish();
    if(terminal.includes(recorder.status().state)){cleanup();fiber.cleanup();}
   }catch(e){report(e);cleanup();fiber.cleanup();}finally{busyTick=false;}
  }
  (restore?recorder.restore():recorder.start()).then(()=>{
   publish();if(terminal.includes(recorder.status().state)){cleanup();fiber.cleanup();return;}
   controls=ui.recordingIndicator({getWindow:()=>documentWindow(session.manifest.documentId),onToggle:toggle,onFinish:finish,onShowFolder:()=>reveal(session.folder)});publish();
   sketch.UI.message(recorder.status().state==='paused'?'Your recording is still paused.':(restore?'Continuing your recording.':'Recording started.'),doc);
   timer=timers.setInterval(run,250);
  }).catch(e=>{report(e);cleanup();fiber.cleanup();});
  return true;
 }catch(e){if(token)settings.setSessionVariable(KEY,{token,state:'error',error:String(e.message||e)});if(fiber)fiber.cleanup();report(e);return false;}
}
function startRecording(target,folder){
 if(busy()){report(Error('A time-lapse is already running. Close that document or Finish it first.'));return false;}
 try{const result=launch(createSession(folder,target));if(result)settings.setSettingForKey('captureRoot',folder);return result;}catch(e){report(e);return false;}
}
// Nothing usable selected: ask which artboard to record instead of refusing.
// Returns null when the person cancels.
function askForTarget(doc){
 const choices=artboardChoices(doc);
 if(!choices.length)throw Error('This document has no artboards yet. Add an artboard, then start recording.');
 if(choices.length===1)return choices[0].target;
 const labels=choices.map(choice=>choice.label),touched=touchedArtboard(doc);
 const initial=(choices.find(choice=>choice.target.layerId===touched)||choices[0]).label;
 let picked=null;
 sketch.UI.getInputFromUser('Which artboard do you want to record?',{type:sketch.UI.INPUT_TYPE.selection,possibleValues:labels,initialValue:initial,
  description:'Recording then follows your edits to same-sized artboards in this document.'},(error,value)=>{
  if(error)return;const index=labels.indexOf(String(value));if(index>=0)picked=choices[index].target;
 });
 return picked;
}
function beginNew(doc,target,automatic=false){
 if(busy()||!getDocument(doc.id))return false;
 try{target=selectedTarget(doc);}catch(_){target=target||null;}
 if(!target){
  if(automatic)return false;
  target=askForTarget(doc);if(!target)return false;
 }
 let folder=automatic&&settings.settingForKey('captureRoot');
 if(!folder||!fs.existsSync(folder))folder=pickFolder('Choose where to save your time-lapses and frames.');
 if(!folder)return false;
 return startRecording(target,folder);
}
function start(){
 try{
  if(busy())throw Error('A time-lapse is already running. Close that document or Finish it first.');
  const doc=sketch.getSelectedDocument();if(!doc)throw Error('Open a document first.');
  const session=savedFor(doc);
  if(session&&!session.manifest.finishedAt&&session.manifest.state!=='stopped'){launch(session,true);return;}
  beginNew(doc,null);
 }catch(e){report(e);}
}
function startNew(){try{const doc=sketch.getSelectedDocument();if(!doc)throw Error('Open a document first.');beginNew(doc,null);}catch(e){report(e);}}
function considerDocument(doc,event,target){
 if(!doc||busy()||settings.sessionVariable(seenKey(doc)))return;
 const record=recordFor(doc);let session=null;
 try{session=savedFor(doc);}catch(_){}
 const action=entryAction({event,hasTarget:!!target,mode:mode(),record,manifest:session&&session.manifest});
 if(action==='none')return;
 settings.setSessionVariable(seenKey(doc),true);
 if(action==='recover'){report(Error('This document’s recording needs attention. Its saved frames have been kept. Use Start / Continue to retry, Export Saved Session to choose its folder, or Start New Recording.'));return;}
 if(action==='resume'||action==='restore-paused'){launch(session,true);return;}
 if(action==='start-new'){beginNew(doc,target,true);return;}
 const resume=action==='prompt-resume';
 ui.offer({resume,name:session?session.manifest.name:(target&&target.name)||'This document',
  isAvailable:()=>!!getDocument(doc.id)&&!busy(),isVisible:()=>visible(doc),
  onDismiss:()=>{if(!resume){const key=ensureDocumentKey(doc);rememberDismissal(settings,key,doc.path);settings.setSessionVariable(seenKey(doc),true);}},
  onAccept:automatic=>{
   if(busy()||!getDocument(doc.id))return;
   const success=resume?launch(session,true):beginNew(doc,target,automatic);
   if(success&&automatic)settings.setSettingForKey('recordingMode','auto');
  }
 });
}
function onDocumentChanged(context){
 try{
  const doc=sketch.getSelectedDocument();if(!doc)return;
  const changes=Array.from(context.actionContext||[]).map(change=>({path:String(change.fullPath()),type:Number(change.type())}));
  const target=findEditedTarget(doc,changes),active=settings.sessionVariable(KEY);
  if(active&&['recording','paused'].includes(active.state)){
   if(doc.id!==active.documentId)return;
   if(hasArtworkChange(changes))settings.setSessionVariable(CHANGED,{documentId:doc.id,at:Date.now()});
   if(target&&target.width===active.width&&target.height===active.height)enqueue(settings,'follow',target);
   return;
  }
  if(target)considerDocument(doc,'edit',target);
 }catch(e){console.error('Time-lapse edit handler: '+String(e.message||e));}
}
function actionDocument(context){
 const native=context&&context.actionContext&&context.actionContext.document||context&&context.document;
 if(!native)return null;try{return sketch.fromNative(native);}catch(_){return null;}
}
function onOpenDocument(context){
 const doc=actionDocument(context);if(!doc)return;
 settings.setSessionVariable(seenKey(doc),null);
 const fiber=asyncAPI.createFiber();timers.setTimeout(()=>{try{considerDocument(getDocument(doc.id),'open');}finally{fiber.cleanup();}},600);
}
function onCloseDocument(context){
 const doc=actionDocument(context);if(!doc)return;
 settings.setSessionVariable(seenKey(doc),null);
 const active=settings.sessionVariable(KEY);
 if(active&&active.documentId===doc.id&&['recording','paused'].includes(active.state))enqueue(settings,'suspend');
}
function toggle(){try{enqueue(settings,'toggle');}catch(e){report(e);}}
function finish(){
 const active=settings.sessionVariable(KEY);
 if(active&&!terminal.includes(active.state)){try{enqueue(settings,'finish');}catch(e){report(e);}return;}
 try{
  const doc=sketch.getSelectedDocument(),session=doc&&savedFor(doc);
  if(session){setSessionState(session,'stopped',null,{finishedAt:Date.now(),resumeState:null});settings.setSessionVariable(seenKey(doc),true);exportFolder(session.folder);return;}
  if(active&&active.folder){exportFolder(active.folder);return;}
  throw Error('No recording for this document. Use Export Saved Session to choose one.');
 }catch(e){report(e);}
}
function status(){
 const active=settings.sessionVariable(KEY);
 if(!active){sketch.UI.alert('Artboard Time-lapse','No active recording. Choose Start / Continue to record an artboard.');return;}
 sketch.UI.alert('Artboard Time-lapse',`${active.name||'Artboard'}\n${active.state} · ${active.count||0} saved frames\n${active.folder||''}${active.error?'\n\n'+active.error:''}`);
}
function preferences(){
 const choices=['Ask before recording','Automatically start and continue','Only start manually'];
 sketch.UI.getInputFromUser('Recording preference',{type:sketch.UI.INPUT_TYPE.selection,possibleValues:choices,initialValue:choices[['ask','auto','manual'].indexOf(mode())]||choices[0]},(error,value)=>{
  if(error)return;let next=['ask','auto','manual'][choices.indexOf(value)];if(!next)return;
  if(next==='auto'&&!settings.settingForKey('captureRoot')){const root=pickFolder('Choose where automatic recordings should be saved.');if(!root)return;settings.setSettingForKey('captureRoot',root);}
  settings.setSettingForKey('recordingMode',next);sketch.UI.message('Recording preference saved.');
 });
}
function exportFolder(folder){let fiber;try{const session=loadSession(folder);fiber=asyncAPI.createFiber();encode(session).catch(report).finally(()=>fiber.cleanup());}catch(e){if(fiber)fiber.cleanup();report(e);}}
function exportSaved(){try{const folder=pickFolder('Choose a time-lapse session folder containing session.json.');if(folder)exportFolder(folder);}catch(e){report(e);}}
module.exports={onDocumentChanged,onOpenDocument,onCloseDocument,start,startNew,startRecording,launch,considerDocument,toggle,finish,status,preferences,exportSaved,exportFolder};
