const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');
const {root,png,jpeg,target}=require('./helpers');
const {createSession,loadSession,appendFrame,saveEdit,recordingFolder}=require('../src/session');

function fixture(t){
 const values={macTag:"mac1"},metadata={};
 const alerts=[],exports=[],offers=[],prompts=[];const picker={answer:null,folder:null},ui={settings:null};
 let open=true,interval,captures=0,panels=0,selected=null;const intervals=[],others=[],indicators=[];
 const doc={id:target.documentId,path:'/design.sketch',getLayerWithID:()=>({isFrame:true})};
 const settings={sessionVariable:k=>values[k],setSessionVariable:(k,v)=>values[k]=v,
  settingForKey:k=>values[k],setSettingForKey:(k,v)=>values[k]=v,
  documentSettingForKey:(d,k)=>d===doc?metadata[k]:(d.meta||(d.meta={}))[k],setDocumentSettingForKey:(d,k,v)=>{if(d===doc)metadata[k]=v;else (d.meta||(d.meta={}))[k]=v;}};
 const sketch={getDocuments:()=>open?[doc,...others]:others,getSelectedDocument:()=>selected||(open?doc:null),fromNative:x=>x,
  UI:{message(){},alert:(_title,message)=>alerts.push(message),INPUT_TYPE:{selection:'selection'},
   getInputFromUser(message,options,callback){prompts.push({message,options});picker.answer===null?callback('cancelled'):callback(null,picker.answer(options));}}};
 const mocks={'sketch':sketch,'sketch/settings':settings,
  'sketch/async':{createFiber(){let cleanup;return {onCleanup:fn=>cleanup=fn,cleanup:()=>cleanup&&cleanup()};}},
  'timers':{setInterval:fn=>(interval=fn,intervals.push(fn),intervals.length),clearInterval:n=>{intervals[n-1]=null;}},
  './sketch-adapter':{resolveTarget:documentId=>open&&documentId===doc.id?target:(others.find(o=>o.id===documentId)||{}).target||null,
   capture(_target,format,folder,expected){(ui.captures=ui.captures||[]).push({folder,expected});assert.ok(open,'must not capture after document closure');captures++;return format==='jpg'?jpeg(ui.vary?captures:0):png(ui.vary?[captures%256,0,0,255]:undefined);},
   freeSpace:()=>5e9,moveFolder(from,to){if(ui.moveError)throw ui.moveError;fs.renameSync(from,to);},trashFolder(folder){if(ui.trashError)throw ui.trashError;ui.trashed=folder;},documentIsOpen:documentId=>open&&documentId===doc.id||others.some(o=>o.id===documentId)},
  './native-ui':{reviewWindow:options=>(ui.reviews=(ui.reviews||[]).concat(options),ui.review===undefined?{from:null,to:null,leftOut:[]}:typeof ui.review==='function'?ui.review(options):ui.review),activityMonitor:()=>({sample(){},idleFor:()=>true}),recordingIndicator:options=>(indicators.push(options),{update(){},close(){}}),confirmFinish:options=>(ui.confirmed=(ui.confirmed||[]).concat(options),ui.confirm!==false),confirmTrash:options=>(ui.trashAsked=options,ui.trash!==false),offer:options=>(offers.push(options),{close(){}}),settingsWindow:()=>ui.settings,missingRecording:options=>(ui.asked=options,ui.missing),savedBanner:options=>(ui.banners=(ui.banners||[]).concat(options),{close(){}})},
  './video':{exportVideo:async(session,options)=>{ui.videoOptions=options;if(ui.exportError)throw ui.exportError;exports.push(loadSession(session.folder).manifest);return {path:'/video.mp4'};}}};
 const filename=path.resolve(__dirname,'../src/commands.js'),requireSource=createRequire(filename),module={exports:{}};
 const context={module,exports:module.exports,require:id=>Object.hasOwn(mocks,id)?mocks[id]:requireSource(id),console,
  NSHomeDirectory:()=>ui.home||require('node:os').homedir(),NSWorkspace:{sharedWorkspace:()=>({activateFileViewerSelectingURLs:urls=>ui.revealed=urls[0]})},NSURL:{fileURLWithPath:x=>x},
  NSOpenPanel:{openPanel:()=>({setMessage(){},setPrompt(){},setCanChooseDirectories(){},setCanChooseFiles(){},setAllowsMultipleSelection(){},setCanCreateDirectories(){},
   runModal:()=>(panels++,picker.folder?1:0),URL:()=>({path:()=>picker.folder})})}};
 vm.runInNewContext(fs.readFileSync(filename,'utf8'),context,{filename});
 const commands=module.exports,session=createSession(root(t),target);
 // The newest recording, and every pending request.
 return {get latest(){const all=Object.values(values.recordingsV2||{});return all[all.length-1];},get pending(){return Object.values(values.requestsV2||{}).flat();},
  commands,session,doc,values,metadata,alerts,exports,offers,prompts,picker,ui,
  async start(){assert.equal(commands.launch(session),true);await new Promise(resolve=>setImmediate(resolve));assert.equal(typeof interval,'function');},
  close(){open=false;commands.onCloseDocument({actionContext:{document:doc}});},
  reopen(){open=true;},
  tick:()=>interval(),tickAll:()=>Promise.all(intervals.filter(Boolean).map(fn=>fn())),indicators,
  addDocument(id,docPath){const other={id,path:docPath,getLayerWithID:()=>({isFrame:true}),target:{...target,documentId:id}};others.push(other);return other;},
  select(d){selected=d;},captures:()=>captures,panels:()=>panels};
}

