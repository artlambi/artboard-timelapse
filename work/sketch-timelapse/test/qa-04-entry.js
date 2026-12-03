// Live QA harness for 0.4.0 (not shipped). Drives the production command code on a
// disposable document under a separate plugin identifier and reports to a JSON log.
const sketch=require('sketch'),settings=require('sketch/settings'),timers=require('timers'),asyncAPI=require('sketch/async');
const adapter=require('../src/sketch-adapter');
const commands=require('../src/commands');
const ROOT='/Users/artlambi/Documents/Codex/2026-10-08/i-m-looking-for-a-way/work/sketch-timelapse/qa-0.4';
const FILE=ROOT+'/Timelapse QA.sketch',LOG=ROOT+'/qa-log.json';
function write(value){NSString.stringWithString(JSON.stringify(value,null,1)).writeToFile_atomically_encoding_error(LOG,true,4,null);}
function doc(){return sketch.getDocuments().find(d=>d.path&&decodeURIComponent(String(d.path))===FILE);}
function board(){const d=doc();return d&&d.getLayerWithID(settings.settingForKey('qaBoard'));}
const exportsLog=()=>settings.sessionVariable('qaExports')||[];
const originalCapture=adapter.capture;
adapter.capture=target=>{const t0=Date.now();const bytes=originalCapture(target);settings.setSessionVariable('qaExports',exportsLog().concat({at:t0,ms:Date.now()-t0}));return bytes;};
function guard(fn){return context=>{try{fn(context);}catch(e){write({error:String(e&&e.stack||e)});}};}
exports.setup=guard(()=>{
 const d=new sketch.Document();d.selectedPage.name='Time-lapse QA';
 const b=new sketch.Group.Frame({name:'Timelapse QA',parent:d.selectedPage,frame:{x:0,y:0,width:1600,height:2400},background:{enabled:true,color:'#F4F1EA'}});
 for(let i=0;i<500;i++){
  const x=(i*137)%1500,y=(i*211)%2300,s=40+(i*7)%90;
  new sketch.ShapePath({parent:b,name:'Dot '+i,shapeType:sketch.ShapePath.ShapeType.Oval,frame:{x,y,width:s,height:s},
   style:{fills:[{fillType:sketch.Style.FillType.Gradient,gradient:{gradientType:sketch.Style.GradientType.Linear,from:{x:0,y:0},to:{x:1,y:1},stops:[{position:0,color:'#737BB3'},{position:1,color:'#CB7159'}]}}],borders:[],shadows:[{color:'#00000033',x:0,y:4,blur:12,spread:0}]}});
 }
 d.selectedLayers.layers=[b];settings.setSettingForKey('qaBoard',b.id);
 d.save(FILE);write({setup:true,id:d.id,board:b.id});
});
exports.start=guard(()=>{
 settings.setSessionVariable('qaExports',[]);
 const d=doc(),b=board();d.selectedLayers.layers=[b];
 const ok=commands.startRecording({documentId:d.id,layerId:b.id,name:b.name,width:b.frame.width,height:b.frame.height},ROOT);
 write({started:ok});
});
exports.edit=guard(()=>{
 const b=board(),n=b.layers.length;
 new sketch.ShapePath({parent:b,name:'Edit '+n,shapeType:sketch.ShapePath.ShapeType.Rectangle,frame:{x:(n*53)%1400,y:(n*97)%2200,width:180,height:120},style:{fills:['#2F7D6D'],borders:[]}});
 write({edited:true,layers:b.layers.length,at:Date.now()});
});
exports.select=guard(()=>{const d=doc(),b=board();d.selectedLayers.layers=[b.layers[(Date.now()/1000|0)%b.layers.length]];write({selected:true});});
exports.jank=guard(context=>{
 const seconds=Number(context.seconds||20),fiber=asyncAPI.createFiber();let last=Date.now(),started=last,max=0,stalls=[];
 const timer=timers.setInterval(()=>{const now=Date.now(),gap=now-last;last=now;if(gap>max)max=gap;if(gap>=150)stalls.push({at:now-started,gap});
  if(now-started>=seconds*1000){timers.clearInterval(timer);write({seconds,maxGapMs:max,stalls,exports:exportsLog().filter(e=>e.at>=started)});fiber.cleanup();}},16);
});
exports.inspect=guard(()=>{
 const d=doc(),active=settings.sessionVariable('recorder');let pill=null;
 const win=d&&d.sketchObject.windowForSheet();
 if(win){const subs=win.contentView().subviews();for(let i=0;i<subs.count();i++){const v=subs.objectAtIndex(i);if(String(v.identifier())==='timelapse-indicator'){const f=v.frame(),b=v.contentView().subviews().objectAtIndex(0);pill={x:Number(f.origin.x),y:Number(f.origin.y),w:Number(f.size.width),h:Number(f.size.height),hidden:!!v.isHidden(),title:String(b.title()),contentWidth:Number(win.contentView().frame().size.width),contentHeight:Number(win.contentView().frame().size.height)};}}}
 let frames=null;try{frames=JSON.parse(String(NSString.stringWithContentsOfFile_encoding_error(active.folder+'/session.json',4,null))).frames.length;}catch(_){}
 write({active,pill,frames,exports:exportsLog(),lastChange:settings.sessionVariable('lastArtworkChange')||null,events:settings.sessionVariable('qaEvents')||[]});
});
exports.resize=guard(context=>{const win=doc().sketchObject.windowForSheet();const f=win.frame();win.setFrame_display(NSMakeRect(f.origin.x,f.origin.y,Number(context.width),f.size.height),true);write({resized:Number(context.width)});});
exports.toggle=guard(()=>{commands.toggle();write({toggled:true});});
exports.finish=guard(()=>{commands.finish();write({finishing:true});});
exports.front=guard(context=>{
 const want=context.title?String(context.title):null,docs=NSDocumentController.sharedDocumentController().documents();let win=null;
 for(let i=0;i<docs.count();i++){const d=docs.objectAtIndex(i);if(want?String(d.displayName())===want:d.fileURL()&&String(d.fileURL().path())===FILE)win=d.windowForSheet();}
 if(win)win.makeKeyAndOrderFront(null);const s=sketch.getSelectedDocument();write({front:!!win,selected:s&&s.id,qa:doc()&&doc().id});
});
exports.close=guard(()=>{const d=doc();if(d){d.save();d.close();}write({closed:!!d});});
exports.onDocumentChanged=context=>{
 const d=sketch.getSelectedDocument(),q=doc();let paths=[];try{paths=Array.from(context.actionContext||[]).slice(0,4).map(c=>String(c.fullPath()));}catch(e){paths=['ERR '+e];}
 const seen=(settings.sessionVariable('qaEvents')||[]).slice(-9);seen.push({selected:d&&d.id,qa:q&&q.id,paths});settings.setSessionVariable('qaEvents',seen);
 if(d&&q&&d.id===q.id)commands.onDocumentChanged(context);
};
exports.onCloseDocument=context=>commands.onCloseDocument(context);
