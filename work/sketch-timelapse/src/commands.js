const sketch=require('sketch'),settings=require('sketch/settings'),asyncAPI=require('sketch/async');
const timers=require('timers'),fs=require('fs'),{spawn}=require('child_process');
const {selectedTarget,artboardChoices,touchedArtboard}=require('./target'),{findEditedTarget,hasArtworkChange,onlyTouches}=require('./follow');
const {refreshFrames,setMac,ownFile,movePlan,saveEdit,createSession,loadSession,setSessionState,bindDocument,id,frameFormat,recordingFolder,trashTarget}=require('./session');
const path=require('path'),{stamp,recordingTitle}=require('./naming'),{tidyLegacyNames}=require('./tidy');
const {createRecorder}=require('./recorder'),adapter=require('./sketch-adapter');
const {claim,forget,enqueue,drain,setStatus,recordingFor,liveFor,liveRecordings,latestEnded}=require('./control');
const {entryAction,lookup,rememberSession,rememberDismissal,rememberFinished,moveFolder,forgetFolder}=require('./entry-policy');
const {exportVideo}=require('./video'),{keptFrames}=require('./review'),ui=require('./native-ui');
const destination=require('./destination');
const terminal=['stopped','error','suspended'],CHANGED='lastArtworkChangeV2',IDLE_MS=1000;
// This Mac's tag for frame names and its own frame list (see session.js), made once.
function macTag(){let tag=settings.settingForKey('macTag');if(!/^[a-z0-9]{4}$/.test(String(tag||''))){tag=Math.random().toString(36).slice(2,6).padEnd(4,'0');settings.setSettingForKey('macTag',tag);}return String(tag);}
setMac(macTag());
function report(error){sketch.UI.alert('Artboard Time-lapse',String(error.message||error));}
function getDocument(documentId){return sketch.getDocuments().find(doc=>doc.id===documentId);}
// One recording per document: each open document can record at the same time.
function recordingIn(doc){return doc?liveFor(settings,doc.id):null;}
const ALREADY='This document is already recording. Pause or finish it from its indicator first.';
function documentKey(doc){return settings.documentSettingForKey(doc,'recordingIdentity')||doc.id;}
function ensureDocumentKey(doc,preferred){let key=settings.documentSettingForKey(doc,'recordingIdentity');const linked=key&&lookup(settings,key);if(!key||linked&&linked.path&&doc.path&&linked.path!==doc.path){key=preferred||id();settings.setDocumentSettingForKey(doc,'recordingIdentity',key);}return key;}
function seenKey(doc){return 'entrySeen:'+documentKey(doc);}
function mode(){return settings.settingForKey('recordingMode')||'ask';}
// On/off settings, tolerant of values stored as 1 or 'true' rather than a JavaScript boolean.
function flag(key){const value=settings.settingForKey(key);return value===true||value===1||String(value)==='true'||String(value)==='1';}
function documentWindow(documentId){const doc=getDocument(documentId);try{return doc&&doc.sketchObject&&doc.sketchObject.windowForSheet()||null;}catch(_){return null;}}
function reveal(folder){NSWorkspace.sharedWorkspace().activateFileViewerSelectingURLs([NSURL.fileURLWithPath(folder)]);}
function visible(doc){const current=sketch.getSelectedDocument();return !current||current.id===doc.id;}
function pickFolder(message,prompt){
 const panel=NSOpenPanel.openPanel();panel.setMessage(message);if(prompt)panel.setPrompt(prompt);panel.setCanChooseDirectories(true);panel.setCanChooseFiles(false);panel.setAllowsMultipleSelection(false);panel.setCanCreateDirectories(true);
 return Number(panel.runModal())===1?String(panel.URL().path()):null;
}
// Renames pre-0.5.0 recording folders and videos to readable names, once per Sketch session.
function tidyNames(){
 if(settings.sessionVariable('legacyNamesTidied'))return;settings.setSessionVariable('legacyNamesTidied',true);
 try{tidyLegacyNames(settings,{activeFolders:liveRecordings(settings).map(s=>s.folder).filter(Boolean),log:message=>console.error('Time-lapse: '+message)});}catch(e){console.error('Time-lapse tidy-up: '+String(e.message||e));}
}
// The video encoder ships inside the plugin (Contents/Resources/timelapse-encoder). A plugin
// downloaded as a zip carries macOS's "downloaded from the internet" flag onto it, and macOS then
// refuses to run the unnotarized encoder. Only this bundled file's flag is cleared, right before
// it runs; nothing else is touched.
function encoder(){
 let url;try{url=__command.pluginBundle().urlForResourceNamed('timelapse-encoder');}catch(_){return null;}
 if(!url)return null;
 try{url.setResourceValue_forKey_error(null,NSURLQuarantinePropertiesKey,null);}catch(e){console.error('Time-lapse encoder flag: '+String(e.message||e));}
 return String(url.path());
}
// Frames are deleted only by Finish, never by Export Time-lapse Video re-exporting a recording,
// except when Finish was cancelled in the review window: the export that makes that video still
// deletes them (videoPending).
// The review window, to trim and leave out snapshots. Returns the edit, null for Cancel, or
// undefined when there's nothing to review (a single snapshot, unless an earlier review left it out).
function review(session,{always=false}={}){
 const m=session.manifest;
 if(!(m.frames.length>1||!keptFrames(m).length||always&&m.frames.length))return undefined;
 return ui.reviewWindow({name:m.title||m.name,folder:session.folder,frames:m.frames,edit:m.edit})||null;
}
async function encode(session,{finishing=false,reviewed=false,edit:chosen}={}){
 const owed=finishing||!!session.manifest.videoPending;
 // First the review window (unless a live recording's Finish already showed it). Cancel makes no
 // video; the recording and its snapshots stay as they are, ready for Export Time-lapse Video.
 const edit=reviewed?chosen:review(session);
 if(edit!==undefined){
  if(!edit){
   if(finishing)setSessionState(session,session.manifest.state,session.manifest.error,{videoPending:true});
   sketch.UI.message(finishing?'No video made yet. Your snapshots are kept: use Export Time-lapse Video when you’re ready.':'No video made.');return {cancelled:true};}
  saveEdit(session,edit);
 }
 sketch.UI.message('Creating your time-lapse…');
 // A Finish refused for disk space still owes its video: the next Export makes it (and, with Delete
 // frames on, deletes them then). Other failures leave it as it was.
 let result;
 try{result=await exportVideo(session,{encoderPath:encoder(),spawn,freeSpace:adapter.freeSpace});}
 catch(e){if(finishing&&e&&e.lowSpace&&!session.manifest.videoPending){try{setSessionState(session,session.manifest.state,session.manifest.error,{videoPending:true});}catch(_){}}throw e;}
 const cleared=owed&&flag('deleteFrames')&&deleteFrames(session);
 if(!cleared&&session.manifest.videoPending){try{const {videoPending:_done,...rest}=loadSession(session.folder).manifest;setSessionState({...session,manifest:rest},rest.state,rest.error);}catch(_){}}
 const what=result&&result.short?'Time-lapse and 30-second version saved':'Time-lapse saved';
 const text=what+' in “'+path.basename(recordingFolder(session))+'”'+(cleared?'.':', with its frames.');
 if(!showSaved(session,text,result&&result.path))sketch.UI.message(text);
 return {...result,framesDeleted:cleared};
}
// The saved banner sits in the recorded document's window (or the front one); its arrow shows
// the video in Finder. Falls back to Sketch's plain message when there is no window.
function showSaved(session,text,file){
 try{
  const doc=getDocument(session.manifest.documentId)||sketch.getSelectedDocument(),window=doc&&documentWindow(doc.id);
  if(!window)return false;
  const target=file&&fs.existsSync(file)?file:recordingFolder(session);
  return !!ui.savedBanner({window,text,onReveal:()=>reveal(target)});
 }catch(e){console.error('Time-lapse saved banner: '+String(e.message||e));return false;}
}
// Only for finished recordings in their own folder, after the video exists: removes the Frames
// folder (images and session.json) and remembers the recording as finished. If any image can't be
// removed, session.json is kept and lists the images that are left, so they can still be exported.
function deleteFrames(session){
 const m=session.manifest;
 if(m.layout!=='recording'||!m.finishedAt||path.basename(session.folder)!=='Frames')return false;
 try{
  const left=m.frames.filter(frame=>{const file=path.join(session.folder,frame.file);try{fs.unlinkSync(file);}catch(_){}return fs.existsSync(file);});
  if(left.length){setSessionState(session,m.state,m.error,{frames:left});console.error('Time-lapse frame cleanup: '+left.length+' frame(s) could not be removed; kept session.json.');return false;}
  fs.unlinkSync(path.join(session.folder,'session.json'));
  for(const name of fs.readdirSync(session.folder).map(String))if(/^frames-[a-z0-9]+\.json$/.test(name))try{fs.unlinkSync(path.join(session.folder,name));}catch(_){}
  try{fs.rmdirSync(session.folder);}catch(_){}
  rememberFinished(settings,session);
  return true;
 }catch(e){console.error('Time-lapse frame cleanup: '+String(e.message||e));return false;}
}
// Sketch saves new documents as "Untitled 2" and so on, and can give a brand-new document the path
// of an earlier one. Path records keep the file's creation date (Sketch keeps it across saves), so a
// different file at the same path is told apart. Records from before that are checked by whether
// the recorded artboard is in this document.
function fileBorn(docPath){
 if(!docPath)return null;
 let file=String(docPath);try{file=decodeURIComponent(file);}catch(_){}
 if(file.startsWith('file://'))file=file.slice(7);
 try{const born=Number(fs.statSync(file).birthtimeMs);return Number.isFinite(born)&&born>0?Math.round(born):null;}catch(_){return null;}
}
function reusedPath(doc,record){
 if(!record)return false;
 if(record.born){const born=fileBorn(doc.path);return born!==null&&Math.abs(born-record.born)>2000;}
 if(!record.folder)return false;
 let m;try{m=JSON.parse(fs.readFileSync(path.join(record.folder,'session.json'),'utf8'));}catch(_){return false;}
 if(m.documentId===doc.id||m.documentKey&&m.documentKey===documentKey(doc)||!m.layerId)return false;
 try{return !doc.getLayerWithID(m.layerId);}catch(_){return false;}
}
function recordFor(doc){const pathRecord=doc.path&&lookup(settings,'path:'+doc.path);if(pathRecord&&!reusedPath(doc,pathRecord))return pathRecord;const record=lookup(settings,documentKey(doc));return record&&record.path&&doc.path&&record.path!==doc.path?null:record;}
function savedFor(doc){
 const record=recordFor(doc);if(!record||!record.folder)return null;
 if(record.finished&&!fs.existsSync(path.join(record.folder,'session.json')))return null;
 const session=loadSession(record.folder);
 if(session.manifest.documentId!==doc.id){if(session.manifest.documentKey!==documentKey(doc)&&!(doc.path&&record.path===doc.path))throw Error('This recording belongs to another document.');bindDocument(session,doc.id,session.manifest.documentKey||documentKey(doc));}
 return session;
}
function missingFolder(record){return !!(record&&record.folder&&!record.finished&&!fs.existsSync(path.join(record.folder,'session.json')));}
// Recordings since 0.5.0 keep session.json in "<recording>/Frames": name the recording, not "Frames".
function folderLabel(folder){const base=path.basename(folder);return base==='Frames'?path.basename(path.dirname(folder)):base;}
// The recording's folder was moved or deleted (for example into iCloud). Asks the person to find
// it, which relinks it and carries on, or to start a new recording. Returns false when the folder
// is where it should be, so the caller goes on as usual.
function recoverMoved(doc,target,{finishing=false}={}){
 const record=recordFor(doc);if(!missingFolder(record))return false;
 const name=folderLabel(record.folder);
 const choice=ui.missingRecording({name,allowNew:!finishing});
 if(choice==='new'){forgetFolder(settings,record.folder);beginNew(doc,target);return true;}
 if(choice!=='find')return true;
 let folder=pickFolder('Find “'+name+'”: choose the recording’s folder.');
 if(!folder)return true;
 // Choosing the recording's own folder is the natural pick; its session.json is in Frames.
 if(!fs.existsSync(path.join(folder,'session.json'))&&fs.existsSync(path.join(folder,'Frames','session.json')))folder=path.join(folder,'Frames');
 if(!fs.existsSync(path.join(folder,'session.json')))throw Error('That folder isn’t a time-lapse recording. Choose the recording’s folder, or the Frames folder inside it.');
 const found=loadSession(folder).manifest;
 if(found.documentKey!==documentKey(doc)&&found.documentId!==doc.id)throw Error('That folder holds a recording of a different document.');
 moveFolder(settings,record.folder,folder);
 if(settings.settingForKey('lastSession')===record.folder)settings.setSettingForKey('lastSession',folder);
 const session=savedFor(doc);
 if(finishing){setSessionState(session,'stopped',null,{finishedAt:session.manifest.finishedAt||Date.now(),resumeState:null});settings.setSessionVariable(seenKey(doc),true);exportFolder(session.folder,{finishing:true});return true;}
 if(!session.manifest.finishedAt&&session.manifest.state!=='stopped'){launch(session,true);return true;}
 sketch.UI.message('Found it. That recording is already finished; choose Start Recording to begin a new one.',doc);
 return true;
}
// Move Recording: the recording's folder, frames and videos go into a folder the person picks, and
// recording carries on there. Runs inside the recording's tick, so no snapshot is taken mid-move.
function moveRecording(session,doc){
 const picked=pickFolder('Move “'+(session.manifest.name||'this recording')+'” and its frames into the folder you choose. Recording carries on there.','Move Here');
 if(!picked)return false;
 let plan;
 try{plan=movePlan(session,fs.readdirSync(recordingFolder(session)),picked);}catch(e){report(e);return false;}
 if(!plan){sketch.UI.message('The recording is already in that folder.',doc);return false;}
 const old=session.folder;
 try{if(plan.container)fs.mkdirSync(plan.container);adapter.moveFolder(plan.from,plan.to);}
 catch(e){
  if(plan.container)try{fs.rmdirSync(plan.container);}catch(_){}
  report(Error('The recording couldn’t be moved: '+String(e.message||e)+' It’s still at '+recordingFolder(session)+', and recording carries on there.'));return false;
 }
 session.folder=plan.frames;
 moveFolder(settings,old,plan.frames);rememberLocation(doc,plan.frames);
 if(settings.settingForKey('lastSession')===old)settings.setSettingForKey('lastSession',plan.frames);
 settings.setSettingForKey(RECENT,destination.rememberRecent(recentFolders(),picked));
 sketch.UI.message('Recording moved to “'+path.basename(picked)+'”.',doc);
 return true;
}
// Recording across Macs. The document carries where its recording lives in a synced drive, and
// another Mac that has never seen it finds the same folder there and carries on in it.
const LOCATION='recordingLocation';
function rememberLocation(doc,folder){
 const location=destination.cloudLocation(realFolder(folder)),saved=settings.documentSettingForKey(doc,LOCATION);
 const value=location?{...location,key:documentKey(doc)}:null;
 // Written only when it changes: it is saved with the document.
 if(JSON.stringify(saved||null)!==JSON.stringify(value))settings.setDocumentSettingForKey(doc,LOCATION,value);
}
function homeFolder(){try{return String(NSHomeDirectory());}catch(_){return require('os').homedir();}}
function adoptShared(doc){
 const record=recordFor(doc);if(record&&(record.folder||record.dismissed))return false;
 const location=settings.documentSettingForKey(doc,LOCATION);
 if(!location||!location.path||location.key&&location.key!==documentKey(doc))return false;
 const candidates=destination.cloudCandidates(location,homeFolder(),folder=>fs.readdirSync(folder));
 const found=candidates.find(folder=>fs.existsSync(path.join(folder,'session.json')));
 let manifest=null;if(found){try{manifest=JSON.parse(fs.readFileSync(path.join(found,'session.json'),'utf8'));}catch(_){manifest=null;}}
 if(manifest&&(manifest.documentKey===documentKey(doc)||manifest.documentId===doc.id)){
  rememberSession(settings,{folder:found,manifest},doc.path,fileBorn(doc.path));return true;
 }
 // Not here (the drive isn't on this Mac, or hasn't synced it yet): linked anyway, so the document
 // asks to find the recording or start a separate one here, as for a moved folder.
 const expected=candidates[0]||'/'+location.drive+'/'+location.path;
 rememberSession(settings,{folder:expected,manifest:{documentKey:documentKey(doc),documentId:doc.id}},doc.path,fileBorn(doc.path));
 return true;
}
function validateSavedTarget(doc,session){
 const layer=doc.getLayerWithID(session.manifest.layerId);
 if(!layer||!layer.isFrame)throw Error('The recorded artboard is missing. Your frames are safe. Use New Recording to begin a separate session.');
}
function launch(session,restore=false){
 let fiber,recorder,token;
 try{
  const doc=getDocument(session.manifest.documentId);if(!doc)throw Error('Open the recorded document first.');
  if(recordingIn(doc))throw Error(ALREADY);
  validateSavedTarget(doc,session);const claimed=id();claim(settings,claimed,doc.id);token=claimed;bindDocument(session,doc.id,ensureDocumentKey(doc,session.manifest.documentKey));
  rememberSession(settings,session,doc.path,fileBorn(doc.path));rememberLocation(doc,session.folder);settings.setSettingForKey('lastSession',session.folder);settings.setSessionVariable(seenKey(doc),true);
  const lastChangeAt=()=>{const changes=settings.sessionVariable(CHANGED)||{};return changes[session.manifest.documentId]||0;};
  // Captures and toolbar rescans wait until the pointer has been still for a second.
  const activity=ui.activityMonitor(),idle=()=>activity.idleFor(IDLE_MS);
  // Whether the document is still open, checked at most once a second rather than every tick.
  let openAt=-Infinity,open=true;
  const stillOpen=id=>{const now=Date.now();if(now-openAt>=1000){open=adapter.documentIsOpen(id);openAt=now;}return open;};
  // The recorder itself checks right before each capture, so a capture never runs against a
  // document that has just been closed (that would end the recording in an error, not suspend it).
  fiber=asyncAPI.createFiber();recorder=createRecorder({session,...adapter,isIdle:idle,capture:target=>{const m=session.manifest;return adapter.capture(target,frameFormat(m),session.folder,m.pixelWidth?{width:m.pixelWidth,height:m.pixelHeight}:null);},lastChangeAt,notify:message=>sketch.UI.message(message,doc)});
  let timer,busyTick=false,cleaned=false,controls,published='';
  function publish(extra={}){
   const status=recorder.status(),value={token,...status,...extra},serial=JSON.stringify(value);
   if(serial!==published){setStatus(settings,token,{...value,updatedAt:Date.now()});published=serial;}
   if(controls&&!terminal.includes(status.state))controls.update(status);
  }
  function cleanup(){if(cleaned)return;cleaned=true;if(timer!==undefined)timers.clearInterval(timer);if(controls)controls.close();recorder.dispose();publish();if(!getDocument(doc.id))settings.setSessionVariable(seenKey(doc),null);}
  fiber.onCleanup(cleanup);
  async function run(){
   if(busyTick||cleaned)return;busyTick=true;
   try{
    activity.sample();
    if(session.manifest.documentId!==doc.id){bindDocument(session,doc.id,documentKey(doc));rememberSession(settings,session,doc.path,fileBorn(doc.path));}
    let reviewed=false,trashAsked=false,moveAsked=false;
    for(const request of drain(settings,token)){
     if(request.action==='suspend')continue;
     if(request.action==='follow'&&adapter.documentIsOpen(doc.id))await recorder.follow(request.target);
     if(request.action==='toggle'){if(recorder.status().state==='recording')recorder.pause();else if(adapter.documentIsOpen(doc.id))await recorder.resume();}
     if(request.action==='move'){if(!moveAsked){moveAsked=true;moveRecording(session,doc);publish();}continue;}
     if(request.action==='trash'){
      // Its own flag: a cancelled Trash must not swallow a Stop queued behind it, or the reverse.
      if(trashAsked)continue;trashAsked=true;
      let folder=session.folder;try{folder=trashTarget(session,fs.readdirSync(recordingFolder(session)));}catch(_){}
      if(!ui.confirmTrash({name:session.manifest.name,count:session.manifest.frames.length,folder:path.basename(folder)}))continue;
      // No last snapshot and no video.
      await recorder.finish({sample:false});timers.clearInterval(timer);if(controls){controls.close();controls=null;}
      settings.setSessionVariable(seenKey(doc),true);
      try{adapter.trashFolder(folder);}
      catch(_){
       // Still linked to the document, so it can be found and exported later.
       report(Error('The recording stopped, but its folder couldn’t be moved to the Trash. It’s still at '+folder+'. You can delete it in Finder.'));
       cleanup();fiber.cleanup();return;
      }
      // The document then stays quiet, like Not now: in Automatic mode a new recording would
      // otherwise start on the very next edit. And nothing points at the trashed folder any more.
      forgetFolder(settings,session.folder);rememberDismissal(settings,ensureDocumentKey(doc),doc.path,fileBorn(doc.path));
      if(settings.settingForKey('lastSession')===session.folder)settings.setSettingForKey('lastSession',null);
      cleanup();fiber.cleanup();forget(settings,token);
      sketch.UI.message('Recording moved to the Trash.',doc);return;
     }
     if(request.action==='finish'){
      // A second Stop queued by a double click is the same request: one review is enough.
      if(reviewed)continue;reviewed=true;
      // Review before the recording ends, even with one snapshot, so a stray Stop can be cancelled.
      // A last snapshot first; no other is taken while the review is open (this tick is busy), so
      // the recording isn't paused and Cancel leaves it exactly as it was.
      if(adapter.documentIsOpen(doc.id))await recorder.capture();
      if(terminal.includes(recorder.status().state))break;
      // Frames recorded on another Mac since this one loaded the recording go in the review too.
      refreshFrames(session);
      let edit;
      try{edit=review(session,{always:true});}catch(e){report(e);continue;}
      if(edit===null){const now=recorder.status().state;publish();sketch.UI.message(now==='recording'?'Still recording.':now==='paused'?'Recording still paused.':'No video made.');continue;}
      // Keep the cut even if ending the recording fails.
      if(edit)saveEdit(session,edit);
      const saved=await recorder.finish({sample:false});timers.clearInterval(timer);if(controls){controls.close();controls=null;}publish({state:'encoding'});
      try{await encode(saved,{finishing:true,reviewed:true,edit});}finally{cleanup();fiber.cleanup();}return;
     }
    }
    if(!stillOpen(doc.id)){await recorder.suspend();cleanup();fiber.cleanup();return;}
    await recorder.tick();publish();
    if(terminal.includes(recorder.status().state)){cleanup();fiber.cleanup();}
   }catch(e){report(e);cleanup();fiber.cleanup();}finally{busyTick=false;}
  }
  (restore?recorder.restore():recorder.start()).then(()=>{
   publish();if(terminal.includes(recorder.status().state)){cleanup();fiber.cleanup();return;}
   // The indicator's buttons belong to this recording, whichever document is in front.
   const ask=action=>{try{enqueue(settings,token,action);}catch(e){report(e);}};
   controls=ui.recordingIndicator({getWindow:()=>documentWindow(session.manifest.documentId),onToggle:()=>ask('toggle'),onFinish:()=>ask('finish'),onTrash:()=>ask('trash'),onMove:()=>ask('move'),onShowFolder:()=>reveal(recordingFolder(session)),isIdle:idle});publish();
   sketch.UI.message(recorder.status().state==='paused'?'Your recording is still paused.':(restore?'Continuing your recording.':'Recording started.'),doc);
   timer=timers.setInterval(run,250);
  }).catch(e=>{report(e);cleanup();fiber.cleanup();});
  return true;
 }catch(e){if(token)setStatus(settings,token,{token,state:'error',error:String(e.message||e),documentId:session.manifest.documentId,folder:session.folder,updatedAt:Date.now()});if(fiber)fiber.cleanup();report(e);return false;}
}
function recordingName(target){const doc=getDocument(target.documentId);return recordingTitle(doc&&doc.path,target.name);}
function startRecording(target,folder){
 if(liveFor(settings,target.documentId)){report(Error(ALREADY));return false;}
 try{
  const session=createSession(folder,target,{title:recordingName(target),stamp:stamp(),frameFormat:flag('losslessFrames')?'png':'jpg'});
  const result=launch(session);
  // The first folder ever used becomes the default in Settings; later picks only join the recent list.
  if(result){if(!savedRoot())settings.setSettingForKey('captureRoot',folder);settings.setSettingForKey(RECENT,destination.rememberRecent(recentFolders(),folder));}
  return result;
 }catch(e){report(e);return false;}
}
function savedRoot(){const saved=settings.settingForKey('captureRoot');return saved&&fs.existsSync(saved)?saved:null;}
// Where a new recording goes: the Record prompt's Save in menu, or for an automatic start, its
// suggested folder (the folder this document's last recording used, the folder next to the Sketch
// file, the most recent pick, then the default from Settings).
const RECENT='recentFolders';
function isFolder(folder){try{return !!folder&&fs.existsSync(folder)&&fs.statSync(folder).isDirectory();}catch(_){return false;}}
function recentFolders(){const list=settings.settingForKey(RECENT);return Array.isArray(list)?list.map(String):[];}
function realFolder(folder){try{return String(NSString.stringWithString(folder).stringByResolvingSymlinksInPath());}catch(_){return folder;}}
function whereFolder(folder){return destination.whereLabel(folder,realFolder(folder));}
function lastFolderFor(doc){const record=recordFor(doc);return record&&record.folder?destination.rootOf(record.folder):null;}
function suggestedFolder(doc){return destination.suggestion({lastForDocument:lastFolderFor(doc),documentPath:doc&&doc.path,recent:recentFolders(),defaultRoot:savedRoot(),exists:isFolder});}
function saveMenu(doc){
 const folders=destination.menuFolders({suggested:suggestedFolder(doc),recent:recentFolders(),defaultRoot:savedRoot(),exists:isFolder});
 return {folders,titles:destination.folderTitles,where:whereFolder,choose:()=>pickFolder('Choose where to save this recording. It gets its own folder inside the one you choose.')};
}
function savedInFor(session){const root=destination.rootOf(session.folder)||session.folder;return {title:path.basename(root),path:root,where:whereFolder(root)};}
// The default folder, asked for when no folder has been chosen yet (changed in Settings).
function recordingsRoot(){
 const saved=settings.settingForKey('captureRoot');
 if(savedRoot())return saved;
 const picked=pickFolder(saved?'Your time-lapse folder can’t be found. Choose where to save time-lapses. Each recording gets its own folder inside it.':'Choose where to save this recording. It gets its own folder inside the one you choose, which also becomes your default folder in Settings.');
 if(picked)settings.setSettingForKey('captureRoot',picked);
 return picked;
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
function beginNew(doc,target,automatic=false,folder=null){
 if(recordingIn(doc)||!getDocument(doc.id))return false;
 try{target=selectedTarget(doc);}catch(_){target=target||null;}
 if(!target){
  if(automatic)return false;
  target=askForTarget(doc);if(!target)return false;
 }
 folder=isFolder(folder)?folder:suggestedFolder(doc)||(automatic?null:recordingsRoot());
 if(!folder)return false;
 return startRecording(target,folder);
}
// Start Recording and New Recording from the menu ask where to save it, with the Record prompt.
function promptNew(doc){
 let target=null;try{target=selectedTarget(doc);}catch(_){target=null;}
 if(!target){target=askForTarget(doc);if(!target)return;}
 ui.offer({manual:true,name:target.name||'This document',destination:saveMenu(doc),
  getWindow:()=>documentWindow(doc.id),isAvailable:()=>!!getDocument(doc.id)&&!recordingIn(doc),isVisible:()=>visible(doc),
  onDismiss:()=>{},onAccept:(_,folder)=>{if(getDocument(doc.id)&&!recordingIn(doc))beginNew(doc,target,false,folder);}});
}
function start(){
 try{tidyNames();
  const doc=sketch.getSelectedDocument();if(!doc)throw Error('Open a document first.');
  if(recordingIn(doc))throw Error(ALREADY);
  adoptShared(doc);
  if(recoverMoved(doc,null))return;
  const session=savedFor(doc);
  if(session&&!session.manifest.finishedAt&&session.manifest.state!=='stopped'){launch(session,true);return;}
  promptNew(doc);
 }catch(e){report(e);}
}
function startNew(){try{tidyNames();const doc=sketch.getSelectedDocument();if(!doc)throw Error('Open a document first.');if(recordingIn(doc))throw Error(ALREADY);promptNew(doc);}catch(e){report(e);}}
function considerDocument(doc,event,target){
 if(!doc||recordingIn(doc)||settings.sessionVariable(seenKey(doc)))return;
 adoptShared(doc);
 const record=recordFor(doc);let session=null;
 try{session=savedFor(doc);}catch(_){}
 const action=entryAction({event,hasTarget:!!target,mode:mode(),record,manifest:session&&session.manifest});
 // A document whose offer was dismissed stays quiet; marking it seen skips this work on later edits.
 if(action==='none'){if(record&&record.dismissed&&!record.folder)settings.setSessionVariable(seenKey(doc),true);return;}
 settings.setSessionVariable(seenKey(doc),true);
 if(action==='recover'&&missingFolder(record)){try{recoverMoved(doc,target);}catch(e){report(e);}return;}
 if(action==='recover'){report(Error('This document’s recording needs attention. Its saved frames have been kept. Use Start Recording to retry, Export Time-lapse Video to choose its folder, or Start New Recording.'));return;}
 if(action==='resume'||action==='restore-paused'){launch(session,true);return;}
 // An automatic start never opens a folder picker mid-edit: without a usable folder it asks
 // with the Record offer instead, and the folder is chosen only after the person clicks Record.
 // Only once a folder has been chosen before: a first recording always asks, with the Record prompt.
 if(action==='start-new'&&(savedRoot()||recentFolders().length)&&suggestedFolder(doc)){beginNew(doc,target,true);return;}
 const resume=action==='prompt-resume';
 ui.offer({resume,name:session?session.manifest.name:(target&&target.name)||'This document',
  destination:resume?null:saveMenu(doc),savedIn:resume&&session?savedInFor(session):null,
  getWindow:()=>documentWindow(doc.id),isAvailable:()=>!!getDocument(doc.id)&&!recordingIn(doc),isVisible:()=>visible(doc),
  onDismiss:()=>{if(!resume){const key=ensureDocumentKey(doc);rememberDismissal(settings,key,doc.path,fileBorn(doc.path));settings.setSessionVariable(seenKey(doc),true);}},
  onAccept:(automatic,folder)=>{
   if(!getDocument(doc.id)||recordingIn(doc))return;
   // Clicked, so not an automatic start: a folder picker may open if no folder was ever chosen.
   const success=resume?launch(session,true):beginNew(doc,target,false,folder);
   if(success&&automatic)settings.setSettingForKey('recordingMode','auto');
  }
 });
}
function onDocumentChanged(context){
 try{
  const doc=sketch.getSelectedDocument();if(!doc)return;
  const changes=Array.from(context.actionContext||[]).map(change=>({path:String(change.fullPath()),type:Number(change.type())}));
  // This runs for every change Sketch commits, drags included, so the cheap checks come first.
  // Finding which artboard an edit touched wraps the page's layers (~10 ms); it's only done when
  // the edit is outside the recorded artboard, or when the document may still be offered.
  if(!hasArtworkChange(changes))return;
  const active=recordingIn(doc);
  if(active){
   if(!['recording','paused'].includes(active.state))return;
   settings.setSessionVariable(CHANGED,{...(settings.sessionVariable(CHANGED)||{}),[doc.id]:Date.now()});
   if(onlyTouches(doc,changes,active.layerId))return;
   const target=findEditedTarget(doc,changes);
   if(target&&target.width===active.width&&target.height===active.height)enqueue(settings,active.token,'follow',target);
   return;
  }
  if(mode()==='manual'||settings.sessionVariable(seenKey(doc)))return;
  const target=findEditedTarget(doc,changes);
  if(target)considerDocument(doc,'edit',target);
 }catch(e){console.error('Time-lapse edit handler: '+String(e.message||e));}
}
function actionDocument(context){
 const native=context&&context.actionContext&&context.actionContext.document||context&&context.document;
 if(!native)return null;try{return sketch.fromNative(native);}catch(_){return null;}
}
function onOpenDocument(context){
 tidyNames();
 const doc=actionDocument(context);if(!doc)return;
 settings.setSessionVariable(seenKey(doc),null);
 const fiber=asyncAPI.createFiber();timers.setTimeout(()=>{try{considerDocument(getDocument(doc.id),'open');}finally{fiber.cleanup();}},600);
}
function onCloseDocument(context){
 const doc=actionDocument(context);if(!doc)return;
 settings.setSessionVariable(seenKey(doc),null);
 const active=recordingIn(doc);
 if(active&&['recording','paused'].includes(active.state))enqueue(settings,active.token,'suspend');
}
// The menu's Pause / Resume and Finish act on the front document's recording.
function toggle(){
 try{const active=recordingIn(sketch.getSelectedDocument());if(!active)throw Error('This document isn’t recording. Choose Start Recording to record an artboard.');enqueue(settings,active.token,'toggle');}catch(e){report(e);}
}
function finish(){
 const doc=sketch.getSelectedDocument(),running=recordingIn(doc);
 if(running){try{enqueue(settings,running.token,'finish');}catch(e){report(e);}return;}
 // Otherwise the front document's own recording; failing that, the last recording that ended when
 // its document closed, which can still be finished from anywhere.
 const active=doc&&recordingFor(settings,doc.id)||latestEnded(settings);
 try{
  if(doc&&recoverMoved(doc,null,{finishing:true}))return;
  const session=doc&&savedFor(doc);
  // Another document is recording: Finish may have been meant for it, so ask before ending this
  // document's saved recording for good.
  if(session&&liveRecordings(settings).length&&!ui.confirmFinish({name:session.manifest.name,count:session.manifest.frames.length}))return;
  if(session){setSessionState(session,'stopped',null,{finishedAt:Date.now(),resumeState:null});settings.setSessionVariable(seenKey(doc),true);exportFolder(session.folder,{finishing:true});return;}
  if(active&&active.folder){exportFolder(active.folder,{finishing:true});return;}
  throw Error('No recording for this document. Use Export Time-lapse Video to choose one.');
 }catch(e){report(e);}
}
function status(){
 // The front document's recording first, then any others.
 const doc=sketch.getSelectedDocument(),mine=doc&&recordingFor(settings,doc.id);
 const list=[...(mine?[mine]:[]),...liveRecordings(settings).filter(s=>!mine||s.token!==mine.token)];
 if(!list.length){sketch.UI.alert('Artboard Time-lapse','No active recording. Choose Start Recording to record an artboard.');return;}
 sketch.UI.alert('Artboard Time-lapse',list.map(active=>`${active.name||'Artboard'}\n${active.state} · ${active.count||0} saved frames\n${active.folder||''}${active.error?'\n\n'+active.error:''}`).join('\n\n'));
}
function preferences(){
 try{tidyNames();
  const result=ui.settingsWindow({mode:mode(),root:settings.settingForKey('captureRoot')||null,
   deleteFrames:flag('deleteFrames'),lossless:flag('losslessFrames'),
   chooseFolder:()=>pickFolder('Choose where to save your time-lapses. Each recording gets its own folder inside it.'),
   showFolder:folder=>{if(folder&&fs.existsSync(folder))NSWorkspace.sharedWorkspace().openURL(NSURL.fileURLWithPath(folder));}});
  if(!result)return;
  if(result.root)settings.setSettingForKey('captureRoot',result.root);
  // Automatic recording needs a folder up front, so it never has to ask while you draw.
  if(result.mode==='auto'&&!savedRoot()){const picked=pickFolder('Record automatically saves into this folder. Each recording gets its own folder inside it.');if(picked)settings.setSettingForKey('captureRoot',picked);}
  settings.setSettingForKey('recordingMode',result.mode);
  settings.setSettingForKey('deleteFrames',!!result.deleteFrames);settings.setSettingForKey('losslessFrames',!!result.lossless);
  sketch.UI.message('Time-lapse settings saved.');
 }catch(e){report(e);}
}
function exportFolder(folder,options={}){let fiber;try{const session=loadSession(folder);fiber=asyncAPI.createFiber();encode(session,options).catch(report).finally(()=>fiber.cleanup());}catch(e){if(fiber)fiber.cleanup();report(e);}}
function exportSaved(){try{tidyNames();const folder=pickFolder('Choose a recording’s Frames folder (or an older session folder) containing session.json.');if(folder)exportFolder(folder);}catch(e){report(e);}}
module.exports={onDocumentChanged,onOpenDocument,onCloseDocument,start,startNew,startRecording,launch,considerDocument,toggle,finish,status,preferences,exportSaved,exportFolder};