test('Finish queued immediately before closing is committed and exported without a closed-document capture',async t=>{
 const f=fixture(t);await f.start();f.commands.finish();f.close();await f.tick();
 const saved=loadSession(f.session.folder).manifest;
 assert.equal(saved.state,'stopped');assert.ok(saved.finishedAt);assert.equal(saved.resumeState,null);
 assert.equal(f.exports.length,1);assert.equal(f.exports[0].state,'stopped');assert.equal(f.captures(),1);
 assert.deepEqual(f.alerts,[]);assert.equal(f.pending.length,0);
});

test('Pause queued immediately before closing preserves paused intent',async t=>{
 const f=fixture(t);await f.start();f.commands.toggle();f.close();await f.tick();
 const saved=loadSession(f.session.folder).manifest;
 assert.equal(saved.state,'suspended');assert.equal(saved.resumeState,'paused');assert.equal(f.captures(),1);
 assert.equal(f.exports.length,0);assert.deepEqual(f.alerts,[]);
});

test('the running command follows a native document ID change on first save',async t=>{
 const f=fixture(t);await f.start();const identity=f.metadata.recordingIdentity;
 f.doc.id='saved-document';await f.tick();
 const saved=loadSession(f.session.folder).manifest;
 assert.equal(saved.documentId,'saved-document');assert.equal(saved.documentKey,identity);assert.equal(saved.state,'recording');
 assert.equal(f.values.documentRecordingsV1[identity].folder,f.session.folder);assert.deepEqual(f.alerts,[]);
 f.close();await f.tick();
});

test('a copied document cannot resume the original session and gets a separate recording identity',async t=>{
 const f=fixture(t);await f.start();const originalIdentity=f.metadata.recordingIdentity;
 f.close();await f.tick();
 f.doc.id='copied-document';f.doc.path='/copied-design.sketch';f.reopen();
 f.values.recordingMode='auto';f.values.captureRoot=path.dirname(f.session.folder);
 f.commands.considerDocument(f.doc,'open');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.latest.state,'suspended');assert.equal(f.captures(),1);
 assert.equal(loadSession(f.session.folder).manifest.documentId,target.documentId);
 f.commands.considerDocument(f.doc,'edit',{...target,documentId:f.doc.id});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.latest.state,'recording');assert.notEqual(f.latest.folder,f.session.folder);
 assert.notEqual(f.metadata.recordingIdentity,originalIdentity);
 assert.equal(f.values.documentRecordingsV1[originalIdentity].folder,f.session.folder);
 assert.equal(f.values.documentRecordingsV1['path:/design.sketch'].folder,f.session.folder);
 assert.equal(loadSession(f.session.folder).manifest.documentId,target.documentId);assert.deepEqual(f.alerts,[]);
 f.close();await f.tick();
});

test('reopening the same saved path restores its session after unsaved identity metadata is discarded',async t=>{
 const f=fixture(t);await f.start();const identity=f.metadata.recordingIdentity;
 f.close();await f.tick();delete f.metadata.recordingIdentity;f.doc.id='reopened-document';f.reopen();
 f.values.recordingMode='auto';f.commands.considerDocument(f.doc,'open');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.latest.state,'recording');assert.equal(f.latest.folder,f.session.folder);
 assert.equal(f.metadata.recordingIdentity,identity);
 const saved=loadSession(f.session.folder).manifest;
 assert.equal(saved.documentId,f.doc.id);assert.equal(saved.documentKey,identity);assert.equal(saved.frames.length,1);
 assert.deepEqual(f.alerts,[]);f.close();await f.tick();
});

test('Not now remains dismissed at the same saved path when identity metadata was not saved',async t=>{
 const f=fixture(t);f.commands.considerDocument(f.doc,'edit',target);
 assert.equal(f.offers.length,1);f.offers[0].onDismiss();
 assert.equal(f.values.documentRecordingsV1['path:/design.sketch'].dismissed,true);
 f.close();delete f.metadata.recordingIdentity;f.doc.id='reopened-document';f.reopen();
 f.commands.considerDocument(f.doc,'edit',{...target,documentId:f.doc.id});
 assert.equal(f.offers.length,1);assert.deepEqual(f.alerts,[]);
});

test('an idle recording keeps ticking without exporting the artboard again',async t=>{
 const f=fixture(t);await f.start();
 for(let i=0;i<40;i++)await f.tick();
 assert.equal(f.captures(),1);assert.equal(f.latest.state,'recording');assert.deepEqual(f.alerts,[]);
 f.close();await f.tick();
});

