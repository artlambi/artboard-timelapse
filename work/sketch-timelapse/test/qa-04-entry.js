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
adapter.capture=(target,format)=>{const t0=Date.now();const bytes=originalCapture(target,format);settings.setSessionVariable('qaExports',exportsLog().concat({at:t0,ms:Date.now()-t0,format,bytes:bytes.length}));return bytes;};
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
 NSFileManager.defaultManager().createDirectoryAtPath_withIntermediateDirectories_attributes_error(ROOT+'/recordings',true,null,null);
 const ok=commands.startRecording({documentId:d.id,layerId:b.id,name:b.name,width:b.frame.width,height:b.frame.height},ROOT+'/recordings');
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
 const d=doc(),active=Object.values(settings.sessionVariable('recordingsV2')||{}).pop();let pill=null;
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
// Read-only: dump the view tree of the front window's toolbar band (window coordinates, top-down).
exports.views=guard(context=>{
 const d=sketch.getSelectedDocument(),win=d.sketchObject.windowForSheet(),content=win.contentView();
 const H=Number(content.frame().size.height),out=[];let visited=0;
 function walk(v,depth){
  if(++visited>3000||depth>30)return;
  const r=v.convertRect_toView(v.bounds(),null),x=Number(r.origin.x),h=Number(r.size.height),top=H-(Number(r.origin.y)+h),w=Number(r.size.width);
  if(top<Number(context.band||80)&&h<=Number(context.maxH||90)&&w<Number(context.maxW||800)){
   const layer=v.layer();out.push({d:depth,cls:String(v.className()),x:Math.round(x*10)/10,y:Math.round(top*10)/10,w:Math.round(w*10)/10,h:Math.round(h*10)/10,r:layer?Number(layer.cornerRadius()):null,hidden:!!v.isHidden()});
  }
  const subs=v.subviews();for(let i=0;i<subs.count();i++)walk(subs.objectAtIndex(i),depth+1);
 }
 walk(win.contentView().superview()||content,0);
 write({glassClass:!!NSClassFromString('NSGlassEffectView'),os:String(NSProcessInfo.processInfo().operatingSystemVersionString()),H,count:out.length,views:out.slice(0,400)});
});
// Read-only: properties of Sketch's own toolbar glass groups and a text item.
exports.glassinfo=guard(()=>{
 const win=sketch.getSelectedDocument().sketchObject.windowForSheet(),out={glass:[],buttons:[],pill:null};let visited=0;
 const safe=f=>{try{return f();}catch(e){return 'ERR '+e;}};
 function walk(v,depth){
  if(++visited>4000||depth>30)return;const cls=String(v.className());
  if(cls==='NSGlassEffectView'&&out.glass.length<3)out.glass.push({w:Number(v.frame().size.width),cornerRadius:safe(()=>Number(v.cornerRadius())),style:safe(()=>Number(v.style())),tint:safe(()=>String(v.tintColor())),content:safe(()=>String(v.contentView().className())),wantsLayer:!!v.wantsLayer(),superview:String(v.superview().className())});
  if(/ChevronButton|Item6Button/.test(cls)&&out.buttons.length<3)out.buttons.push({cls,font:safe(()=>String(v.font())),title:safe(()=>String(v.title())),tint:safe(()=>String(v.contentTintColor())),bordered:safe(()=>!!v.isBordered()),bezel:safe(()=>Number(v.bezelStyle())),r:safe(()=>v.layer()?Number(v.layer().cornerRadius()):null),bg:safe(()=>v.layer()&&v.layer().backgroundColor()?String(NSColor.colorWithCGColor(v.layer().backgroundColor())):null)});
  if(String(v.identifier())==='timelapse-indicator'){const f=v.frame();out.pill={x:Number(f.origin.x),w:Number(f.size.width),h:Number(f.size.height),cls};}
  const subs=v.subviews();for(let i=0;i<subs.count();i++)walk(subs.objectAtIndex(i),depth+1);
 }
 walk(win.contentView().superview()||win.contentView(),0);
 out.appearance=String(NSApp.effectiveAppearance().name());
 write(out);
});
// Live preview of the production pill in the front window with a fake status; unpreview removes it.
const ui=require('../src/native-ui');
exports.preview=guard(context=>{
 const win=doc().sketchObject.windowForSheet();
 const pill=ui.recordingIndicator({getWindow:()=>win,onToggle(){},onFinish(){},onShowFolder(){}});
 const state=String(context.state||'recording'),frames=Number(context.frames||5);
 pill.update({state,count:frames,name:'Preview'});
 const subs=win.contentView().subviews(),found=[];
 for(let i=0;i<subs.count();i++){const v=subs.objectAtIndex(i);if(String(v.identifier())==='timelapse-indicator'){const f=v.frame();found.push({cls:String(v.className()),x:Number(f.origin.x),y:Number(win.contentView().frame().size.height)-Number(f.origin.y)-Number(f.size.height),w:Number(f.size.width),h:Number(f.size.height),hidden:!!v.isHidden(),title:String(v.className())==='NSGlassEffectView'?String(v.contentView().subviews().objectAtIndex(2).stringValue()):null,buttons:(()=>{const k=v.contentView().subviews(),out=[];for(let j=4;j<k.count();j++){const b=k.objectAtIndex(j),f=b.frame();out.push({tip:String(b.toolTip()),x:Number(f.origin.x),y:Number(f.origin.y),w:Number(f.size.width),hidden:!!b.isHidden(),image:!!b.image()});}return out;})(),pulse:String(v.className())==='NSGlassEffectView'?(()=>{const l=v.contentView().subviews().objectAtIndex(0).layer().sublayers();if(!l||l.count()<2)return 'older pill';return {ripple:!!l.objectAtIndex(0).animationForKey('ripple'),beat:!!l.objectAtIndex(1).animationForKey('beat')};})():null});}}
 write({previewed:true,state,frames,found});
});
exports.unpreview=guard(()=>{
 const win=doc().sketchObject.windowForSheet(),subs=win.contentView().subviews(),gone=[];
 for(let i=subs.count()-1;i>=0;i--){const v=subs.objectAtIndex(i);if(String(v.identifier())==='timelapse-indicator'&&String(v.className())==='NSGlassEffectView'){const kids=v.contentView().subviews();let tip='';for(let k=0;k<kids.count();k++)tip+=String(kids.objectAtIndex(k).toolTip()||'');if(tip.indexOf('“Preview”')<0)continue;v.removeFromSuperview();gone.push(i);}}
 write({removed:gone.length});
});
// Read-only: sample the preview pill's animated layers (presentation values).
exports.probe=guard(()=>{
 const win=sketch.getSelectedDocument().sketchObject.windowForSheet(),subs=win.contentView().subviews(),out=[];
 for(let i=0;i<subs.count();i++){const v=subs.objectAtIndex(i);if(String(v.className())!=='NSGlassEffectView')continue;
  const kids=v.contentView().subviews();if(String(kids.objectAtIndex(kids.count()-1).toolTip()||'').indexOf('“Preview”')<0)continue;
  const light=kids.objectAtIndex(0),layers=light.layer().sublayers(),sample=l=>{const p=l.presentationLayer()||l;return {opacity:Number(p.opacity()),scale:Number(p.valueForKeyPath('transform.scale')),frame:String(NSStringFromRect(l.frame())),hidden:!!l.isHidden()};};
  out.push({lightFrame:String(NSStringFromRect(light.frame())),lightHidden:!!light.isHidden(),wantsLayer:!!light.wantsLayer(),count:layers?Number(layers.count()):0,halo:layers&&sample(layers.objectAtIndex(0)),core:layers&&sample(layers.objectAtIndex(1)),anims:layers?String(layers.objectAtIndex(0).animationKeys()):null});}
 write(out);
});
// Read-only: export named artboards from open documents in several formats; report size, time, determinism.
exports.formats=guard(context=>{
 const names=String(context.names||'signal visual').split('|'),dir=ROOT+'/formats',out=[];
 NSFileManager.defaultManager().createDirectoryAtPath_withIntermediateDirectories_attributes_error(dir,true,null,null);
 const variants=[['png',{formats:'png'}],['jpg90',{formats:'jpg',compression:0.9}],['jpg80',{formats:'jpg',compression:0.8}],['webp',{formats:'webp'}],['heic',{formats:'heic'}]];
 for(const name of names){
  let layer=null;for(const d of sketch.getDocuments()){for(const p of d.pages){for(const l of p.layers){if(!layer&&l.isFrame&&l.name===name)layer=l;}}}
  if(!layer){out.push({name,missing:true});continue;}
  for(const [label,opts] of variants){
   try{
    const t0=Date.now(),a=sketch.export(layer,Object.assign({output:false,scales:'1'},opts)),ms=Date.now()-t0,b=sketch.export(layer,Object.assign({output:false,scales:'1'},opts));
    const ext=opts.formats,file=dir+'/'+name.replace(/[^a-z0-9]+/gi,'-')+'-'+label+'.'+ext;
    a.toNSData().writeToFile_atomically(file,true);
    out.push({name,label,w:layer.frame.width,h:layer.frame.height,kb:Math.round(a.length/1024),ms,deterministic:a.equals(b),file});
   }catch(e){out.push({name,label,error:String(e.message||e)});}
  }
 }
 write(out);
});