test('only artwork edits in the recorded document mark it as changed',async t=>{
 const f=fixture(t);await f.start();f.doc.pages=[{layers:[]}];
 const edit=(...paths)=>f.commands.onDocumentChanged({actionContext:paths.map(p=>({fullPath:()=>p,type:()=>1}))});
 edit('pages[0].layers[0].isSelected','pages[0].layers[0].name');
 assert.equal(f.values.lastArtworkChangeV2,undefined);
 const before=Date.now();edit('pages[0].layers[0].layers[3].style.fills[0].color');
 assert.ok(f.values.lastArtworkChangeV2[f.doc.id]>=before);
 f.close();await f.tick();
});
test('Start with nothing selected asks which artboard to record instead of refusing',async t=>{
 const f=fixture(t),page={id:'p',type:'Page',name:'Page 1'};
 const frame=(id,name)=>({id,name,isFrame:true,parent:page,frame:{width:3,height:3}});
 page.layers=[frame('frame','Header'),frame('other','Footer')];
 Object.assign(f.doc,{pages:[page],selectedPage:page,selectedLayers:{layers:[]}});
 f.commands.start();
 assert.equal(f.prompts.length,1);assert.match(f.prompts[0].message,/which artboard/i);
 assert.deepEqual(Array.from(f.prompts[0].options.possibleValues),['Footer  ·  3×3','Header  ·  3×3']);
 assert.deepEqual(f.alerts,[],'cancelling the picker is silent');assert.equal(f.latest,undefined);
 f.picker.answer=options=>options.possibleValues[1];f.picker.folder=root(t);
 f.commands.start();f.offers.at(-1).onAccept(false,null);await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(f.alerts,[]);
 const [recording]=fs.readdirSync(f.picker.folder);
 assert.match(recording,/^design — Header — \d{1,2} [A-Z][a-z]{2} \d{4} \d{2}\.\d{2}$/);
 const saved=loadSession(path.join(f.picker.folder,recording,'Frames')).manifest;
 assert.equal(saved.layerId,'frame');assert.equal(saved.frameFormat,'jpg');assert.equal(saved.layout,'recording');
 assert.equal(f.values.captureRoot,f.picker.folder);
 f.close();await f.tick();
});
test('New Recording suggests the remembered folder in the Record prompt, without a folder picker',async t=>{
 const f=fixture(t),page={id:'p',type:'Page',name:'Page 1'};
 page.layers=[{id:'frame',name:'Header',isFrame:true,parent:page,frame:{width:3,height:3}}];
 Object.assign(f.doc,{pages:[page],selectedPage:page,selectedLayers:{layers:[]}});
 f.values.captureRoot=root(t);
 f.commands.startNew();
 const offer=f.offers.at(-1);assert.equal(offer.manual,true);assert.equal(offer.destination.folders[0],f.values.captureRoot,'the remembered folder is suggested');
 offer.onAccept(false,offer.destination.folders[0]);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.panels(),0);assert.deepEqual(f.alerts,[]);assert.equal(f.latest.state,'recording');
 assert.equal(path.basename(f.latest.folder),'Frames');
 assert.equal(path.dirname(path.dirname(f.latest.folder)),f.values.captureRoot);
 assert.match(fs.readdirSync(f.latest.folder).join(','),/frame-mac1-000001\.jpg/);
 f.close();await f.tick();
});
test('a missing remembered folder asks again, and Lossless keeps PNG frames',async t=>{
 const f=fixture(t),page={id:'p',type:'Page',name:'Page 1'};
 page.layers=[{id:'frame',name:'Header',isFrame:true,parent:page,frame:{width:3,height:3}}];
 Object.assign(f.doc,{pages:[page],selectedPage:page,selectedLayers:{layers:[]}});
 f.values.captureRoot='/nowhere/time-lapses';f.values.losslessFrames=true;f.picker.folder=root(t);
 f.commands.startNew();f.offers.at(-1).onAccept(false,null);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.panels(),1);assert.equal(f.values.captureRoot,f.picker.folder);
 assert.equal(loadSession(f.latest.folder).manifest.frameFormat,'png');
 f.close();await f.tick();
});
test('Finish with Delete frames on keeps only the video and the document is not flagged for recovery',async t=>{
 const f=fixture(t),page={id:'p',type:'Page',name:'Page 1'};
 page.layers=[{id:'frame',name:'Header',isFrame:true,parent:page,frame:{width:3,height:3}}];
 Object.assign(f.doc,{pages:[page],selectedPage:page,selectedLayers:{layers:[]}});
 f.values.captureRoot=root(t);f.values.deleteFrames=true;
 f.commands.startNew();f.offers.at(-1).onAccept(false,null);await new Promise(resolve=>setImmediate(resolve));
 const frames=f.latest.folder;f.commands.finish();await f.tick();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.exports.length,1);assert.equal(fs.existsSync(frames),false);assert.equal(fs.existsSync(path.dirname(frames)),true);
 assert.equal(f.values.documentRecordingsV1['path:/design.sketch'].finished,true);
 f.values.recordingMode='ask';f.values[Object.keys(f.values).find(k=>k.startsWith('entrySeen:'))]=null;
 f.commands.considerDocument(f.doc,'open');assert.deepEqual(f.alerts,[]);
});
test('Start explains when the document has no artboards at all',t=>{
 const f=fixture(t),page={id:'p',type:'Page',name:'Page 1',layers:[]};
 Object.assign(f.doc,{pages:[page],selectedPage:page,selectedLayers:{layers:[]}});
 f.commands.start();assert.equal(f.prompts.length,0);assert.match(f.alerts[0],/no artboards/i);
});

function oneArtboard(f){
 const page={id:'p',type:'Page',name:'Page 1'};
 page.layers=[{id:'frame',name:'Header',isFrame:true,parent:page,frame:{width:3,height:3}}];
 Object.assign(f.doc,{pages:[page],selectedPage:page,selectedLayers:{layers:[]}});
}
test('Automatic mode without a saved folder asks with the Record offer instead of opening a folder picker mid-edit',async t=>{
 const f=fixture(t);oneArtboard(f);f.values.recordingMode='auto';
 f.commands.considerDocument(f.doc,'edit',{...target,layerId:'frame'});
 assert.equal(f.panels(),0,'no folder picker while drawing');assert.equal(f.latest,undefined);assert.equal(f.offers.length,1);
 f.picker.folder=root(t);f.offers[0].onAccept(false);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.panels(),1,'the folder is chosen after clicking Record');assert.equal(f.latest.state,'recording');
 f.close();await f.tick();
});
test('choosing Record automatically in Settings without a folder asks for one right away',t=>{
 const f=fixture(t);f.picker.folder=root(t);
 f.ui.settings={mode:'auto',root:null,deleteFrames:false,lossless:false};f.commands.preferences();
 assert.equal(f.panels(),1);assert.equal(f.values.captureRoot,f.picker.folder);assert.equal(f.values.recordingMode,'auto');
 f.ui.settings={mode:'auto',root:null,deleteFrames:false,lossless:false};f.commands.preferences();
 assert.equal(f.panels(),1,'not asked again once a folder is saved');
});
test('Export Time-lapse Video never deletes frames, even with Delete frames on',async t=>{
 const f=fixture(t);oneArtboard(f);f.values.captureRoot=root(t);
 f.commands.startNew();f.offers.at(-1).onAccept(false,null);await new Promise(resolve=>setImmediate(resolve));
 const frames=f.latest.folder;f.commands.finish();await f.tick();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(fs.existsSync(path.join(frames,'session.json')),true);
 f.values.deleteFrames=true;f.commands.exportFolder(frames);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.exports.length,2);assert.equal(fs.existsSync(path.join(frames,'session.json')),true);
 assert.equal(loadSession(frames).manifest.frames.length>0,true);assert.deepEqual(f.alerts,[]);
});
test('if a frame cannot be removed, session.json is kept and lists the frames that are left',async t=>{
 const f=fixture(t);oneArtboard(f);f.values.captureRoot=root(t);f.values.deleteFrames=true;
 f.commands.startNew();f.offers.at(-1).onAccept(false,null);await new Promise(resolve=>setImmediate(resolve));
 const frames=f.latest.folder,stuck=path.join(frames,'frame-mac1-000001.jpg');
 fs.rmSync(stuck);fs.mkdirSync(stuck);fs.writeFileSync(path.join(stuck,'keep'),'x');
 f.commands.finish();await f.tick();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.exports.length,1);
 const saved=JSON.parse(fs.readFileSync(path.join(frames,'frames-mac1.json'),'utf8'));assert.equal(fs.existsSync(path.join(frames,'session.json')),true);
 assert.deepEqual(saved.frames.map(frame=>frame.file),['frame-mac1-000001.jpg']);
 assert.notEqual(f.values.documentRecordingsV1['path:/design.sketch'].finished,true);
});

async function movedRecording(t){
 const f=fixture(t);oneArtboard(f);await f.start();f.close();await f.tick();
 const moved=path.join(root(t),'iCloud copy');fs.renameSync(f.session.folder,moved);f.reopen();
 return {f,moved};
}
test('Start Recording finds a moved recording folder and carries on with it',async t=>{
 const {f,moved}=await movedRecording(t);f.ui.missing='find';f.picker.folder=moved;
 f.commands.start();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(f.alerts,[]);assert.equal(f.ui.asked.allowNew,true);
 assert.equal(f.latest.state,'recording');assert.equal(f.latest.folder,moved);
 assert.equal(f.values.documentRecordingsV1['path:/design.sketch'].folder,moved);
 f.close();await f.tick();
});
test('a moved recording can be left behind to start a new one, and is not asked about again',async t=>{
 const {f}=await movedRecording(t);f.ui.missing='new';f.values.captureRoot=root(t);
 f.commands.start();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(f.alerts,[]);assert.equal(f.latest.state,'recording');assert.equal(path.basename(f.latest.folder),'Frames');
 f.close();await f.tick();
 assert.notEqual(f.values.documentRecordingsV1['path:/design.sketch'].folder,undefined);
});
test('cancelling the missing-folder question shows no raw file error',async t=>{
 const {f}=await movedRecording(t);f.ui.missing=null;
 f.commands.start();f.commands.finish();
 assert.deepEqual(f.alerts,[]);assert.equal(f.ui.asked.allowNew,false,'Finish only offers to find the folder');
});
test('choosing a folder from another document is refused with a clear message',async t=>{
 const {f}=await movedRecording(t),other=createSession(root(t),{...target,documentId:'someone-else'});
 f.ui.missing='find';f.picker.folder=other.folder;f.commands.start();
 assert.match(f.alerts[0],/different document/);
});
test('opening a document whose recording was moved asks to find it instead of reporting an error',async t=>{
 const {f,moved}=await movedRecording(t);f.ui.missing='find';f.picker.folder=moved;
 f.values[Object.keys(f.values).find(k=>k.startsWith('entrySeen:'))]=null;
 f.commands.considerDocument(f.doc,'open');await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(f.alerts,[]);assert.equal(f.latest.folder,moved);assert.equal(f.latest.state,'recording');
 f.close();await f.tick();
});

test('Finish shows the saved banner in the document window, and its arrow selects the video in Finder',async t=>{
 const f=fixture(t);f.doc.sketchObject={windowForSheet:()=>'document window'};
 const video=path.join(root(t),'Header.mp4');fs.writeFileSync(video,'mp4');
 await f.start();f.commands.finish();await f.tick();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.ui.banners.length,1);assert.equal(f.ui.banners[0].window,'document window');assert.match(f.ui.banners[0].text,/^Time-lapse saved in “.+”, with its frames\.$/);
 f.ui.banners[0].onReveal();assert.equal(f.ui.revealed,f.session.folder,'falls back to the folder when the video path is missing');
});

test('a moved recording is named by its recording folder, and choosing that folder (not Frames) relinks it',async t=>{
 const f=fixture(t);oneArtboard(f);f.values.captureRoot=root(t);
 f.commands.startNew();f.offers.at(-1).onAccept(false,null);await new Promise(resolve=>setImmediate(resolve));
 const recording=path.dirname(f.latest.folder);f.close();await f.tick();
 const moved=path.join(root(t),path.basename(recording));fs.renameSync(recording,moved);f.reopen();
 f.ui.missing='find';f.picker.folder=moved;f.commands.start();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.ui.asked.name,path.basename(recording),'names the recording, not “Frames”');
 assert.deepEqual(f.alerts,[]);assert.equal(f.latest.state,'recording');assert.equal(f.latest.folder,path.join(moved,'Frames'));
 f.close();await f.tick();
});
test('Find Folder explains when the chosen folder is not a recording',async t=>{
 const {f}=await movedRecording(t);f.ui.missing='find';f.picker.folder=root(t);
 f.commands.start();assert.match(f.alerts[0],/isn’t a time-lapse recording/);
});