// 0.5: settings values for this harness identifier, the recordings tree, and a non-modal Settings preview.
// Context values arrive as Cocoa objects; store plain JavaScript values like the Settings window does.
exports.set=guard(context=>{const out={};for(const key of Object.keys(context)){const raw=String(context[key]);const value=raw==='true'||raw==='1'?true:raw==='false'||raw==='0'?false:raw;settings.setSettingForKey(key,value);out[key]=value;}write({set:out});});
exports.tree=guard(()=>{
 const fm=NSFileManager.defaultManager(),list=dir=>{const out={};const names=fm.contentsOfDirectoryAtPath_error(dir,null)||[];for(let i=0;i<names.count();i++){const n=String(names.objectAtIndex(i)),p=dir+'/'+n,isDir=Number(fm.attributesOfItemAtPath_error(p,null).fileType()==='NSFileTypeDirectory');out[n]=String(fm.attributesOfItemAtPath_error(p,null).fileType())==='NSFileTypeDirectory'?list(p):Number(fm.attributesOfItemAtPath_error(p,null).fileSize());}return out;};
 write({captureRoot:settings.settingForKey('captureRoot'),tree:list(ROOT+'/recordings'),index:settings.settingForKey('documentRecordingsV1')});
});
let settingsPreview=null;
exports.settingspreview=guard(()=>{
 const {alert}=ui.buildSettings({mode:'ask',root:ROOT+'/recordings',deleteFrames:false,lossless:false,chooseFolder:()=>null,showFolder:()=>{}});
 alert.layout();const w=alert.window();w.setIdentifier('timelapse-settings-preview');w.center();w.orderFrontRegardless();
 settings.setSessionVariable('qaSettingsShown',true);write({shown:true,frame:String(w.frame())});
});
exports.unsettings=guard(()=>{const ws=NSApp.windows();let closed=0;for(let i=0;i<ws.count();i++){const w=ws.objectAtIndex(i);if(String(w.identifier())==='timelapse-settings-preview'){w.orderOut(null);closed++;}}write({closed});});
exports.flags=guard(()=>{const v=settings.settingForKey('deleteFrames');write({type:typeof v,value:String(v),strictTrue:v===true});});
// Register a copy of a pre-0.5.0 QA session in this harness's index and run the rename on it.
exports.legacy=guard(context=>{
 const {tidyLegacyNames}=require('../src/tidy');
 const folder=String(context.folder),index=settings.settingForKey('documentRecordingsV1')||{};
 index.legacyQA={folder,path:FILE};index['path:'+FILE+'-legacy']={folder,path:FILE};settings.setSettingForKey('documentRecordingsV1',index);
 const renamed=tidyLegacyNames(settings,{log:m=>write({log:m})});
 const after=settings.settingForKey('documentRecordingsV1');
 write({renamed,legacyQA:after.legacyQA});
});
// Press the running pill's Stop button, as a click would (shows the confirmation).
exports.stopclick=guard(()=>{
 const win=doc().sketchObject.windowForSheet(),subs=win.contentView().subviews();
 for(let i=0;i<subs.count();i++){const v=subs.objectAtIndex(i);if(String(v.identifier())!=='timelapse-indicator')continue;
  const kids=v.contentView().subviews();for(let k=0;k<kids.count();k++){const b=kids.objectAtIndex(k);if(String(b.toolTip()||'')==='Finish and create the video'){write({clicking:true});b.performClick(null);write({clicked:true});return;}}}
 write({clicked:false});
});