test('two open documents record at the same time, each with its own controls',async t=>{
 const f=fixture(t);await f.start();
 const other=f.addDocument('second-document','/other.sketch'),second=createSession(root(t),other.target);
 assert.equal(f.commands.launch(second),true,'a second document can start while the first records');
 await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(f.alerts,[]);
 const live=()=>Object.values(f.values.recordingsV2).filter(s=>['recording','paused'].includes(s.state));
 assert.equal(live().length,2);assert.equal(f.indicators.length,2);
 // The second document's indicator pauses only its own recording.
 f.indicators[1].onToggle();await f.tickAll();
 const state=id=>live().find(s=>s.documentId===id)?.state;
 assert.equal(state(other.id),'paused');assert.equal(state(f.doc.id),'recording');
 // The menu acts on the front document.
 f.select(f.doc);f.commands.toggle();await f.tickAll();
 assert.equal(state(f.doc.id),'paused');assert.equal(state(other.id),'paused');
 // Still one recording per document.
 f.commands.start();assert.match(f.alerts.pop(),/already recording/);
 f.indicators[1].onFinish();await f.tickAll();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(state(other.id),undefined,'the second recording finished');assert.equal(state(f.doc.id),'paused');
 assert.equal(loadSession(second.folder).manifest.state,'stopped');assert.equal(f.exports.length,1);
 f.close();await f.tickAll();
});

test('Finish still exports a recording whose document was closed, from anywhere',async t=>{
 const f=fixture(t);await f.start();f.close();await f.tick();
 assert.equal(f.latest.state,'suspended');
 f.commands.finish();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(f.alerts,[]);assert.equal(f.exports.length,1);assert.equal(f.exports[0].documentId,target.documentId);
});
test('Finish asks before ending the front document\'s saved recording while another document records',async t=>{
 const f=fixture(t);await f.start();f.close();await f.tick();f.reopen();
 const other=f.addDocument('second-document','/other.sketch');
 assert.equal(f.commands.launch(createSession(root(t),other.target)),true);await new Promise(resolve=>setImmediate(resolve));
 f.select(f.doc);f.ui.confirm=false;f.commands.finish();
 assert.equal(f.ui.confirmed.length,1,'asked first');assert.equal(loadSession(f.session.folder).manifest.finishedAt,undefined,'declining keeps it resumable');
 assert.equal(f.exports.length,0);
 f.ui.confirm=true;f.commands.finish();await new Promise(resolve=>setImmediate(resolve));
 assert.ok(loadSession(f.session.folder).manifest.finishedAt);assert.equal(f.exports.length,1);
 f.close();await f.tickAll();
});

test('a new document that Sketch saved at an earlier document’s path is not given that recording',async t=>{
 const f=fixture(t);await f.start();f.close();await f.tick();
 // A different, brand-new document at the same "Untitled" path: no identity, none of its artboards.
 delete f.metadata.recordingIdentity;f.doc.id='brand-new';f.doc.getLayerWithID=()=>null;f.reopen();
 f.values.recordingMode='auto';f.commands.considerDocument(f.doc,'open');await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(f.alerts,[],'no “recorded artboard is missing” error');
 assert.notEqual(loadSession(f.session.folder).manifest.documentId,'brand-new','the old recording isn’t taken over');
});

// A real file at the document's path, so its creation date can be read.
function onDisk(t,f){const file=path.join(root(t),'Untitled 2.sketch');fs.writeFileSync(file,'x');f.doc.path=file;return file;}
const pathRecord=f=>f.values.documentRecordingsV1['path:'+f.doc.path];
test('the same file reopened without its identity keeps its recording, even if the artboard was deleted',async t=>{
 const f=fixture(t);onDisk(t,f);await f.start();assert.ok(pathRecord(f).born,'the file’s creation date is kept');
 f.close();await f.tick();delete f.metadata.recordingIdentity;f.doc.id='reopened';f.doc.getLayerWithID=()=>null;f.reopen();
 f.values.recordingMode='auto';f.commands.considerDocument(f.doc,'open');await new Promise(resolve=>setImmediate(resolve));
 assert.match(String(f.alerts),/recorded artboard is missing/,'its own recording is found and reports the missing artboard');
});
test('a different file later saved at the same path doesn’t get the recording or the dismissal',async t=>{
 const f=fixture(t);onDisk(t,f);await f.start();f.close();await f.tick();
 // The same path, a file created a minute later: the artboard IDs even match (same template).
 pathRecord(f).born-=60000;delete f.metadata.recordingIdentity;f.doc.id='other-file';f.reopen();
 f.values.recordingMode='auto';f.commands.considerDocument(f.doc,'open');await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(f.alerts,[]);assert.notEqual(loadSession(f.session.folder).manifest.documentId,'other-file');
 const g=fixture(t);onDisk(t,g);g.commands.considerDocument(g.doc,'edit',target);g.offers[0].onDismiss();
 pathRecord(g).born-=60000;delete g.metadata.recordingIdentity;g.doc.id='other-file';
 g.commands.considerDocument(g.doc,'edit',target);assert.equal(g.offers.length,2,'the new file is offered recording');
});

test('Export opens the review window first: its cuts are saved and used, and Cancel makes no video',async t=>{
 const f=fixture(t);for(let i=0;i<3;i++)appendFrame(f.session,png([i*80,0,0,255]),i);
 f.ui.review=null;f.commands.exportFolder(f.session.folder);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.ui.reviews.length,1);assert.equal(f.ui.reviews[0].frames.length,3);assert.equal(f.exports.length,0,'cancelled: no video');
 assert.equal('edit' in loadSession(f.session.folder).manifest,false);
 f.ui.review={from:'frame-000002.png',to:null,leftOut:[]};f.commands.exportFolder(f.session.folder);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.exports.length,1);assert.deepEqual(f.exports[0].edit,{from:'frame-000002.png',to:null,leftOut:[]});
 assert.deepEqual(f.ui.reviews[1].edit,undefined,'the first review saved nothing');
 f.commands.exportFolder(f.session.folder);await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(f.ui.reviews[2].edit,{from:'frame-000002.png',to:null,leftOut:[]},'the next review opens with the saved cuts');
});

test('a single snapshot skips the review, unless an earlier review left it out',async t=>{
 const f=fixture(t);appendFrame(f.session,png(),1);
 f.commands.exportFolder(f.session.folder);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.ui.reviews,undefined);assert.equal(f.exports.length,1);
 saveEdit(f.session,{from:null,to:null,leftOut:['frame-mac1-000001.png']});f.ui.review={from:null,to:null,leftOut:[]};
 f.commands.exportFolder(f.session.folder);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.ui.reviews.length,1,'opened so it can be put back');assert.equal(f.exports.length,2);
});
test('Finish cancelled in the review marks the video as owed, so the export that makes it still counts as finishing',async t=>{
 const f=fixture(t);f.values.deleteFrames=true;appendFrame(f.session,png([200,0,0,255]),0);appendFrame(f.session,png([0,200,0,255]),1);
 f.ui.review=null;f.commands.exportFolder(f.session.folder,{finishing:true});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.exports.length,0);assert.equal(loadSession(f.session.folder).manifest.videoPending,true);
 f.ui.review={from:null,to:null,leftOut:[]};f.commands.exportFolder(f.session.folder);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.exports.length,1);assert.equal(f.exports[0].videoPending,true,'the export knew it was owed');
 assert.equal('videoPending' in loadSession(f.session.folder).manifest,false,'and settled it');
});

test('Stop opens the review before the recording ends; Cancel carries on recording',async t=>{
 const f=fixture(t);f.ui.vary=true;await f.start();const before=f.captures();
 f.ui.review=null;f.commands.finish();await f.tick();
 const m=loadSession(f.session.folder).manifest;
 assert.equal(f.ui.reviews.length,1,'review shown');assert.equal(f.exports.length,0,'no video');
 assert.equal(m.state,'recording','still recording');assert.equal(m.finishedAt,undefined);assert.equal(m.videoPending,undefined);
 assert.ok(f.captures()>before,'a last snapshot before the review');
 assert.equal(f.ui.reviews[0].frames.length,2,'the review includes the last snapshot');
 // Create Video this time: ends the recording with the reviewed cut, without a second review.
 f.ui.review={from:null,to:null,leftOut:['frame-mac1-000001.jpg']};f.commands.finish();await f.tick();
 const done=loadSession(f.session.folder).manifest;
 assert.equal(f.ui.reviews.length,2);assert.equal(f.exports.length,1);assert.equal(done.state,'stopped');assert.ok(done.finishedAt);
 assert.deepEqual(done.edit.leftOut,['frame-mac1-000001.jpg']);
});
test('Cancel in the review leaves a paused recording paused',async t=>{
 const f=fixture(t);f.ui.vary=true;await f.start();
 for(let i=0;i<3;i++){f.commands.toggle();await f.tick();}
 const m=loadSession(f.session.folder).manifest;assert.equal(m.state,'paused');assert.equal(m.frames.length,2);
 f.ui.review=null;f.commands.finish();await f.tick();
 assert.equal(f.ui.reviews.length,1);assert.equal(loadSession(f.session.folder).manifest.state,'paused');assert.equal(f.exports.length,0);
});

test('Stop with a single snapshot still opens the review, so a stray click can be cancelled',async t=>{
 const f=fixture(t);await f.start();assert.equal(loadSession(f.session.folder).manifest.frames.length,1);
 f.ui.review=null;f.commands.finish();await f.tick();
 assert.equal(f.ui.reviews.length,1);assert.equal(f.exports.length,0);
 assert.equal(loadSession(f.session.folder).manifest.state,'recording');
});
test('the recording is not paused while the review is open, and a double-clicked Stop reviews once',async t=>{
 const f=fixture(t);f.ui.vary=true;await f.start();const states=[];
 f.ui.review=()=>{states.push(loadSession(f.session.folder).manifest.state);return null;};
 f.commands.finish();f.commands.finish();await f.tick();
 assert.deepEqual(states,['recording'],'one review, recording state kept on disk');
 assert.equal(loadSession(f.session.folder).manifest.state,'recording');
});
test('if the review window fails, the recording carries on',async t=>{
 const f=fixture(t);f.ui.vary=true;await f.start();
 f.ui.review=()=>{throw Error('window failed');};f.commands.finish();await f.tick();
 const m=loadSession(f.session.folder).manifest;
 assert.equal(m.state,'recording');assert.equal(m.finishedAt,undefined);assert.equal(f.exports.length,0);
 f.ui.review=undefined;f.commands.finish();await f.tick();assert.equal(f.exports.length,1,'Finish still works afterwards');
});
test('a Finish whose video fails for lack of space keeps the frames and owes the video to the next Export',async t=>{
 const f=fixture(t);f.values.deleteFrames=true;appendFrame(f.session,png([200,0,0,255]),0);appendFrame(f.session,png([0,200,0,255]),1);
 f.ui.exportError=Error('Not enough disk space to make the video: it needs about 1.2 GB and 640 MB is free. Free up some space, then use Export Time-lapse Video.');f.ui.exportError.lowSpace=true;
 f.commands.exportFolder(f.session.folder,{finishing:true});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(typeof f.ui.videoOptions.freeSpace,'function','the export is given the disk check');
 assert.deepEqual(f.alerts,[f.ui.exportError.message]);
 const saved=loadSession(f.session.folder).manifest;assert.equal(saved.videoPending,true);assert.equal(saved.frames.length,2);
 f.ui.exportError=null;f.commands.exportFolder(f.session.folder);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.exports.length,1);assert.equal(f.exports[0].videoPending,true,'the later export still counts as finishing');
});
test('a Finish whose video fails for another reason doesn’t owe it, so a later Export keeps the frames',async t=>{
 const f=fixture(t);f.values.deleteFrames=true;appendFrame(f.session,png([200,0,0,255]),0);appendFrame(f.session,png([0,200,0,255]),1);
 f.ui.exportError=Error('The video encoder is missing from the plugin.');
 f.commands.exportFolder(f.session.folder,{finishing:true});await new Promise(resolve=>setImmediate(resolve));
 assert.equal('videoPending' in loadSession(f.session.folder).manifest,false);
});
test('captures go to the recording folder and know the size its snapshots already have',async t=>{
 const f=fixture(t);f.ui.vary=true;await f.start();f.commands.toggle();await f.tick();f.commands.toggle();await f.tick();
 assert.equal(f.ui.captures[0].folder,f.session.folder);assert.equal(f.ui.captures[0].expected,null,'nothing to match yet');
 const m=loadSession(f.session.folder).manifest;
 assert.deepEqual(JSON.parse(JSON.stringify(f.ui.captures.at(-1).expected)),{width:m.pixelWidth,height:m.pixelHeight});
});
test('Trash Recording asks first; Cancel carries on recording',async t=>{
 const f=fixture(t);await f.start();f.ui.trash=false;f.indicators[0].onTrash();await f.tick();
 assert.equal(f.ui.trashAsked.count,1);assert.equal(f.ui.trashed,undefined);
 assert.equal(loadSession(f.session.folder).manifest.state,'recording');assert.equal(f.latest.state,'recording');
});
test('Trash Recording stops without a video, trashes the recording folder, and the document stays quiet',async t=>{
 const f=fixture(t);await f.start();const folder=recordingFolder(f.session);
 f.values.recordingMode='auto';f.values.captureRoot=path.dirname(folder);
 f.indicators[0].onTrash();await f.tick();
 assert.equal(f.ui.trashed,folder);assert.equal(f.exports.length,0);assert.equal(f.ui.reviews,undefined);
 assert.equal(loadSession(f.session.folder).manifest.state,'stopped');assert.deepEqual(f.alerts,[]);assert.ok(!f.values.lastSession);
 // Even after the document is reopened, an edit in Automatic mode starts nothing.
 for(const key of Object.keys(f.values))if(key.startsWith('entrySeen:'))f.values[key]=null;
 const before=Object.keys(f.values.recordingsV2||{}).length;
 f.commands.considerDocument(f.doc,'edit',target);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(Object.keys(f.values.recordingsV2||{}).length,before);assert.equal(f.offers.length,0);
});
test('if the folder can\'t go to the Trash, the recording still stops and the alert says where it is',async t=>{
 const f=fixture(t);await f.start();f.ui.trashError=Error('denied');
 f.indicators[0].onTrash();await f.tick();
 assert.equal(f.exports.length,0);assert.equal(loadSession(f.session.folder).manifest.state,'stopped');
 assert.equal(f.alerts.length,1);assert.match(f.alerts[0],/couldn’t be moved to the Trash/);assert.ok(f.alerts[0].includes(recordingFolder(f.session)));
 // The recording stays linked to the document, so it can still be found and exported.
 assert.equal(f.values.documentRecordingsV1[f.metadata.recordingIdentity].folder,f.session.folder);
});
test('after Trash Recording, Finish doesn\'t reach for the trashed folder',async t=>{
 const f=fixture(t);await f.start();f.indicators[0].onTrash();await f.tick();
 assert.ok(!Object.values(f.values.recordingsV2||{}).some(s=>s&&s.folder===f.session.folder),'the trashed recording is forgotten');
 f.commands.finish();
 assert.equal(f.alerts.length,1);assert.match(f.alerts[0],/No recording for this document/);assert.equal(f.exports.length,0);
});
test('a cancelled Trash doesn\'t swallow a Stop queued behind it',async t=>{
 const f=fixture(t);await f.start();f.ui.trash=false;f.indicators[0].onTrash();f.indicators[0].onFinish();f.ui.review=null;await f.tick();
 assert.equal((f.ui.reviews||[]).length,1);
});

test('a folder picked in the Record prompt is used, joins the recent folders, and leaves the default alone',async t=>{
 const f=fixture(t);oneArtboard(f);const fallback=root(t),project=root(t);f.values.captureRoot=fallback;
 f.commands.startNew();f.offers.at(-1).onAccept(false,project);await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(f.alerts,[]);assert.equal(path.dirname(path.dirname(f.latest.folder)),project,'saved in the picked folder');
 assert.equal(f.values.captureRoot,fallback,'the default in Settings is unchanged');assert.deepEqual(f.values.recentFolders,[project]);
 f.commands.finish();await f.tick();await new Promise(resolve=>setImmediate(resolve));
 f.commands.startNew();const offer=f.offers.at(-1);
 assert.deepEqual(offer.destination.folders,[project,fallback],'next time this document suggests where its last recording went');
});
test('Automatic mode starts in the folder this document recorded into last, without a prompt',async t=>{
 const f=fixture(t);oneArtboard(f);const project=root(t);
 f.commands.startNew();f.offers.at(-1).onAccept(false,project);await new Promise(resolve=>setImmediate(resolve));
 f.commands.finish();await f.tick();await new Promise(resolve=>setImmediate(resolve));
 const before=f.offers.length;f.values.recordingMode='auto';f.values[Object.keys(f.values).find(k=>k.startsWith('entrySeen:'))]=null;
 f.commands.considerDocument(f.doc,'edit',{...f.session.manifest,documentId:f.doc.id});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.offers.length,before,'no prompt');assert.equal(f.latest.state,'recording');
 assert.equal(path.dirname(path.dirname(f.latest.folder)),project);
});
test('Record with “Always” ticked and no folder chosen yet asks for a folder, and turns on Automatic mode',async t=>{
 const f=fixture(t);oneArtboard(f);
 f.commands.considerDocument(f.doc,'edit',{...target,layerId:'frame'});
 assert.deepEqual(f.offers[0].destination.folders,[],'nothing to suggest yet');
 f.picker.folder=root(t);f.offers[0].onAccept(true,null);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.panels(),1);assert.equal(f.latest.state,'recording');assert.equal(f.values.recordingMode,'auto');
 f.close();await f.tick();
});

// Starts a recording in its own root and returns it with that root.
async function recordingIn(t){
 const f=fixture(t);oneArtboard(f);const home=root(t);
 f.commands.startNew();f.offers.at(-1).onAccept(false,home);await new Promise(resolve=>setImmediate(resolve));
 return {f,home,recording:path.dirname(f.latest.folder)};
}
const moveTo=async(f,folder)=>{f.picker.folder=folder;f.indicators.at(-1).onMove();await f.tick();};
test('Move Recording moves the recording folder, and recording carries on in the new place',async t=>{
 const {f,recording}=await recordingIn(t);const project=root(t);
 fs.writeFileSync(path.join(recording,'Header.mp4'),'video');
 await moveTo(f,project);
 const moved=path.join(project,path.basename(recording));
 assert.deepEqual(f.alerts,[]);assert.equal(fs.existsSync(recording),false);
 assert.equal(fs.existsSync(path.join(moved,'Header.mp4')),true,'videos go with it');
 assert.equal(f.latest.folder,path.join(moved,'Frames'));
 assert.equal(f.values.documentRecordingsV1['path:/design.sketch'].folder,path.join(moved,'Frames'),'reopening the document finds it there');
 assert.equal(f.values.recentFolders[0],project);
 const before=loadSession(path.join(moved,'Frames')).manifest.frames.length;
 f.ui.vary=true;f.values.lastArtworkChangeV2={[f.doc.id]:Date.now()};
 for(let i=0;i<40&&loadSession(path.join(moved,'Frames')).manifest.frames.length===before;i++){await new Promise(r=>setTimeout(r,150));await f.tick();}
 assert.ok(loadSession(path.join(moved,'Frames')).manifest.frames.length>before,'new snapshots land in the moved folder');
 f.close();await f.tick();
});
test('Move Recording into the folder it is already in, into itself, or cancelled, changes nothing',async t=>{
 const {f,home,recording}=await recordingIn(t);const frames=f.latest.folder;
 await moveTo(f,null);assert.equal(f.latest.folder,frames);
 await moveTo(f,home);assert.equal(f.latest.folder,frames);assert.deepEqual(f.alerts,[]);
 await moveTo(f,path.join(recording,'Frames'));assert.match(f.alerts[0],/outside the recording/);
 assert.equal(f.latest.folder,frames);assert.equal(fs.existsSync(frames),true);
 f.close();await f.tick();
});
test('a failed move leaves the recording where it was, still recording',async t=>{
 const {f}=await recordingIn(t);const frames=f.latest.folder;
 f.ui.moveError=Error('The disk is full.');await moveTo(f,root(t));
 assert.match(f.alerts[0],/couldn’t be moved: The disk is full\. It’s still at/);
 assert.equal(f.latest.folder,frames);assert.equal(f.latest.state,'recording');
 f.close();await f.tick();
});

test('the other Mac finds the recording in the same synced folder through the document, and carries on there',async t=>{
 const f=fixture(t);oneArtboard(f);f.ui.home=root(t);
 const project=path.join(f.ui.home,'Library','CloudStorage','GoogleDrive-a@b.com','Shared drives','Mesh','Telegram');fs.mkdirSync(project,{recursive:true});
 f.commands.startNew();f.offers.at(-1).onAccept(false,project);await new Promise(resolve=>setImmediate(resolve));
 const frames=f.latest.folder,inDrive=path.relative(path.join(f.ui.home,'Library','CloudStorage','GoogleDrive-a@b.com'),frames);
 assert.deepEqual(JSON.parse(JSON.stringify(f.metadata.recordingLocation)),{drive:'GoogleDrive',path:inDrive,key:f.metadata.recordingIdentity},'saved with the document');
 f.close();await f.tick();
 // The other Mac: the same document, its own (empty) index, and the drive under another account name.
 delete f.values.documentRecordingsV1;f.values.recordingsV2={};
 const other=path.join(f.ui.home,'Library','CloudStorage','GoogleDrive-c@d.com');fs.renameSync(path.join(f.ui.home,'Library','CloudStorage','GoogleDrive-a@b.com'),other);
 f.values.macTag='mac2';f.reopen();f.commands.start();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(f.alerts,[]);assert.equal(f.offers.length,1,'no new-recording prompt');
 assert.equal(f.latest.state,'recording');assert.equal(f.latest.folder,path.join(other,inDrive));
 f.close();await f.tick();
});
test('when the drive or folder isn’t on this Mac, the document asks to find the recording or start a new one',async t=>{
 const f=fixture(t);oneArtboard(f);f.ui.home=root(t);f.metadata.recordingIdentity='key1';
 f.metadata.recordingLocation={drive:'GoogleDrive',path:'Shared drives/Mesh/Telegram/Rec/Frames',key:'key1'};
 f.ui.missing='new';f.values.captureRoot=root(t);f.commands.start();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.ui.asked.name,'Rec','names the recording it is looking for');
 assert.equal(f.latest.state,'recording');assert.equal(path.dirname(path.dirname(f.latest.folder)),f.values.captureRoot,'Start New records here instead');
 f.close();await f.tick();
});
