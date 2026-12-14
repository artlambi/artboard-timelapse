const asyncAPI=require('sketch/async'),timers=require('timers');
// The Record / Continue prompt: a small alert-style panel centred over the document's window, with
// the question, the document's name, an "always" switch-style checkbox, and
// Not now / Record (Esc and Return once clicked into). It doesn't block editing: it hides while its document isn't in
// front and closes on its own once the document is recording or gone.
const OFFER={width:360,margin:20,titleGap:4,checkGap:14,buttonGap:20,button:{w:96,h:28},between:10,
 // The "Save in" row: a label, the folder menu, and below it where the folder lives.
 save:{gap:14,label:62,popup:22,caption:14,captionGap:3}};
function offerText({resume,name}){
 const title=resume?'Continue this recording?':'Record this exploration?';
 const quoted='“'+String(name||'This document')+'”';
 const body=resume?'Add today’s work to the time-lapse of '+quoted+'.':'Save your work on '+quoted+' as a time-lapse you can watch back.';
 return {title,body,accept:resume?'Continue':'Record',always:'Always start and continue automatically'};
}
// Centre of the document window, or of the screen when there is no window to centre on.
function centreOver(frame,size,screen){
 const box=frame||screen;
 const n=v=>Number(v);
 return {x:Math.round(n(box.origin.x)+(n(box.size.width)-n(size.width))/2),y:Math.round(n(box.origin.y)+(n(box.size.height)-n(size.height))/2)};
}
// The Save in row. A folder menu (suggested folder, recent ones, the default, then Choose…) with
// where the chosen folder lives underneath, or for a recording being continued, a line of text.
function saveIn({destination,savedIn,top,x,w,y}){
 const S=OFFER.save,views=[];
 const label=NSTextField.labelWithString(destination?'Save in':'Saved in');label.setFont(NSFont.systemFontOfSize(12));label.setTextColor(NSColor.secondaryLabelColor());
 label.setFrame(NSMakeRect(x,y(top+3,16),S.label,16));views.push(label);
 const caption=NSTextField.labelWithString('');caption.setFont(NSFont.systemFontOfSize(11));caption.setTextColor(NSColor.tertiaryLabelColor());caption.setLineBreakMode(4);
 caption.setFrame(NSMakeRect(x+S.label,y(top+S.popup+S.captionGap,S.caption),w-S.label,S.caption));views.push(caption);
 if(!destination){
  const value=NSTextField.labelWithString(String(savedIn.title||''));value.setFont(NSFont.systemFontOfSize(12));value.setLineBreakMode(5);
  value.setFrame(NSMakeRect(x+S.label,y(top+3,16),w-S.label,16));value.setToolTip(String(savedIn.path||''));views.push(value);
  caption.setStringValue(String(savedIn.where||''));
  return {views,folder:()=>null};
 }
 const folders=destination.folders.slice();let selected=0;
 const popup=NSPopUpButton.alloc().initWithFrame_pullsDown(NSMakeRect(x+S.label-3,y(top,S.popup),w-S.label+6,S.popup),false);
 try{popup.setControlSize(1);popup.setFont(NSFont.systemFontOfSize(12));}catch(_){}
 const icon=folder=>{try{const image=NSWorkspace.sharedWorkspace().iconForFile(folder);image.setSize(NSMakeSize(16,16));return image;}catch(_){return null;}};
 function rebuild(){
  popup.removeAllItems();
  const titles=destination.titles(folders);
  folders.forEach((folder,i)=>{popup.addItemWithTitle(String(titles[i]));const item=popup.lastItem();item.setToolTip(String(folder));const image=icon(folder);if(image)item.setImage(image);});
  if(folders.length)popup.menu().addItem(NSMenuItem.separatorItem());
  popup.addItemWithTitle('Choose…');
  popup.selectItemAtIndex(selected);caption.setStringValue(folders[selected]?String(destination.where(folders[selected])):'');
 }
 popup.setCOSJSTargetFunction(()=>{
  const index=Number(popup.indexOfSelectedItem());
  if(index>=0&&index<folders.length){selected=index;rebuild();return;}
  const picked=destination.choose();
  if(picked){const at=folders.indexOf(picked);if(at>=0)folders.splice(at,1);folders.unshift(picked);selected=0;}
  rebuild();
 });
 rebuild();views.push(popup);
 return {views,folder:()=>folders[selected]||null};
}
// `destination` (new recordings): {folders, titles, where(folder), choose()} for the Save in menu.
// `savedIn` (continuing): {title, where} shown as a line of text. `manual`: started from the menu, so
// there is no "always" checkbox.
function offer({resume=false,name,getWindow,isAvailable,isVisible,onAccept,onDismiss,destination=null,savedIn=null,manual=false}){
 const O=OFFER,W=O.width,M=O.margin,text=offerText({resume,name}),textX=M,textW=W-M*2;
 const fiber=asyncAPI.createFiber();let closed=false,timer,shown=false;
 const field=(value,{size=13,weight=0,secondary=false,wrap=false}={})=>{
  const f=wrap?NSTextField.wrappingLabelWithString(String(value)):NSTextField.labelWithString(String(value));
  f.setFont(weight?NSFont.systemFontOfSize_weight(size,weight):NSFont.systemFontOfSize(size));
  if(secondary)f.setTextColor(NSColor.secondaryLabelColor());
  if(wrap){f.setPreferredMaxLayoutWidth(textW);f.setMaximumNumberOfLines(3);try{f.cell().setTruncatesLastVisibleLine(true);}catch(_){}}
  return f;
 };
 const title=field(text.title,{size:15,weight:0.4}),body=field(text.body,{size:12,secondary:true,wrap:true});
 let bodyH=32;try{bodyH=Math.min(48,Math.ceil(Number(body.fittingSize().height))||32);}catch(_){}
 // A prompt opened from the menu (Start or New Recording) has no "always" checkbox.
 const always=manual?null:NSButton.alloc().initWithFrame(NSMakeRect(0,0,textW,18));
 if(always){always.setButtonType(3);always.setTitle(text.always);try{always.setControlSize(1);always.setFont(NSFont.systemFontOfSize(11));}catch(_){}}
 const S=O.save,saveRow=destination||savedIn?S.popup+S.captionGap+S.caption:0,checkRow=manual?0:18;
 // Laid out top-down; y() turns a distance from the top into AppKit's bottom-up coordinates.
 const titleTop=M+2,bodyTop=titleTop+20+O.titleGap,saveTop=bodyTop+bodyH+S.gap;
 const checkTop=saveRow?saveTop+saveRow+O.checkGap:bodyTop+bodyH+O.checkGap,buttonTop=checkTop+checkRow+(checkRow?O.buttonGap:O.buttonGap-O.checkGap);
 const H=buttonTop+O.button.h+M,y=(t,h)=>H-t-h;
 const window=NSPanel.alloc().initWithContentRect_styleMask_backing_defer(NSMakeRect(0,0,W,H),1|128|(1<<15),2,false);
 window.setTitle('Artboard Time-lapse');window.setFloatingPanel(true);window.setHidesOnDeactivate(true);window.setReleasedWhenClosed(false);
 try{window.setTitlebarAppearsTransparent(true);window.setTitleVisibility(1);window.setMovableByWindowBackground(true);
  for(const kind of [0,1,2]){const b=window.standardWindowButton(kind);if(b)b.setHidden(true);}}catch(_){}
 const content=window.contentView();
 title.setFrame(NSMakeRect(textX,y(titleTop,20),textW,20));title.setLineBreakMode(4);content.addSubview(title);
 body.setFrame(NSMakeRect(textX,y(bodyTop,bodyH),textW,bodyH));content.addSubview(body);
 if(always){always.setFrame(NSMakeRect(textX,y(checkTop,18),textW,18));content.addSubview(always);}
 const save=saveRow?saveIn({destination,savedIn,top:saveTop,x:textX,w:textW,y}):null;
 if(save)for(const view of save.views)content.addSubview(view);
 const bw=O.button.w,bh=O.button.h,by=y(buttonTop,bh);
 const make=(label,x,key,callback)=>{const b=NSButton.alloc().initWithFrame(NSMakeRect(x,by,bw,bh));b.setTitle(label);b.setBezelStyle(1);b.setKeyEquivalent(key);b.setCOSJSTargetFunction(callback);content.addSubview(b);return b;};
 function close(){if(closed)return;closed=true;if(timer!==undefined)timers.clearInterval(timer);window.orderOut(null);window.close();fiber.cleanup();}
 fiber.onCleanup(()=>{if(timer!==undefined)timers.clearInterval(timer);if(!closed){closed=true;window.orderOut(null);window.close();}});
 make('Not now',W-M-bw*2-O.between,'\u001b',()=>{close();onDismiss();});
 make(text.accept,W-M-bw,'\r',()=>{const automatic=!!always&&Number(always.state())===1,folder=save?save.folder():null;close();if(isAvailable())onAccept(automatic,folder);});
 // Centred over the document each time it (re)appears; between appearances it stays where the
 // person dragged it.
 function place(){
  let frame=null;try{const w=getWindow&&getWindow();frame=w?w.frame():null;}catch(_){frame=null;}
  let screen;try{screen=NSScreen.mainScreen().visibleFrame();}catch(_){screen={origin:{x:0,y:0},size:{width:W,height:H}};}
  const at=centreOver(frame,{width:W,height:H},screen);window.setFrameOrigin(NSMakePoint(at.x,at.y));
 }
 // A panel that hides when Sketch isn't the active app comes back only once Sketch is in front again.
 const appActive=()=>{try{return !!NSApp.isActive();}catch(_){return true;}};
 // Shown without taking keyboard focus, so typing, Esc and Return keep going to Sketch. Esc and
 // Return answer the prompt only after the person clicks into it.
 function show(){if(!shown){place();shown=true;}window.orderFrontRegardless();}
 timer=timers.setInterval(()=>{if(closed)return;if(!isAvailable()){close();return;}if(isVisible()){if(!window.isVisible()&&appActive())show();}else{window.orderOut(null);shown=false;}},500);
 show();return {close};
}
// Settings: a small window laid out like macOS System Settings. Grouped rounded sections (Recording,
// Default folder, Frames), labels on the left and controls on the right, switches for the frame
// options, and Cancel / Save at the bottom right (Esc and Return).
const MODES=[['ask','Ask before recording'],['auto','Record automatically'],['manual','Only when I start it']];
const MODE_NOTES={
 ask:'Your first edit in a document asks whether to record it.',
 auto:'Recording starts on your first edit and continues when you reopen a document.',
 manual:'Nothing starts on its own. Use Plugins › Artboard Time-lapse › Start Recording.'
};
const SETTINGS={buttonGap:8,width:480,margin:20,header:16,headerGap:6,sectionGap:18,row:44,tallRow:58,inset:14,radius:10,button:{w:88,h:28}};
function folderParts(folder,home){
 if(!folder)return {name:'Not chosen yet',where:'Chosen on your first recording.'};
 const parts=String(folder).split('/').filter(Boolean),name=parts.pop()||folder;
 let where='/'+parts.join('/');
 try{home=home||String(NSHomeDirectory());}catch(_){home=null;}
 if(home&&(where===home||where.startsWith(home+'/')))where='~'+where.slice(home.length);
 return {name,where};
}
function buildSettings({mode='ask',root=null,deleteFrames=false,lossless=false,chooseFolder,showFolder}){
 const S=SETTINGS,W=S.width,M=S.margin,boxW=W-M*2;
 // Laid out top-down; y() turns a distance from the top into AppKit's bottom-up coordinates.
 const sections=[{title:'Recording',rows:[S.row],note:true},{title:'Default folder',rows:[S.tallRow]},{title:'Frames',rows:[S.tallRow,S.tallRow]}];
 let top=M;const placed=sections.map(section=>{
  const header=top;top+=S.header+S.headerGap;const box=top;const h=section.rows.reduce((a,b)=>a+b,0);top+=h;
  let note=null;if(section.note){note=top+6;top+=6+28;}
  top+=section.note?S.sectionGap-6:S.sectionGap;return {...section,header,box,h,note};
 });
 const H=top-S.sectionGap+M+S.button.h+M;
 const y=(t,h)=>H-t-h;
 const view=NSView.alloc().initWithFrame(NSMakeRect(0,0,W,H));
 const label=(value,x,t,w,h,{size=13,weight=0,secondary=false,wrap=false}={})=>{
  const field=wrap?NSTextField.wrappingLabelWithString(String(value)):NSTextField.labelWithString(String(value));
  field.setFont(weight?NSFont.systemFontOfSize_weight(size,weight):NSFont.systemFontOfSize(size));
  if(secondary)field.setTextColor(NSColor.secondaryLabelColor());
  field.setFrame(NSMakeRect(x,y(t,h),w,h));return field;
 };
 const group=(section)=>{
  view.addSubview(label(section.title,M+2,section.header,boxW,S.header,{size:13,weight:0.3}));
  const box=NSBox.alloc().initWithFrame(NSMakeRect(M,y(section.box,section.h),boxW,section.h));
  box.setBoxType(4);box.setTitlePosition(0);box.setBorderWidth(0);box.setCornerRadius(S.radius);box.setContentViewMargins(NSMakeSize(0,0));
  let fill=null;try{fill=NSColor.quaternarySystemFillColor();}catch(_){}
  box.setFillColor(fill||NSColor.controlBackgroundColor());view.addSubview(box);
  // Rows inside the box, measured from the box's top; hairlines between rows.
  const content=box.contentView();let rowTop=0;const rows=[];
  section.rows.forEach((h,i)=>{
   if(i>0){const line=NSBox.alloc().initWithFrame(NSMakeRect(S.inset,section.h-rowTop,boxW-S.inset*2,1));line.setBoxType(2);content.addSubview(line);}
   rows.push({top:rowTop,h,at:(t,hh)=>NSMakeRect(0,section.h-rowTop-t-hh,0,hh)});rowTop+=h;
  });
  const put=(row,v,x,t,w,hh)=>{v.setFrame(NSMakeRect(x,section.h-row.top-t-hh,w,hh));content.addSubview(v);return v;};
  return {rows,put};
 };
 // Recording: the mode, and a line saying what it does.
 const rec=group(placed[0]),r0=rec.rows[0];
 const modeLabel=label('When you edit a document',0,0,0,0);rec.put(r0,modeLabel,S.inset,Math.round((S.row-17)/2),220,17);
 const popup=NSPopUpButton.alloc().initWithFrame_pullsDown(NSMakeRect(0,0,10,10),false);
 for(const [,title] of MODES)popup.addItemWithTitle(title);
 popup.selectItemAtIndex(Math.max(0,MODES.findIndex(m=>m[0]===mode)));popup.sizeToFit();
 const pw=Math.max(200,Number(popup.frame().size.width));rec.put(r0,popup,boxW-S.inset-pw+3,Math.round((S.row-25)/2),pw,25);
 const note=label('',M+2,placed[0].note,boxW-4,30,{size:11,secondary:true,wrap:true});view.addSubview(note);
 const describe=()=>note.setStringValue(MODE_NOTES[MODES[Number(popup.indexOfSelectedItem())][0]]);describe();
 popup.setCOSJSTargetFunction(describe);
 // Default folder: the folder's icon, name and location, with Show in Finder and Change….
 const save=group(placed[1]),r1=save.rows[0];let folder=root;
 const icon=NSImageView.alloc().initWithFrame(NSMakeRect(0,0,32,32));save.put(r1,icon,S.inset-2,Math.round((S.tallRow-32)/2),32,32);
 const change=NSButton.alloc().initWithFrame(NSMakeRect(0,0,10,10));change.setTitle('Change…');change.setBezelStyle(1);change.sizeToFit();
 const cw=Math.max(84,Number(change.frame().size.width));save.put(r1,change,boxW-S.inset-cw+6,Math.round((S.tallRow-28)/2),cw,28);
 const show=NSButton.alloc().initWithFrame(NSMakeRect(0,0,10,10));show.setTitle('Show in Finder');show.setBezelStyle(1);show.sizeToFit();
 const sw=Number(show.frame().size.width);save.put(r1,show,boxW-S.inset-cw+6-sw-S.buttonGap,Math.round((S.tallRow-28)/2),sw,28);
 const textX=S.inset+38,textW=boxW-textX-(S.inset+cw+sw+S.buttonGap)-4;
 const name=save.put(r1,label('',0,0,0,0,{weight:0.23}),textX,10,textW,17),where=save.put(r1,label('',0,0,0,0,{size:11,secondary:true}),textX,30,textW,15);
 name.setLineBreakMode(5);where.setLineBreakMode(5);
 const showFolderInfo=()=>{
  const parts=folderParts(folder);name.setStringValue(parts.name);where.setStringValue(parts.where);where.setToolTip(folder||'');name.setToolTip(folder||'');
  // A folder that can't be found (moved, or on a drive that isn't connected) still shows as a folder.
  try{const ws=NSWorkspace.sharedWorkspace(),there=folder&&NSFileManager.defaultManager().fileExistsAtPath(folder);icon.setImage(there?ws.iconForFile(folder):ws.iconForFileType('public.folder'));}catch(_){}
  // Without a folder there is nothing to show, so the button goes and the text takes its room.
  show.setHidden(!folder);
  const w=folder?textW:boxW-textX-(S.inset+cw)-4;
  for(const field of [name,where]){const f=field.frame();field.setFrame(NSMakeRect(f.origin.x,f.origin.y,w,f.size.height));}
 };showFolderInfo();
 change.setCOSJSTargetFunction(()=>{const picked=chooseFolder&&chooseFolder();if(picked){folder=picked;showFolderInfo();}});
 show.setCOSJSTargetFunction(()=>{if(folder&&showFolder)showFolder(folder);});
 // Frames: two switches with what each one means.
 const frames=group(placed[2]);
 const option=(row,title,detail,on)=>{
  frames.put(row,label(title,0,0,0,0),S.inset,10,boxW-S.inset*2-60,17);
  frames.put(row,label(detail,0,0,0,0,{size:11,secondary:true}),S.inset,30,boxW-S.inset*2-60,15);
  let toggle;
  try{toggle=NSSwitch.alloc().initWithFrame(NSMakeRect(0,0,38,22));}catch(_){toggle=NSButton.alloc().initWithFrame(NSMakeRect(0,0,22,22));toggle.setButtonType(3);toggle.setTitle('');}
  toggle.setState(on?1:0);frames.put(row,toggle,boxW-S.inset-38,Math.round((S.tallRow-22)/2),38,22);return toggle;
 };
 const remove=option(frames.rows[0],'Delete frames after the video is made','Each recording folder then keeps only its video.',deleteFrames);
 const png=option(frames.rows[1],'Lossless frames (PNG)','About four times larger. Applies to new recordings.',lossless);
 // Cancel and Save, bottom right.
 const bw=S.button.w,bh=S.button.h,bt=H-M-bh;
 const saveButton=NSButton.alloc().initWithFrame(NSMakeRect(W-M-bw,y(bt,bh),bw,bh));saveButton.setTitle('Save');saveButton.setBezelStyle(1);saveButton.setKeyEquivalent('\r');
 const cancel=NSButton.alloc().initWithFrame(NSMakeRect(W-M-bw*2-10,y(bt,bh),bw,bh));cancel.setTitle('Cancel');cancel.setBezelStyle(1);cancel.setKeyEquivalent('\u001b');
 view.addSubview(saveButton);view.addSubview(cancel);
 // A normal window, not a panel: a panel hides when you switch apps, which would leave Sketch
 // waiting on a dialog you can't see.
 const window=NSWindow.alloc().initWithContentRect_styleMask_backing_defer(NSMakeRect(0,0,W,H),1,2,false);
 window.setTitle('Time-lapse Settings');window.setContentView(view);window.setReleasedWhenClosed(false);
 saveButton.setCOSJSTargetFunction(()=>NSApp.stopModalWithCode(1000));cancel.setCOSJSTargetFunction(()=>NSApp.stopModalWithCode(1001));
 return {window,view,read:()=>({mode:MODES[Number(popup.indexOfSelectedItem())][0],root:folder,deleteFrames:Number(remove.state())===1,lossless:Number(png.state())===1})};
}
function settingsWindow(options){
 const {window,read}=buildSettings(options);window.center();
 try{const code=Number(NSApp.runModalForWindow(window));return code===1000?read():null;}
 finally{window.orderOut(null);window.close();}
}
// Review window, before a video is made (Finish and Export Time-lapse Video). A header with the
// recording's name and span; the snapshot at the playhead, with its position in a pill and a badge
// when it's cut; a filmstrip with a yellow trim frame (drag its handles to set the start and end,
// like QuickTime's trim bar), trimmed parts washed out, left-out snapshots red, and a playhead; step
// and Leave Out; then what the video will be, Reset, Cancel and Create Video. Click or drag on the
// strip to scrub, ← → step, I and O set the start and end, ⌫ leaves out or puts back, Return makes
// the video, Esc cancels. Returns the edit (review.js) or null.
const REVIEW={width:780,margin:20,top:18,header:54,gap:12,strip:48,overhang:5,handle:14,grab:6,row:28,divider:16,minImage:220,maxImage:500,
 button:{w:112,h:28},step:{w:34,h:28},between:8,footer:{w:96,create:120}};
// Filmstrip geometry, in the trim view's coordinates: snapshots start at `pad` (a handle's width)
// and are `unit` wide. What a press at x grabs: the start or end handle (with `grab` points of slack
// inside the frame; the nearer one when they overlap), or the strip itself to scrub.
function stripHit(x,{start,end,unit,pad,grab}){
 const left=pad+start*unit,right=pad+(end+1)*unit;
 const onStart=x>=left-pad&&x<=left+grab,onEnd=x>=right-grab&&x<=right+pad;
 if(onStart&&onEnd)return Math.abs(x-(left-pad/2))<=Math.abs(x-(right+pad/2))?'start':'end';
 return onStart?'start':onEnd?'end':'scrub';
}
const clampTo=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
// The snapshot under x, and the gap between snapshots nearest x (0 to n) for a dragged handle.
function stripIndex(x,{unit,pad,n}){return clampTo(Math.floor((x-pad)/unit),0,n-1);}
function stripBoundary(x,{unit,pad,n}){return clampTo(Math.round((x-pad)/unit),0,n);}
// A dragged handle stops at the other one: the start can't pass the end, nor the end the start.
function dragTrim(edit,which,x,geometry){
 const n=geometry.n,b=stripBoundary(x,geometry),end=edit.end===null?n-1:edit.end;
 if(which==='start'){const start=clampTo(b,0,end);return {edit:{...edit,start},at:start};}
 const last=clampTo(b-1,edit.start,n-1);return {edit:{...edit,end:last===n-1?null:last},at:last};
}
// Fine trimming: after a press-and-hold on a handle (or with Option held), each snapshot takes at
// least FINE points of pointer travel. From the point fine mode starts (anchorX, where the handle's
// edge was: anchorEdge), travel is scaled by unit/fine, so the handle doesn't jump.
const FINE={points:10,hold:0.45};
function fineX(x,{anchorX,anchorEdge,unit,fine=FINE.points}){return anchorEdge+(x-anchorX)*Math.min(1,unit/fine);}
// The trim view: AppKit sends its mouse events to an Objective-C view, so register one small class
// per plugin load and pass the events to whichever review window is open (only one at a time).
let trimClass=null,trimMouse=null;
const note=message=>{try{log('[Artboard Time-lapse] '+message);}catch(_){}};
function trimViewClass(){
 if(trimClass)return trimClass;
 const d=MOClassDescription.allocateDescriptionForClassWithName_superclass('ATLTrimStrip'+Date.now()+Math.floor(Math.random()*1e6),NSView);
 const call=(name,arg)=>{try{if(trimMouse&&trimMouse[name])trimMouse[name](arg);}catch(e){note('Trim strip '+name+' failed: '+String(e&&e.message||e));}};
 d.addInstanceMethodWithSelector_function(NSSelectorFromString('mouseDown:'),function(e){call('down',e);});
 d.addInstanceMethodWithSelector_function(NSSelectorFromString('mouseDragged:'),function(e){call('drag',e);});
 d.addInstanceMethodWithSelector_function(NSSelectorFromString('mouseUp:'),function(e){call('up',e);});
 d.addInstanceMethodWithSelector_function(NSSelectorFromString('resetCursorRects'),function(){call('cursors');});
 trimClass=d.registerClass();return trimClass;
}
// Playback ticks: an NSTimer needs an Objective-C target and selector (a JS function where a block
// is expected crashes Sketch), so register one small class per plugin load and pass its ticks on to
// whichever review window is playing.
let tickClass=null,reviewTick=null;
function tickTarget(){
 if(!tickClass){
  const d=MOClassDescription.allocateDescriptionForClassWithName_superclass('ATLReviewTicker'+Date.now()+Math.floor(Math.random()*1e6),NSObject);
  d.addInstanceMethodWithSelector_function(NSSelectorFromString('tick:'),function(){try{if(reviewTick)reviewTick();}catch(e){note('Playback tick failed: '+String(e&&e.message||e));}});
  tickClass=d.registerClass();
 }
 return tickClass.new();
}
function reviewLayout(screenHeight){
 const R=REVIEW,rest=R.top+R.header+R.gap+R.overhang*2+R.strip+R.gap+R.row+R.divider*2+R.row+R.margin;
 const image=Math.max(R.minImage,Math.min(R.maxImage,Math.floor(Number(screenHeight)-rest-80)));
 const imageTop=R.top+R.header,stripTop=imageTop+image+R.gap+R.overhang,rowTop=stripTop+R.strip+R.overhang+R.gap;
 const dividerTop=rowTop+R.row+R.divider,footTop=dividerTop+1+R.divider;
 return {width:R.width,height:footTop+R.row+R.margin,image,imageTop,stripTop,rowTop,dividerTop,footTop};
}
// Header line: "4 snapshots · 11:25 – 11:27".
function reviewSpan(frames){
 const review=require('./review'),n=frames.length,first=review.clock(frames[0]&&frames[0].capturedAt),last=review.clock(frames[n-1]&&frames[n-1].capturedAt);
 return (n===1?'1 snapshot':n+' snapshots')+(first?' · '+first+(last&&last!==first?' – '+last:''):'');
}
// A small copy of a snapshot, cropped to fill w×h like the thumbnail tile, or null if it can't be read.
// A snapshot image, or null if it can't be read. initWithContentsOfFile returns nil for an unreadable
// file, which CocoaScript then over-releases and crashes Sketch; a referenced image is checked instead.
function loadImage(file){
 try{const img=NSImage.alloc().initByReferencingFile(String(file));return img&&img.isValid()?img:null;}catch(_){return null;}
}
function thumbnail(file,w,h){
 const full=loadImage(file);if(!full)return null;
 const sw=Number(full.size().width),sh=Number(full.size().height);if(!(sw>0&&sh>0))return null;
 const want=w/h,cw=sw/sh>want?sh*want:sw,ch=sw/sh>want?sh:sw/want;
 const small=NSImage.alloc().initWithSize(NSMakeSize(w,h));small.lockFocus();
 try{full.drawInRect_fromRect_operation_fraction(NSMakeRect(0,0,w,h),NSMakeRect((sw-cw)/2,(sh-ch)/2,cw,ch),2,1);}finally{small.unlockFocus();}
 return small;
}
function buildReview({name,folder,frames,edit:initial}){
 const review=require('./review');
 const R=REVIEW,M=R.margin,n=frames.length;
 let screenH=900;try{screenH=Number(NSScreen.mainScreen().visibleFrame().size.height);}catch(_){}
 const L=reviewLayout(screenH),W=L.width,H=L.height,y=(t,h)=>H-t-h,innerW=W-M*2;
 let edit=review.normalEdit(initial,frames),at=0;
 const view=NSView.alloc().initWithFrame(NSMakeRect(0,0,W,H));
 const text=(value,{size=13,weight=0,secondary=false,colour=null,align=0}={})=>{const f=NSTextField.labelWithString(String(value));f.setFont(weight?NSFont.systemFontOfSize_weight(size,weight):NSFont.systemFontOfSize(size));if(secondary)f.setTextColor(NSColor.secondaryLabelColor());if(colour)f.setTextColor(colour);f.setAlignment(align);f.setLineBreakMode(4);return f;};
 const put=(v,x,top,w,h,parent=view,ph=H)=>{v.setFrame(NSMakeRect(x,ph-top-h,w,h));parent.addSubview(v);return v;};
 const cg=c=>c.CGColor();
 // Header.
 put(text(name||'Recording',{size:15,weight:0.4}),M,R.top,innerW,20);
 put(text(reviewSpan(frames)+' · Drag the yellow handles to trim, or leave out single snapshots. Your snapshots stay in the folder.',{size:12,secondary:true}),M,R.top+22,innerW,16);
 // The snapshot on a soft backdrop, with a position pill (bottom) and a cut badge (top left).
 const stage=NSView.alloc().initWithFrame(NSMakeRect(0,0,innerW,L.image));stage.setWantsLayer(true);
 try{stage.layer().setBackgroundColor(cg(NSColor.quaternaryLabelColor()));stage.layer().setCornerRadius(10);stage.layer().setMasksToBounds(true);}catch(_){}
 put(stage,M,L.imageTop,innerW,L.image);
 const image=NSImageView.alloc().initWithFrame(NSMakeRect(0,0,innerW,L.image));image.setImageScaling(3);image.setImageFrameStyle(0);
 put(image,0,10,innerW,L.image-20,stage,L.image);
 const pill=(colour)=>{const v=NSView.alloc().initWithFrame(NSMakeRect(0,0,10,22));v.setWantsLayer(true);try{v.layer().setBackgroundColor(cg(colour));v.layer().setCornerRadius(11);}catch(_){}const t=text('',{size:11,weight:0.3,colour:NSColor.whiteColor()});v.addSubview(t);return {v,t};};
 const where=pill(NSColor.blackColor().colorWithAlphaComponent(0.6)),badge=pill(NSColor.systemRedColor());
 stage.addSubview(where.v);stage.addSubview(badge.v);
 const fit=(p,value,x,top,centre=false)=>{p.t.setStringValue(value);const w=Math.ceil(Number(p.t.fittingSize().width))+20;p.v.setFrame(NSMakeRect(centre?Math.round((innerW-w)/2):x,L.image-top-22,w,22));p.t.setFrame(NSMakeRect(10,3,w-20,15));};
 // Filmstrip: thumbnails inset by a handle's width each side, so the handles fit at the very ends.
 const P=R.handle,trimX=M,trimW=innerW,stripW=innerW-P*2,unit=stripW/Math.max(n,1),TH=R.strip+R.overhang*2;
 const geometry={unit,pad:P,n,grab:R.grab};
 const strip=NSView.alloc().initWithFrame(NSMakeRect(0,0,stripW,R.strip));strip.setWantsLayer(true);
 try{strip.layer().setMasksToBounds(true);strip.layer().setBackgroundColor(cg(NSColor.quaternaryLabelColor()));}catch(_){}
 put(strip,trimX+P,L.stripTop,stripW,R.strip);
 let aspect=1;try{const first=loadImage(folder+'/'+frames[0].file);if(first)aspect=Number(first.size().width)/Number(first.size().height)||1;}catch(_){}
 const tileW=Math.max(24,Math.round(R.strip*aspect)),tiles=Math.ceil(stripW/tileW),thumbs={};
 for(let k=0;k<tiles;k++){
  const i=Math.min(n-1,Math.floor((k*tileW+tileW/2)/stripW*n)),tile=CALayer.layer();
  tile.setFrame(NSMakeRect(k*tileW,0,tileW,R.strip));tile.setContentsGravity('resizeAspectFill');tile.setMasksToBounds(true);
  if(!(i in thumbs))thumbs[i]=thumbnail(folder+'/'+frames[i].file,tileW*2,R.strip*2);
  if(thumbs[i])tile.setContents(thumbs[i]);
  strip.layer().addSublayer(tile);
 }
 const cuts=CALayer.layer();cuts.setFrame(NSMakeRect(0,0,stripW,R.strip));strip.layer().addSublayer(cuts);
 // The trim view on top: the yellow frame and its handles, red ticks for left-out snapshots, the playhead.
 // If the view class can't be made, the frame still draws, and an invisible slider over it scrubs instead
 // (I and O still trim).
 let over,handles=true;try{over=trimViewClass().alloc().initWithFrame(NSMakeRect(0,0,trimW,TH));}
 catch(e){handles=false;note('Trim handles unavailable: '+String(e&&e.message||e));over=NSView.alloc().initWithFrame(NSMakeRect(0,0,trimW,TH));}
 over.setWantsLayer(true);put(over,trimX,L.stripTop-R.overhang,trimW,TH);
 over.setToolTip('Drag the yellow handles to trim (I and O set the start and end here)');
 const yellow=NSColor.systemYellowColor(),layer=()=>{const l=CALayer.layer();over.layer().addSublayer(l);return l;};
 const top=layer(),bottom=layer(),leftHandle=layer(),rightHandle=layer();
 for(const l of [top,bottom,leftHandle,rightHandle])l.setBackgroundColor(cg(yellow));
 // Rounded outer corners only (min-x corners on the left handle, max-x on the right).
 for(const [l,corners] of [[leftHandle,1|4],[rightHandle,2|8]]){l.setCornerRadius(6);try{l.setMaskedCorners(corners);}catch(_){}}
 // Two grip lines in each handle, like ‖.
 const grips=[leftHandle,rightHandle].map(h=>[-2.5,1].map(dx=>{const g=CALayer.layer();g.setBackgroundColor(cg(NSColor.blackColor().colorWithAlphaComponent(0.55)));g.setCornerRadius(0.75);g.setFrame(NSMakeRect(P/2+dx,TH*0.3,1.5,TH*0.4));h.addSublayer(g);return g;}));
 const ticks=layer();ticks.setFrame(NSMakeRect(0,0,trimW,TH));
 const head=layer();head.setBackgroundColor(cg(NSColor.whiteColor()));head.setCornerRadius(1.5);
 head.setShadowColor(cg(NSColor.blackColor()));head.setShadowOpacity(0.5);head.setShadowRadius(1.5);head.setShadowOffset(NSMakeSize(0,0));
 const bounds=()=>{const end=edit.end===null?n-1:edit.end;return {left:P+edit.start*unit,right:P+(end+1)*unit};};
 // The cuts, ticks and trim frame change only with the edit (each change makes a new edit object),
 // so playback, stepping and scrubbing move just the playhead.
 let drawnEdit=null;
 function drawStrip(){
  CATransaction.begin();CATransaction.setDisableActions(true);
  head.setFrame(NSMakeRect(P+Math.round((at+0.5)*unit)-1.5,0,3,TH));
  CATransaction.commit();
  if(edit===drawnEdit)return;
  drawnEdit=edit;
  cuts.setSublayers(null);
  for(const run of review.runs(frames,edit)){
   if(run.kind==='kept')continue;
   const part=CALayer.layer(),w=Math.max((run.to-run.from+1)*unit,run.kind==='out'?3:0);
   part.setFrame(NSMakeRect(run.from*unit,0,w,R.strip));
   // Trimmed ends are washed out, as in QuickTime; left-out snapshots tinted red.
   part.setBackgroundColor(cg(run.kind==='out'?NSColor.systemRedColor().colorWithAlphaComponent(0.6):NSColor.windowBackgroundColor().colorWithAlphaComponent(0.7)));
   cuts.addSublayer(part);
  }
  ticks.setSublayers(null);
  edit.leftOut.forEach(file=>{const i=frames.findIndex(f=>f.file===file);if(i<0)return;
   for(const y of [0,R.strip+R.overhang+1]){const t=CALayer.layer();t.setFrame(NSMakeRect(P+Math.round((i+0.5)*unit)-1.5,y,3,R.overhang-1));t.setCornerRadius(1);t.setBackgroundColor(cg(NSColor.systemRedColor()));ticks.addSublayer(t);}});
  const {left,right}=bounds();
  CATransaction.begin();CATransaction.setDisableActions(true);
  top.setFrame(NSMakeRect(left,R.overhang+R.strip,right-left,R.overhang));bottom.setFrame(NSMakeRect(left,0,right-left,R.overhang));
  leftHandle.setFrame(NSMakeRect(left-P,0,P,TH));rightHandle.setFrame(NSMakeRect(right,0,P,TH));
  CATransaction.commit();
  try{over.window()&&over.window().invalidateCursorRectsForView(over);}catch(_){}
 }
 // Pressing a handle drags it; pressing anywhere else on the strip scrubs.
 let dragging=null;const pointX=e=>Number(over.convertPoint_fromView(e.locationInWindow(),null).x);
 const pointer=x=>{
  if(dragging==='scrub'){show(stripIndex(x,geometry));return;}
  x+=grabOffset;const next=dragTrim(edit,dragging,fine?fineX(x,{...fine,unit}):x,geometry);edit=next.edit;show(next.at);
 };
 // Fine mode starts when a handle is held for FINE.hold seconds before it moves, or Option is down.
 // Only a hold before the handle moves counts, so pausing mid-drag doesn't slow it down.
 let fine=null,downT=0,downX=0,moved=false,grabOffset=0;
 const setFine=(on,x)=>{
  if(on&&!fine){const {left,right}=bounds();fine={anchorX:x,anchorEdge:dragging==='start'?left:right};}
  if(!on)fine=null;
  for(const h of [leftHandle,rightHandle])h.setBackgroundColor(cg(fine?NSColor.systemOrangeColor():yellow));
 };
 const mouse={
  down:e=>{const x=pointX(e),end=edit.end===null?n-1:edit.end;dragging=n>1?stripHit(x,{...geometry,start:edit.start,end}):'scrub';
   // Keep the handle where it was grabbed relative to the pointer, so pressing it doesn't move it.
   grabOffset=dragging==='scrub'?0:(dragging==='start'?bounds().left:bounds().right)-x;
   downT=Number(e.timestamp());downX=x;moved=false;if(dragging==='scrub')pointer(x);},
  drag:e=>{
   if(!dragging)return;const x=pointX(e),t=Number(e.timestamp());
   if(dragging!=='scrub'){
    const option=(Number(e.modifierFlags())&(1<<19))!==0;
    if(!fine&&(option||(!moved&&t-downT>=FINE.hold)))setFine(true,(moved?x:downX)+grabOffset);
    if(Math.abs(x-downX)>=1)moved=true;
   }
   pointer(x);
  },
  up:()=>{dragging=null;grabOffset=0;setFine(false);},
  cursors:()=>{const {left,right}=bounds(),c=NSCursor.resizeLeftRightCursor();over.addCursorRect_cursor(NSMakeRect(left-P,0,P+R.grab,TH),c);over.addCursorRect_cursor(NSMakeRect(right-R.grab,0,P+R.grab,TH),c);},
 };
 // Under the strip: step on the left, Leave Out on the right.
 // None of the buttons takes keyboard focus: each has its own key (Reset is a click away), and a
 // focused button would take Space for itself under Full Keyboard Access instead of Play.
 const button=(title,x,top,w,key,action,{icon=null,tip=null,label=true}={})=>{
  const b=NSButton.alloc().initWithFrame(NSMakeRect(0,0,w,R.button.h));b.setBezelStyle(1);b.setTitle(label||!icon?title:'');
  try{b.setRefusesFirstResponder(true);}catch(_){}
  if(icon){b.setImage(icon);b.setImagePosition(label?2:1);}
  if(key)b.setKeyEquivalent(key);if(tip)b.setToolTip(tip);b.setCOSJSTargetFunction(action);return put(b,x,top,w,R.button.h);
 };
 const glyph=(name,description)=>symbol(name,description,{size:12,weight:0.3});
 const right=W-M,bw=R.button.w,sw=R.step.w,gap=R.between;
 // Stepping, scrubbing or dragging a handle stops playback and shows that snapshot.
 const show=i=>{stop();at=clampTo(i,0,n-1);update();};
 // Play (Space) previews the video: kept snapshots only, at its frame rate, from the one on screen.
 // The timer runs in the common modes, so it ticks inside the window's modal session.
 let timer=null,playButton=null;
 const playing=()=>timer!==null;
 function setPlayIcon(){if(!playButton)return;try{playButton.setImage(glyph(playing()?'pause.fill':'play.fill',playing()?'Pause':'Play'));playButton.setToolTip((playing()?'Pause':'Play the video')+' (Space)');}catch(_){}}
 function stop(){if(timer){try{timer.invalidate();}catch(_){}timer=null;}reviewTick=null;setPlayIcon();}
 function play(){
  const from=review.playFrom(frames,edit,at);if(from===null)return;
  at=from;update();
  // Ticks twice a frame; each shows the snapshot the clock says is due, skipping any it missed.
  const startedAt=Date.now();let shownSteps=0;
  reviewTick=()=>{
   const due=Math.floor((Date.now()-startedAt)/1000/review.PLAY_INTERVAL);if(due<=shownSteps)return;
   const step=review.playAdvance(frames,edit,at,due-shownSteps);shownSteps=due;
   if(step.at!==at){at=step.at;update();}
   if(step.ended)stop();
  };
  try{
   timer=NSTimer.timerWithTimeInterval_target_selector_userInfo_repeats(review.PLAY_INTERVAL/2,tickTarget(),NSSelectorFromString('tick:'),null,true);
   NSRunLoop.currentRunLoop().addTimer_forMode(timer,NSRunLoopCommonModes);
  }catch(e){timer=null;reviewTick=null;note('Playback unavailable: '+String(e&&e.message||e));}
  setPlayIcon();
 }
 if(!handles&&n>1){
  const slider=NSSlider.alloc().initWithFrame(NSMakeRect(0,0,trimW,TH));slider.setMinValue(0);slider.setMaxValue(n-1);slider.setContinuous(true);
  slider.setRefusesFirstResponder(true);slider.setAlphaValue(0.011);put(slider,trimX,L.stripTop-R.overhang,trimW,TH);
  slider.setCOSJSTargetFunction(()=>{const i=Math.round(Number(slider.doubleValue()));if(i!==at)show(i);});
 }
 button('Previous',M,L.rowTop,sw,String.fromCharCode(0xF702),()=>show(at-1),{icon:glyph('chevron.left','Previous snapshot'),label:false,tip:'Previous snapshot (←)'});
 playButton=button('Play',M+sw+4,L.rowTop,sw,' ',()=>playing()?stop():play(),{icon:glyph('play.fill','Play'),label:false,tip:'Play the video (Space)'});
 button('Next',M+(sw+4)*2,L.rowTop,sw,String.fromCharCode(0xF703),()=>show(at+1),{icon:glyph('chevron.right','Next snapshot'),label:false,tip:'Next snapshot (→)'});
 const leaveButton=button('Leave Out',right-bw,L.rowTop,bw,'\b',()=>{
  // A trimmed snapshot is put back by moving the start or end to it; a kept one is left out on its own.
  // Playback pauses first, so it's the snapshot on screen, not one a few frames later.
  stop();
  const kind=review.kindOf(frames,edit,at);
  if(kind==='trimmed')edit=at<edit.start?review.startAt(edit,at):review.endAt(edit,at,n);else edit=review.toggle(edit,frames[at].file);
  update();
 },{icon:glyph('eye.slash','Leave out'),tip:'Leave this snapshot out of the video, or put it back (⌫)'});
 // I and O set the start and end at the playhead, as in video editors: invisible buttons for the keys.
 for(const [key,set] of [['i',()=>review.startAt(edit,at)],['o',()=>review.endAt(edit,at,n)]]){
  const b=button(key,0,0,1,key,()=>{stop();edit=set();update();});try{b.setTransparent(true);}catch(_){}
 }
 // A hairline, then what the video will be, Reset, Cancel and Create Video.
 const line=NSBox.alloc().initWithFrame(NSMakeRect(0,0,W,1));line.setBoxType(2);put(line,0,L.dividerTop,W,1);
 const F=R.footer;
 const create=button('Create Video',right-F.create,L.footTop,F.create,'\r',()=>NSApp.stopModalWithCode(1000));
 button('Cancel',right-F.create-gap-F.w,L.footTop,F.w,'\u001b',()=>NSApp.stopModalWithCode(1001));
 const reset=button('Reset',right-F.create-gap*2-F.w*2,L.footTop,F.w,null,()=>{edit=review.normalEdit(null,frames);update();},{tip:'Keep every snapshot'});
 const total=put(text('',{size:13}),M,L.footTop+5,innerW-F.create-F.w*2-gap*2-24,17);
 let shown=-1;
 function update(){
  const kind=review.kindOf(frames,edit,at);
  if(shown!==at){shown=at;image.setImage(loadImage(folder+'/'+frames[at].file));}
  image.setAlphaValue(kind==='kept'?1:0.4);
  const time=review.clock(frames[at]&&frames[at].capturedAt);
  fit(where,(at+1)+' of '+n+(time?' · '+time:''),0,L.image-12-22,true);
  badge.v.setHidden(kind==='kept');
  if(kind!=='kept'){try{badge.v.layer().setBackgroundColor(cg(kind==='out'?NSColor.systemRedColor():NSColor.darkGrayColor()));}catch(_){}fit(badge,kind==='out'?'Left out':'Trimmed',12,12);}
  leaveButton.setTitle(kind==='kept'?'Leave Out':'Put Back');
  try{leaveButton.setImage(glyph(kind==='kept'?'eye.slash':'eye',kind==='kept'?'Leave out':'Put back'));}catch(_){}
  const sum=review.summary(frames,edit);total.setStringValue(sum.text);create.setEnabled(sum.kept>0);reset.setEnabled(review.isEdited(edit));
  drawStrip();
 }
 update();trimMouse=mouse;
 // No title bar to speak of: the header inside says what this is. Esc and Cancel close it.
 const window=NSWindow.alloc().initWithContentRect_styleMask_backing_defer(NSMakeRect(0,0,W,H),1|(1<<15),2,false);
 window.setTitle('Review Time-lapse');window.setContentView(view);window.setReleasedWhenClosed(false);
 try{window.setTitlebarAppearsTransparent(true);window.setTitleVisibility(1);for(const kind of [0,1,2]){const b=window.standardWindowButton(kind);if(b)b.setHidden(true);}}catch(_){}
 return {window,view,read:()=>review.stored(edit,frames),show,play,stop,playing};
}
function reviewWindow(options){
 const {window,read,stop}=buildReview(options);window.center();
 try{const code=Number(NSApp.runModalForWindow(window));return code===1000?read():null;}
 finally{stop();window.orderOut(null);window.close();}
}
// Recording indicator, inside the recorded document's own window in the widest empty stretch of
// Sketch's toolbar row (Sketch draws its toolbar in SwiftUI without an NSToolbar, so free space is
// found through the window's accessibility tree). Two glass groups, like Sketch's own tool groups:
// a round one holding the recording light (click it for a menu with Pause/Finish/Folder), then a
// capsule with Pause/Resume, Stop and the frame count ("120f"), split by etched dividers.
// Glass geometry matches Sketch 2026.4's toolbar: NSGlassEffectView, 36 pt tall, 8 pt from the top,
// corner radius 18, groups 8 pt apart. The rest follows the user's Sketch mockup.
const PILL={top:8,height:36,radius:18,symbol:12};
const INDICATOR={gap:8,light:36,inset:4,button:{w:32,h:28},divider:{w:2,h:16},textGap:5,textRight:13,fieldPad:2,dot:8,icon:14,ink:0.7,kern:1,font:13,weight:0.23};
// The light's pulse: the dot beats slightly while a soft halo grows from its edge and fades, once per
// period (after LottieFiles' "Dot recording light red"). Still while paused and with Reduce Motion.
const LIGHT={period:1.6,halo:{from:1,to:3,fade:{values:[0.5,0.4,0],keyTimes:[0,0.45,1]}},beat:{values:[1,1.15,1,1],keyTimes:[0,0.15,0.4,1]}};
// Narrower fallbacks: the light and a capsule with just Pause and Stop, then the light alone.
const PILL_TOP=PILL.top,PILL_HEIGHT=PILL.height,ROW_BOTTOM=52,LEFT_RESERVED=90,RIGHT_RESERVED=8,GAP_PADDING=12,RESCAN_MS=10000;
// Where the pill goes. Sketch's toolbar is contextual (selecting layers adds tool groups), so the
// pill must not follow the free gap around: it starts at the window centre, stays put while its
// spot is clear (keeping its left edge as the frame count grows), and when it does have to move,
// it takes the nearest clear spot. Sizes fall back from full, to compact (no count), to the light
// alone, then to hidden.
function placePill({items,width,full,compact=indicatorWidth('compact',0),dot=INDICATOR.light,left=LEFT_RESERVED,right=RIGHT_RESERVED,pad=GAP_PADDING,prefer=null}){
 const spans=items.filter(i=>i.w>0&&i.x+i.w>left&&i.x<width-right).map(i=>[i.x,i.x+i.w]).sort((a,b)=>a[0]-b[0]);
 const gaps=[];let cursor=left;
 for(const [from,to] of spans){if(from>cursor)gaps.push([cursor,from]);cursor=Math.max(cursor,to);}
 if(width-right>cursor)gaps.push([cursor,width-right]);
 const clear=(x,size)=>gaps.some(g=>x-pad>=g[0]&&x+size+pad<=g[1]);
 for(const [mode,size] of [['full',full],['compact',compact],['dot',dot]]){
  const centred=Math.round((width-size)/2);
  const x=prefer&&Number.isFinite(prefer.x)?Math.round(prefer.x):centred;
  if(clear(x,size))return {mode,x};
  const target=x+size/2,distance=g=>target<g[0]?g[0]-target:target>g[1]?target-g[1]:0;
  const fitting=gaps.filter(g=>g[1]-g[0]>=size+2*pad).sort((a,b)=>distance(a)-distance(b));
  if(fitting.length){const g=fitting[0];return {mode,x:Math.min(Math.max(Math.round(target-size/2),g[0]+pad),g[1]-pad-size)};}
 }
 return {mode:'hidden'};
}
function frameLabel(count){return count===1?'1 frame':count+' frames';}
// "120f": the frame count, with f for frames as animators write it.
function countText(status){return String(status.count)+'f';}
// Hover tooltips in the style of Sketch's toolbar: a small capsule 4 pt below the group, the name in
// the label colour and a detail in grey after it (where Sketch shows the tool's shortcut). Measured from
// Sketch 2026.4: not liquid glass but a blurred material that lets colours through, lightened (on a flat
// grey it reads #E9E9E9 in light mode and #343434 in dark), with hairline edges and a soft shadow that
// falls mostly below; 25 pt tall, 11 pt text, about 11 pt of padding at each end.
const TOOLTIP={height:25,shadows:[{opacity:0.2,radius:0.5,y:0},{opacity:0.22,radius:15,y:-5}],room:40,pad:11,gap:5,below:4,font:11,margin:8,delay:600,quick:400};
// How long the video will run: recordings are 10 frames a second.
// How long the finished video runs: one frame per 1/fps, and the last frame held a little longer (the
// hold video.js pads every encode with).
function videoLength(count,fps=10,hold=2){
 const seconds=count>0?count/fps+hold:0;
 if(seconds<10)return (Math.round(seconds*10)/10)+' s';
 if(seconds<60)return Math.floor(seconds)+' s';
 const whole=Math.floor(seconds);return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0');
}
function tooltipText(target,status){
 const paused=status.state==='paused';
 if(target==='toggle')return {title:paused?'Resume Recording':'Pause Recording',detail:''};
 if(target==='stop')return {title:'Finish & Create Video',detail:''};
 if(target==='count')return {title:frameLabel(status.count),detail:videoLength(status.count,status.fps||10,status.holdSeconds??2)+' of video'};
 return null;
}
// Centred under the item it describes, kept inside the window.
function tooltipLayout({titleWidth,detailWidth,centre,windowWidth}){
 const t=TOOLTIP,title=Math.ceil(titleWidth),detail=Math.ceil(detailWidth);
 const width=t.pad*2+title+(detail?t.gap+detail:0);
 const x=Math.round(Math.max(t.margin,Math.min(windowWidth-t.margin-width,centre-width/2)));
 return {x,width,title:{x:t.pad,w:title},detail:detail?{x:t.pad+title+t.gap,w:detail}:null};
}
function menuModel(status){
 const paused=status.state==='paused';
 return [
  {title:(status.name||'Artboard')+' · '+frameLabel(status.count||0)+(paused?' · paused':''),enabled:false},
  {separator:true},
  {title:paused?'Resume Recording':'Pause Recording',action:'toggle'},
  {title:'Finish & Create Video',action:'finish'},
  {separator:true},
  {title:'Show Recording Folder',action:'folder'},
  {title:'Move Recording…',action:'move'},
  {separator:true},
  {title:'Trash Recording…',action:'trash'}
 ];
}
function toolbarItems(window,ignore){
 const items=[],frame=window.frame(),originX=Number(frame.origin.x),top=Number(frame.origin.y)+Number(frame.size.height);let visited=0;
 function walk(element,depth){
  if(++visited>800)return;
  let rect;try{rect=element.accessibilityFrame();}catch(_){return;}
  const x=Number(rect.origin.x)-originX,y=top-(Number(rect.origin.y)+Number(rect.size.height)),w=Number(rect.size.width),h=Number(rect.size.height);
  if(depth>0&&(y>=ROW_BOTTOM||y+h<=0))return;
  if(depth>0&&w>0&&w<700&&h>=12&&y+h<=ROW_BOTTOM+4&&!(ignore&&x>=ignore.x-2&&x+w<=ignore.x+ignore.w+2))items.push({x,w});
  if(depth>10)return;
  let children;try{children=element.accessibilityChildren();}catch(_){return;}
  if(!children)return;
  for(let i=0;i<children.count();i++)walk(children.objectAtIndex(i),depth+1);
 }
 walk(window.contentView(),0);
 return items;
}
// Layout in bottom-up coordinates. The light's circle sits at x 0; the capsule starts 8 pt after it.
// Inside the capsule: Pause/Resume and Stop as 32 x 28 items inset 4 pt, an etched divider after each,
// then the count, right-aligned 13 pt from the end. The count is last, so as it gains digits only the
// capsule's end moves; the buttons never shift under the pointer.
function capsuleWidth(mode,textWidth){
 const i=INDICATOR,controls=i.inset+i.button.w+i.divider.w+i.button.w;
 return mode==='full'?controls+i.divider.w+i.textGap+Math.ceil(textWidth)+i.textRight:controls+i.inset;
}
function indicatorWidth(mode,textWidth){return mode==='dot'?INDICATOR.light:INDICATOR.light+INDICATOR.gap+capsuleWidth(mode,textWidth);}
function indicatorLayout({mode,textWidth}){
 const i=INDICATOR,b=i.button,d=i.divider,h=PILL_HEIGHT;
 if(mode==='dot')return {width:i.light,capsule:null,toggle:null,stop:null,dividers:[],text:null};
 const w=capsuleWidth(mode,textWidth),dy=(h-d.h)/2,by=(h-b.h)/2;
 const toggle={x:i.inset,y:by},first={x:i.inset+b.w,y:dy},stop={x:first.x+d.w,y:by},full=mode==='full';
 return {width:i.light+i.gap+w,capsule:{x:i.light+i.gap,w},toggle,stop,
  dividers:full?[first,{x:stop.x+b.w,y:dy}]:[first],text:full?{right:w-i.textRight,w:Math.ceil(textWidth)}:null};
}
function pillContainer({width=INDICATOR.light,height=PILL_HEIGHT,radius=PILL.radius}={}){
 const rect=NSMakeRect(0,0,width,height),Glass=NSClassFromString('NSGlassEffectView');
 if(Glass){
  // Same liquid glass Sketch uses for its tool groups and banners (macOS 26 and later).
  const glass=Glass.alloc().initWithFrame(rect),content=NSView.alloc().initWithFrame(rect);
  glass.setCornerRadius(radius);glass.setContentView(content);
  return {view:glass,content,glass:true};
 }
 const box=NSBox.alloc().initWithFrame(rect);
 box.setBoxType(4);box.setTitlePosition(0);box.setBorderWidth(1);box.setCornerRadius(radius);
 box.setBorderColor(NSColor.separatorColor());box.setFillColor(NSColor.controlBackgroundColor());box.setContentViewMargins(NSMakeSize(0,0));
 return {view:box,content:box.contentView(),glass:false};
}
function layerView(w,h){const view=NSView.alloc().initWithFrame(NSMakeRect(0,0,w,h));view.setWantsLayer(true);return view;}
// The light, 36 pt square: an 8 pt red dot that beats while a halo ripples out from it. Pause bars
// stand in for the dot when the light is shown alone and paused.
function recordingLight(){
 const i=INDICATOR,box=i.light,view=layerView(box,box);view.layer().setMasksToBounds(false);
 // Plain sublayers scale about their centre (a view's own layer scales from its corner).
 const dot=()=>{const layer=CALayer.layer();layer.setFrame(NSMakeRect((box-i.dot)/2,(box-i.dot)/2,i.dot,i.dot));layer.setCornerRadius(i.dot/2);return layer;};
 const halo=dot(),core=dot();halo.setOpacity(0);
 // The light opens a menu, so it shows the same hover fill as Pause and Stop: a circle as tall as
 // their 28 pt capsules, centred behind the dot.
 const hover=CALayer.layer(),hs=i.button.h;hover.setFrame(NSMakeRect((box-hs)/2,(box-hs)/2,hs,hs));hover.setCornerRadius(hs/2);hover.setHidden(true);
 const pause=CALayer.layer(),bars=[0,5].map(x=>{const bar=CALayer.layer();bar.setFrame(NSMakeRect(x,0,3,10));bar.setCornerRadius(1);pause.addSublayer(bar);return bar;});
 pause.setFrame(NSMakeRect((box-8)/2,(box-10)/2,8,10));
 for(const layer of [hover,halo,core,pause])view.layer().addSublayer(layer);
 return {view,hover,halo,core,pause,bars};
}
// While paused the light goes still and grey. When the light is shown alone
// there is no Resume button beside it, so pause bars show instead: colour alone is too weak a cue.
function pillGlyph(state,layout){
 if(state!=='paused')return 'red-dot';
 return layout.toggle?'grey-dot':'pause-bars';
}
// Layers hold fixed CGColors, so a dynamic NSColor would stay in whichever mode was current when it was
// set: every colour is picked per appearance and set again whenever the indicator's appearance changes.
function rgb(r,g,b,a=1){return NSColor.colorWithSRGBRed_green_blue_alpha(r/255,g/255,b/255,a);}
function lightRed(dark){return dark?[255,66,69]:[255,56,60];}
// Translucent rather than solid grey, so the glass's colour shows through it like the rest of the group.
// On a plain light toolbar black at 30% comes out close to the mockup's #B3B3B3.
function pausedGrey(dark){return dark?{white:1,alpha:0.4}:{white:0,alpha:0.3};}
// Etched divider: a dark hairline beside a light one.
function dividerTones(dark){return dark?[{white:0,alpha:0.35},{white:1,alpha:0.08}]:[{white:0,alpha:0.1},{white:1,alpha:0.5}];}
// Icons and count: black at 70% like Sketch's own toolbar icons (white at 70% in dark mode).
function inkTone(dark){return {white:dark?1:0,alpha:INDICATOR.ink};}
function grey(t){return NSColor.colorWithWhite_alpha(t.white,t.alpha);}
function isDark(view){
 try{return String(view.effectiveAppearance().bestMatchFromAppearancesWithNames(['NSAppearanceNameAqua','NSAppearanceNameDarkAqua']))==='NSAppearanceNameDarkAqua';}
 catch(_){return false;}
}
function setLightColors(light,paused,dark){
 const [r,g,b]=lightRed(dark),greyColor=grey(pausedGrey(dark)).CGColor();
 light.core.setBackgroundColor(paused?greyColor:rgb(r,g,b).CGColor());light.halo.setBackgroundColor(rgb(r,g,b).CGColor());
 for(const bar of light.bars)bar.setBackgroundColor(greyColor);
}
function etchedDivider(){
 const view=layerView(INDICATOR.divider.w,INDICATOR.divider.h),lines=[0,1].map(x=>{const line=CALayer.layer();line.setFrame(NSMakeRect(x,0,1,INDICATOR.divider.h));view.layer().addSublayer(line);return line;});
 return {view,lines};
}
function setDividerColors(divider,dark){dividerTones(dark).forEach((tone,index)=>divider.lines[index].setBackgroundColor(grey(tone).CGColor()));}
// Hover like Sketch's own toolbar items (MSContextualToolbar.Item): a round fill behind the icon,
// black at 4.7% in light mode and white at 4.7% in dark mode, shown while the pointer is over it.
// Here it is a 32 x 28 capsule, the buttons' size in the mockup.
const HOVER={alpha:0.047};
function hoverFill(dark){return {white:dark?1:0,alpha:HOVER.alpha};}
// AppKit reports the pointer entering and leaving to an Objective-C object, so register one small
// class per plugin load. Each tracking area names its button in userInfo.
let hoverTracker=null;const hoverTargets={},resizeTargets={};let hoverKeys=0;
function tracker(){
 if(hoverTracker)return hoverTracker;
 const d=MOClassDescription.allocateDescriptionForClassWithName_superclass('ATLPillHover'+Date.now()+Math.floor(Math.random()*1e6),NSObject);
 const target=event=>{try{return hoverTargets[String(event.trackingArea().userInfo().objectForKey('key'))];}catch(_){return null;}};
 d.addInstanceMethodWithSelector_function(NSSelectorFromString('mouseEntered:'),function(event){const t=target(event);if(t)t(true);});
 d.addInstanceMethodWithSelector_function(NSSelectorFromString('mouseExited:'),function(event){const t=target(event);if(t)t(false);});
 // The document window posts its resizes here, live resizes and full-screen changes included.
 d.addInstanceMethodWithSelector_function(NSSelectorFromString('atlWindowDidResize:'),function(note){
  for(const f of Object.values(resizeTargets))try{f(note.object());}catch(_){}
 });
 hoverTracker=d.registerClass().new();return hoverTracker;
}
// Follow the pointer in and out of a view: entered/exited (1), always active even when Sketch isn't
// frontmost (64), following the view's bounds (512). Returns the key to release, or null.
function trackHover(view,onHover){
 try{const key='b'+(++hoverKeys);hoverTargets[key]=onHover;view.addTrackingArea(NSTrackingArea.alloc().initWithRect_options_owner_userInfo(NSMakeRect(0,0,0,0),1|64|512,tracker(),{key}));return key;}
 catch(_){return null;}
}
function controlButton(){
 const {w,h}=INDICATOR.button,button=NSButton.alloc().initWithFrame(NSMakeRect(0,0,w,h));
 button.setTitle('');button.setImagePosition(1);
 try{
  button.setBordered(false);button.setWantsLayer(true);
  const hover=CALayer.layer();hover.setFrame(NSMakeRect(0,0,w,h));hover.setCornerRadius(h/2);hover.setHidden(true);
  button.layer().insertSublayer_atIndex(hover,0);
  return {button,hover,key:null,show(inside){hover.setHidden(!inside||button.isHidden());}};
 }catch(_){
  button.setBezelStyle(11);
  return {button,hover:null,key:null,show(){}};
 }
}
function setButtonColors(control,dark){try{control.button.setContentTintColor(grey(inkTone(dark)));}catch(_){}setHoverColor(control,dark);}
function setHoverColor(control,dark){if(!control.hover)return;const c=hoverFill(dark);control.hover.setBackgroundColor(NSColor.colorWithWhite_alpha(c.white,c.alpha).CGColor());}
function releaseHover(control){const key=control&&(control.key||control);if(typeof key==='string')delete hoverTargets[key];}
function symbol(name,description,{size=PILL.symbol,weight=0.23}={}){
 try{
  const image=NSImage.imageWithSystemSymbolName_accessibilityDescription(name,description);
  const config=NSImageSymbolConfiguration.configurationWithPointSize_weight(size,weight);
  return image.imageWithSymbolConfiguration(config)||image;
 }catch(_){return null;}
}
// Play, pause and stop come from Central Icon System v1.35, as placed in the user's Sketch mockup
// (16 pt: play and pause filled, stroke 1.5, radius 2; stop filled, stroke 2, radius 1). Drawn as
// template images so they take the button's tint.
const PILL_ICONS={
 play:'<path d="M5.36049333,1.54839333 C4.47198,1.00696 3.33333333,1.6465 3.33333333,2.68698 L3.33333333,13.3130667 C3.33333333,14.3536 4.47198667,14.9931333 5.36049333,14.4516667 L14.0793333,9.1386 C14.932,8.619 14.932,7.38106667 14.0793333,6.86146667 L5.36049333,1.54839333 Z"/>',
 pause:'<g transform="translate(2.6667 2)"><path d="M0,1.33333333 C0,0.596953333 0.596953333,0 1.33333333,0 L2.66666667,0 C3.40304667,0 4,0.596953333 4,1.33333333 L4,10.6666667 C4,11.4030667 3.40304667,12 2.66666667,12 L1.33333333,12 C0.596953333,12 0,11.4030667 0,10.6666667 L0,1.33333333 Z"/><path d="M6.66666667,1.33333333 C6.66666667,0.596953333 7.2636,0 8,0 L9.33333333,0 C10.0697333,0 10.6666667,0.596953333 10.6666667,1.33333333 L10.6666667,10.6666667 C10.6666667,11.4030667 10.0697333,12 9.33333333,12 L8,12 C7.2636,12 6.66666667,11.4030667 6.66666667,10.6666667 L6.66666667,1.33333333 Z"/></g>',
 stop:'<path d="M3.71207333,1.99999832 C3.54382,1.99999832 3.37995333,1.99999832 3.24118667,2.0113 C3.08878667,2.02375333 2.90896667,2.05312667 2.72801333,2.14532667 C2.47713333,2.27316 2.27316,2.47713333 2.14532667,2.72801333 C2.05312667,2.90896667 2.02375333,3.08878667 2.0113,3.24118667 C1.99999832,3.37995333 1.99999832,3.54381333 1.99999832,3.71206 L1.99999832,12.2879333 C1.99999832,12.4562 1.99999832,12.6200667 2.0113,12.7588 C2.02375333,12.9112 2.05312667,13.0910667 2.14532667,13.272 C2.27316,13.5228667 2.47713333,13.7268667 2.72801333,13.8546667 C2.90896667,13.9468667 3.08878667,13.9762667 3.24118667,13.9887333 C3.37993333,13.9999983 3.54376,13.9999983 3.71198,13.9999983 L12.2879333,13.9999983 C12.4562,13.9999983 12.6200667,13.9999983 12.7588,13.9887333 C12.9112,13.9762667 13.0910667,13.9468667 13.272,13.8546667 C13.5228667,13.7268667 13.7268667,13.5228667 13.8546667,13.272 C13.9468667,13.0910667 13.9762667,12.9112 13.9887333,12.7588 C13.9999983,12.6200667 13.9999983,12.4562667 13.9999983,12.288 L13.9999983,3.71206 C13.9999983,3.54383333 13.9999983,3.37993333 13.9887333,3.24118667 C13.9762667,3.08878667 13.9468667,2.90896667 13.8546667,2.72801333 C13.7268667,2.47713333 13.5228667,2.27316 13.272,2.14532667 C13.0910667,2.05312667 12.9112,2.02375333 12.7588,2.0113 C12.6200667,1.99999832 12.4562,1.99999832 12.2879333,1.99999832 L3.71207333,1.99999832 Z"/>'
};
function pillIconSVG(name){
 const body=PILL_ICONS[name];if(!body)return null;
 return '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><g fill="black">'+body+'</g></svg>';
}
// NSImage reads SVG from macOS 14. Falls back to the matching SF Symbol if it can't.
function pillIcon(name,description,fallback){
 try{
  const data=NSString.stringWithString(pillIconSVG(name)).dataUsingEncoding(4),image=NSImage.alloc().initWithData(data);
  if(image){image.setSize(NSMakeSize(INDICATOR.icon,INDICATOR.icon));image.setTemplate(true);image.setAccessibilityDescription(description);return image;}
 }catch(_){}
 return symbol(fallback,description);
}
// Stop ends the recording for good, so it asks first. The menu's Finish item does not.
function confirmFinish(status){
 const alert=NSAlert.alloc().init();
 alert.setMessageText('Finish this time-lapse?');
 alert.setInformativeText('Recording “'+(status.name||'Artboard')+'” stops and the video is made from its '+frameLabel(status.count||0)+'. You can’t add to this recording afterwards.');
 alert.addButtonWithTitle('Finish & Create Video');alert.addButtonWithTitle('Cancel');
 return Number(alert.runModal())===1000;
}
// Trash Recording, from the light's menu: nothing is deleted outright, but it can't be undone here.
function confirmTrash(status){
 const alert=NSAlert.alloc().init();
 alert.setMessageText('Move this recording to the Trash?');
 alert.setInformativeText('“'+(status.name||'Artboard')+'” and its '+frameLabel(status.count||0)+' go to the Trash, in the folder “'+(status.folder||'Frames')+'”. No video is made.');
 alert.addButtonWithTitle('Move to Trash');alert.addButtonWithTitle('Cancel');
 try{alert.buttons().firstObject().setHasDestructiveAction(true);}catch(_){}
 return Number(alert.runModal())===1000;
}
// A recording's folder was moved or deleted. Returns 'find', 'new' or null (Cancel).
function missingRecording({name,allowNew=true}){
 const alert=NSAlert.alloc().init();
 alert.setMessageText('Can’t find this document’s recording');
 alert.setInformativeText('The folder “'+name+'” was moved or deleted. If you moved it, find it to carry on where you left off.'+(allowNew?' Or start a new recording; the old one stays wherever it is now.':''));
 alert.addButtonWithTitle('Find Folder…');if(allowNew)alert.addButtonWithTitle('Start New Recording');alert.addButtonWithTitle('Cancel');
 const answer=Number(alert.runModal());
 return answer===1000?'find':allowNew&&answer===1001?'new':null;
}
// "Time-lapse saved" banner, matching Sketch's own export banner (its SnackBar): a 33 pt regular
// liquid-glass capsule, 12 pt above the bottom of the canvas and centred on it, with the message in
// the 12 pt system font, then Show in Finder and Close as 17 pt borderless icons, 13 pt from the ends
// and 8 pt apart. It closes by itself after a few seconds. Buttons use target/action (never
// Objective-C blocks).
const BANNER={height:33,radius:16,lead:13,gap:8,icon:17,symbol:15,bottom:12,margin:16,minLabel:80,font:12,showMs:10000,
 // Countdown ring on the close button: an arc just outside the icon's circle, in the icon's grey, that
 // fills clockwise from 12 o'clock until the banner closes, like Sketch's.
 ring:{box:21,radius:8.2,width:1.5}};
function bannerLayout({labelWidth,labelHeight,areaX=0,areaWidth}){
 const chrome=BANNER.lead*2+(BANNER.gap+BANNER.icon)*2,room=areaWidth-BANNER.margin*2-chrome;
 if(room<BANNER.minLabel)return null;
 const w=Math.min(Math.ceil(labelWidth),room),width=chrome+w,reveal=BANNER.lead+w+BANNER.gap,y=(BANNER.height-BANNER.icon)/2;
 return {x:Math.round(areaX+(areaWidth-width)/2),y:BANNER.bottom,width,label:{x:BANNER.lead,y:Math.round((BANNER.height-labelHeight)/2),w,h:labelHeight},
  reveal:{x:reveal,y},close:{x:reveal+BANNER.icon+BANNER.gap,y}};
}
// The canvas's span in the content view (Sketch centres its banners on the canvas, between the
// sidebars). Falls back to the whole window.
function canvasArea(window){
 const content=window.contentView(),full={x:0,width:Number(content.frame().size.width)};
 try{
  let found=null,visited=0;
  (function walk(view,depth){
   if(found||++visited>800||depth>14)return;
   if(String(view.className())==='MSCanvasGlassOverlayView'){found=view;return;}
   const subs=view.subviews();for(let i=0;i<Number(subs.count());i++)walk(subs.objectAtIndex(i),depth+1);
  })(content,0);
  if(!found)return full;
  const rect=found.convertRect_toView(found.bounds(),content),x=Number(rect.origin.x),width=Number(rect.size.width);
  return width>0&&x>=0&&x+width<=full.width+1?{x,width}:full;
 }catch(_){return full;}
}
function iconButton(name,description){
 const button=NSButton.alloc().initWithFrame(NSMakeRect(0,0,BANNER.icon,BANNER.icon));
 button.setBordered(false);button.setTitle('');button.setImagePosition(1);
 button.setImage(symbol(name,description,{size:BANNER.symbol,weight:0}));
 try{button.setContentTintColor(NSColor.secondaryLabelColor());}catch(_){}
 button.setToolTip(description);button.setAccessibilityLabel(description);
 return button;
}
// A layer-backed view holding the ring; it sits under the (borderless) close button so clicks reach
// the button. Core Animation runs the fill, so it costs Sketch's main thread nothing.
function countdownRing(seconds){
 const {box,radius,width}=BANNER.ring,view=layerView(box,box),c=box/2;
 const path=NSBezierPath.bezierPath();
 path.appendBezierPathWithArcWithCenter_radius_startAngle_endAngle_clockwise(NSMakePoint(c,c),radius,90,-270,true);
 const ring=CAShapeLayer.layer();ring.setFrame(NSMakeRect(0,0,box,box));ring.setPath(path.CGPath());
 ring.setFillColor(null);ring.setStrokeColor(NSColor.secondaryLabelColor().CGColor());
 ring.setLineWidth(width);ring.setStrokeEnd(0);
 const fill=CABasicAnimation.animationWithKeyPath('strokeEnd');fill.setFromValue(0);fill.setToValue(1);fill.setDuration(seconds);
 fill.setTimingFunction(CAMediaTimingFunction.functionWithName('linear'));fill.setFillMode('forwards');fill.setRemovedOnCompletion(false);
 view.layer().addSublayer(ring);ring.addAnimation_forKey(fill,'countdown');
 return view;
}
let shownBanner=null;
function savedBanner({window,text,onReveal,showFor=BANNER.showMs}){
 if(!window)return null;
 if(shownBanner)shownBanner.close();
 const font=NSFont.systemFontOfSize(BANNER.font),label=NSTextField.labelWithString(String(text));
 label.setFont(font);label.setTextColor(NSColor.labelColor());label.setLineBreakMode(4);label.sizeToFit();
 const size=label.frame().size,area=canvasArea(window);
 const layout=bannerLayout({labelWidth:Number(size.width),labelHeight:Number(size.height),areaX:area.x,areaWidth:area.width});
 if(!layout)return null;
 const container=pillContainer({width:layout.width,height:BANNER.height,radius:BANNER.radius}),box=container.view,content=container.content;
 box.setIdentifier('timelapse-saved');box.setAutoresizingMask(1|4|32);
 const reveal=iconButton('arrow.up.right.circle','Show in Finder'),close=iconButton('xmark.circle','Close');
 box.setFrame(NSMakeRect(layout.x,layout.y,layout.width,BANNER.height));content.setFrame(NSMakeRect(0,0,layout.width,BANNER.height));
 label.setFrame(NSMakeRect(layout.label.x,layout.label.y,layout.label.w,layout.label.h));
 reveal.setFrame(NSMakeRect(layout.reveal.x,layout.reveal.y,BANNER.icon,BANNER.icon));close.setFrame(NSMakeRect(layout.close.x,layout.close.y,BANNER.icon,BANNER.icon));
 let ring=null;try{ring=countdownRing(showFor/1000);}catch(_){ring=null;}
 if(ring){const off=(BANNER.ring.box-BANNER.icon)/2;ring.setFrame(NSMakeRect(layout.close.x-off,layout.close.y-off,BANNER.ring.box,BANNER.ring.box));}
 for(const view of [label,reveal,ring,close])if(view)content.addSubview(view);
 const fiber=asyncAPI.createFiber();let closed=false,timer;
 function dismiss(){if(closed)return;closed=true;if(timer!==undefined)timers.clearTimeout(timer);box.removeFromSuperview();if(shownBanner===handle)shownBanner=null;fiber.cleanup();}
 fiber.onCleanup(dismiss);
 reveal.setCOSJSTargetFunction(()=>{if(closed)return;onReveal();dismiss();});
 close.setCOSJSTargetFunction(dismiss);
 window.contentView().addSubview_positioned_relativeTo(box,1,null);
 timer=timers.setTimeout(dismiss,showFor);
 const handle={close:dismiss};shownBanner=handle;return handle;
}
function reduceMotion(){try{return !!NSWorkspace.sharedWorkspace().accessibilityDisplayShouldReduceMotion();}catch(_){return false;}}
// Core Animation runs this in the render server, so it costs Sketch's main thread nothing.
// Skipped when Reduce Motion is on, and removed while paused.
function setPulse(light,on){
 const {halo,core}=light;
 if(!on||reduceMotion()){halo.removeAnimationForKey('ripple');core.removeAnimationForKey('beat');return;}
 if(halo.animationForKey('ripple')&&core.animationForKey('beat'))return;
 const forever=Number.MAX_VALUE,ease=name=>CAMediaTimingFunction.functionWithName(name);
 // The halo grows with an ease-out but stays visible through the first half, then fades away.
 const grow=CABasicAnimation.animationWithKeyPath('transform.scale');grow.setFromValue(LIGHT.halo.from);grow.setToValue(LIGHT.halo.to);
 grow.setDuration(LIGHT.period);grow.setTimingFunction(ease('easeOut'));
 const fade=CAKeyframeAnimation.animationWithKeyPath('opacity');fade.setValues(LIGHT.halo.fade.values);fade.setKeyTimes(LIGHT.halo.fade.keyTimes);fade.setDuration(LIGHT.period);
 const ripple=CAAnimationGroup.animation();ripple.setAnimations([grow,fade]);ripple.setDuration(LIGHT.period);ripple.setRepeatCount(forever);
 const beat=CAKeyframeAnimation.animationWithKeyPath('transform.scale');beat.setValues(LIGHT.beat.values);beat.setKeyTimes(LIGHT.beat.keyTimes);
 beat.setDuration(LIGHT.period);beat.setRepeatCount(forever);beat.setTimingFunctions([ease('easeOut'),ease('easeInEaseOut'),ease('linear')]);
 halo.removeAnimationForKey('ripple');core.removeAnimationForKey('beat');
 halo.addAnimation_forKey(ripple,'ripple');core.addAnimation_forKey(beat,'beat');
}
// The count's text: SF Mono Medium 13 pt with 1 pt tracking, as in the mockup. Built by editing a mutable string,
// since Sketch's bridge can't call NSAttributedString's initWithString:attributes:.
function countString(text,font,color){
 const title=NSMutableAttributedString.alloc().init();
 title.replaceCharactersInRange_withString(NSMakeRange(0,0),text);
 title.addAttribute_value_range('NSFont',font,NSMakeRange(0,text.length));
 title.addAttribute_value_range('NSKern',INDICATOR.kern,NSMakeRange(0,text.length));
 title.addAttribute_value_range('NSColor',color,NSMakeRange(0,text.length));
 return title;
}
// The tooltip's capsule: a blur of what's behind it in the window (the canvas, mostly), lightened by a
// white tint, with the hairlines on top. Its shadow follows the capsule's outline only, so the text
// doesn't cast one.
// Sketch's own tooltip, as built in its MSQuickTooltipViewController: regular liquid glass in a pill,
// two shadows kept outside the pill (a sharp 0.5 pt edge and a soft drop), and in dark mode a 0.5 pt
// quaternary-label border. The shadows are masked off the inside so they don't dim the glass.
function tooltipBox(){
 const h=TOOLTIP.height,r=h/2,view=NSView.alloc().initWithFrame(NSMakeRect(0,0,60,h));
 view.setWantsLayer(true);view.layer().setMasksToBounds(false);
 const shade=NSView.alloc().initWithFrame(NSMakeRect(0,0,60,h));shade.setWantsLayer(true);shade.layer().setMasksToBounds(false);view.addSubview(shade);
 const shadows=TOOLTIP.shadows.map(sh=>{
  const l=CALayer.layer();l.setShadowColor(NSColor.blackColor().CGColor());l.setShadowOpacity(sh.opacity);
  l.setShadowOffset(NSMakeSize(0,sh.y));l.setShadowRadius(sh.radius);shade.layer().addSublayer(l);return l;
 });
 const mask=CAShapeLayer.layer();mask.setFillRule('even-odd');shade.layer().setMask(mask);
 const pill=pillContainer({width:60,height:h,radius:r});view.addSubview(pill.view);
 if(!pill.glass){shade.setHidden(true);}
 const edge=NSView.alloc().initWithFrame(NSMakeRect(0,0,60,h));edge.setWantsLayer(true);edge.layer().setCornerRadius(r);view.addSubview(edge);
 return {view,content:pill.content,style(width,dark){
  const rect=NSMakeRect(0,0,width,h),room=TOOLTIP.room;
  for(const v of [shade,pill.view,edge])v.setFrame(rect);pill.content.setFrame(rect);
  const path=NSBezierPath.bezierPathWithRoundedRect_xRadius_yRadius(rect,r,r);
  for(const l of shadows){l.setFrame(rect);try{l.setShadowPath(path.CGPath());}catch(_){}}
  // Everything around the pill, and nothing inside it.
  const around=NSBezierPath.bezierPathWithRect(NSMakeRect(-room,-room,width+room*2,h+room*2));around.appendBezierPath(path);
  mask.setFrame(rect);try{mask.setPath(around.CGPath());}catch(_){shade.layer().setMask(null);}
  edge.layer().setBorderWidth(dark?0.5:0);edge.layer().setBorderColor(NSColor.quaternaryLabelColor().CGColor());
 }};
}
// Small borderless panels attached to the document window. Sketch darkens the top of the canvas while
// the pointer is in its header row, except over its own toolbar groups; our indicator, a view inside
// the window, counts as empty header and sets off that fade. So an invisible panel lies exactly over
// the indicator and takes the pointer instead: over another window the pointer has left Sketch's, so
// the fade stays off, as it does over Sketch's groups. The indicator itself stays inside the window,
// because liquid glass takes its light from its own window and looks flat grey in an empty panel.
// Child windows move with the document window; a non-activating panel never takes the keyboard.
function overlayPanel({margin=0,passThrough=false}={}){
 const panel=NSPanel.alloc().initWithContentRect_styleMask_backing_defer(NSMakeRect(0,0,10,10),128,2,false);
 panel.setOpaque(false);panel.setBackgroundColor(NSColor.clearColor());panel.setHasShadow(false);panel.setReleasedWhenClosed(false);
 panel.setBecomesKeyOnlyIfNeeded(true);panel.setHidesOnDeactivate(false);try{panel.setAnimationBehavior(2);}catch(_){}
 panel.setIgnoresMouseEvents(passThrough);
 const root=NSView.alloc().initWithFrame(NSMakeRect(0,0,10,10));panel.setContentView(root);
 let parent=null,shown=false;
 return {panel,root,margin,
  attach(window){
   if(parent&&parent.isEqual(window))return false;
   if(parent)parent.removeChildWindow(panel);
   parent=window;window.addChildWindow_ordered(panel,1);
   return true;
  },
  // Follow the window's appearance: a panel would otherwise take the app's.
  match(window){try{const a=window.effectiveAppearance();if(!panel.appearance()||String(panel.appearance().name())!==String(a.name()))panel.setAppearance(a);}catch(_){}},
  // Place the panel over a rect given in the window's content-view coordinates, plus the margin.
  place(window,rect){
   const r=NSMakeRect(Number(rect.origin.x)-margin,Number(rect.origin.y)-margin,Number(rect.size.width)+margin*2,Number(rect.size.height)+margin*2);
   panel.setFrame_display(window.convertRectToScreen(window.contentView().convertRect_toView(r,null)),true);
   root.setFrame(NSMakeRect(0,0,Number(r.size.width),Number(r.size.height)));
   if(!shown){panel.setAlphaValue(1);panel.setIgnoresMouseEvents(passThrough);shown=true;}
  },
  hide(){if(shown){panel.setAlphaValue(0);panel.setIgnoresMouseEvents(true);shown=false;}},
  isShown(){return shown;},
  close(){if(parent)parent.removeChildWindow(panel);parent=null;panel.orderOut(null);panel.close();}
 };
}
// A view's rect in the document window's content-view coordinates, wherever the view's own window is.
function rectInContent(view,window){
 const own=view.window();if(!own)return null;
 const screen=own.convertRectToScreen(view.convertRect_toView(view.bounds(),null));
 return window.contentView().convertRect_fromView(window.convertRectFromScreen(screen),null);
}
// Whether the person is using Sketch: the pointer moved, or a mouse button was held, within the
// last `ms` while Sketch is the active app. Polled from the recording's 250 ms tick (no event
// monitors). Trackpad scrolling and pinching don't move the pointer and aren't seen.
function activityMonitor({clock=Date.now}={}){
 let last=null,activeAt=clock();
 const appActive=()=>{try{return !!NSApp.isActive();}catch(_){return true;}};
 return {
  sample(){
   try{
    if(!appActive()){last=null;return;}
    const p=NSEvent.mouseLocation(),key=Math.round(Number(p.x))+','+Math.round(Number(p.y));
    if(Number(NSEvent.pressedMouseButtons())>0||(last!==null&&key!==last))activeAt=clock();
    last=key;
   }catch(_){}
  },
  idleFor(ms){return !appActive()||clock()-activeAt>=ms;}
 };
}
function recordingIndicator({getWindow,onToggle,onFinish,onShowFolder,onTrash=()=>{},onMove=()=>{},clock=Date.now,isIdle=()=>true}){
 const holder=NSView.alloc().initWithFrame(NSMakeRect(0,0,INDICATOR.light,PILL_HEIGHT));
 holder.setIdentifier('timelapse-indicator');holder.setAutoresizingMask(1|4|8);holder.setHidden(true);
 // The invisible panel over the indicator: transparent buttons in the same places take the pointer and
 // pass clicks and hover on to the indicator underneath. A window that doesn't ignore mouse events
 // receives them even where it is fully transparent.
 const shield=overlayPanel();shield.hide();
 function shieldButton(onHover){
  const b=NSButton.alloc().initWithFrame(NSMakeRect(0,0,10,10));b.setBordered(false);b.setTitle('');b.setTransparent(true);
  try{b.setAccessibilityElement(false);}catch(_){}
  shield.root.addSubview(b);return {button:b,key:trackHover(b,onHover)};
 }
 const lightGroup=pillContainer({width:INDICATOR.light}),capsule=pillContainer({width:indicatorWidth('compact',0)-INDICATOR.light-INDICATOR.gap});
 holder.addSubview(lightGroup.view);holder.addSubview(capsule.view);
 let mono;try{mono=NSFont.monospacedSystemFontOfSize_weight(INDICATOR.font,INDICATOR.weight);}catch(_){}
 if(!mono)mono=NSFont.systemFontOfSize(INDICATOR.font);
 const count=NSTextField.labelWithString('');count.setLineBreakMode(4);count.setAlignment(1);count.setWantsLayer(true);
 const light=recordingLight();lightGroup.content.addSubview(light.view);
 // A transparent button over the light opens the menu.
 const button=NSButton.alloc().initWithFrame(NSMakeRect(0,0,INDICATOR.light,PILL_HEIGHT));
 button.setBordered(false);button.setTitle('');button.setTransparent(true);lightGroup.content.addSubview(button);
 const tip=tooltipView();
 // Never shown while the indicator is closed or hidden: hiding it takes the pointer's exit with it.
 const lightHover={button:light.view,hover:light.hover,show(inside){light.hover.setHidden(!inside||closed||holder.isHidden());}};
 const toggleControl=controlButton(),stopControl=controlButton(),toggleButton=toggleControl.button,stopButton=stopControl.button;
 const shields={
  light:shieldButton(inside=>lightHover.show(inside)),
  toggle:shieldButton(inside=>{toggleControl.show(inside);tip.hover('toggle',inside);}),
  stop:shieldButton(inside=>{stopControl.show(inside);tip.hover('stop',inside);}),
  count:shieldButton(inside=>tip.hover('count',inside))
 };
 stopButton.setImage(pillIcon('stop','Finish','stop.fill'));stopButton.setAccessibilityLabel('Finish and create the video');
 // The light needs no tooltip: it says what it is, and clicking it opens the menu.
 const tipKeys=Object.values(shields).map(s=>s.key);
 const dividers=[etchedDivider(),etchedDivider()];
 for(const view of [toggleButton,stopButton,...dividers.map(d=>d.view),count])capsule.content.addSubview(view);
 let parentWindow=null,height=-1,status=null,dark=null,items=[],scannedAt=-Infinity,width=-1,key='',fullWidth=indicatorWidth('full',0),closed=false,textWidth=0,placed=null;
 const views={toggle:toggleButton,stop:stopButton,count};
 function tooltipView(){
  // The tooltip needs no pointer events, so the pointer passes through it; its panel has room for the shadow.
  // Like Sketch's, the tooltip is its own child window: glass that can't see into the document window
  // frosts what is behind it on screen, which is Sketch's look. The pointer passes through it, and the
  // margin leaves room for the soft shadow.
  let box=null,title=null,detail=null,target=null,timer,lastHidden=-Infinity;const tipPanel=overlayPanel({margin:TOOLTIP.margin+16,passThrough:true});tipPanel.hide();
  const font=NSFont.systemFontOfSize(TOOLTIP.font);
  function label(color){const field=NSTextField.labelWithString('');field.setFont(font);field.setTextColor(color);return field;}
  function hide(){if(timer!==undefined){timers.clearTimeout(timer);timer=undefined;}if(tipPanel.isShown()){tipPanel.hide();lastHidden=Date.now();}}
  function show(){
   timer=undefined;
   const view=views[target],window=parentWindow;
   // A button inside a hidden capsule (light-only mode) is gone too: drop its tooltip rather than
   // showing it under nothing.
   if(closed||!status||!view||!window||view.isHiddenOrHasHiddenAncestor()){hide();target=null;return;}
   const text=tooltipText(target,status);if(!text)return;
   if(!box){box=tooltipBox();title=label(NSColor.labelColor());detail=label(NSColor.secondaryLabelColor());box.content.addSubview(title);box.content.addSubview(detail);tipPanel.root.addSubview(box.view);}
   tipPanel.attach(window);tipPanel.match(window);
   title.setStringValue(text.title);detail.setStringValue(text.detail);title.sizeToFit();detail.sizeToFit();
   const pad=INDICATOR.fieldPad,content=window.contentView(),at=rectInContent(view,window),under=rectInContent(holder,window);if(!at||!under)return;
   const layout=tooltipLayout({titleWidth:text.title?Number(title.frame().size.width)-pad*2:0,detailWidth:text.detail?Number(detail.frame().size.width)-pad*2:0,
    centre:Number(at.origin.x)+Number(at.size.width)/2,windowWidth:Number(content.frame().size.width)});
   const h=TOOLTIP.height,y=Number(under.origin.y)-TOOLTIP.below-h,fh=Number(title.frame().size.height),ty=Math.round((h-fh)/2);
   tipPanel.place(window,NSMakeRect(layout.x,y,layout.width,h));box.view.setFrame(NSMakeRect(tipPanel.margin,tipPanel.margin,layout.width,h));box.style(layout.width,isDark(holder));
   title.setFrame(NSMakeRect(layout.title.x-pad,ty,layout.title.w+pad*2,fh));
   detail.setHidden(!layout.detail);if(layout.detail)detail.setFrame(NSMakeRect(layout.detail.x-pad,ty,layout.detail.w+pad*2,fh));
  }
  return {
   // Wait a moment before the first tooltip; once one has shown, moving to the next item shows its
   // tooltip straight away, as in Sketch.
   hover(name,inside){
    if(inside){hide();target=name;timer=timers.setTimeout(show,Date.now()-lastHidden<TOOLTIP.quick?0:TOOLTIP.delay);}
    else if(target===name){hide();target=null;}
   },
   dismiss(){hide();target=null;},
   // Shows a tooltip now, without waiting for the pointer: for rendering checks.
   preview(name){hide();target=name;show();},
   refresh(){if(tipPanel.isShown())show();},
   close(){hide();tipPanel.close();}
  };
 }
 function run(action){if(action==='toggle')onToggle();if(action==='finish')onFinish();if(action==='folder')onShowFolder();if(action==='trash')onTrash();if(action==='move')onMove();}
 // A click hides the tooltip, like Sketch's; it comes back only after the pointer leaves and returns.
 const doToggle=()=>{tip.dismiss();if(status&&!closed)onToggle();},doStop=()=>{tip.dismiss();if(status&&!closed)onFinish();};
 toggleButton.setCOSJSTargetFunction(doToggle);shields.toggle.button.setCOSJSTargetFunction(doToggle);
 stopButton.setCOSJSTargetFunction(doStop);shields.stop.button.setCOSJSTargetFunction(doStop);
 shields.light.button.setCOSJSTargetFunction(()=>button.performClick(null));
 button.setCOSJSTargetFunction(()=>{
  tip.dismiss();if(!status||closed)return;
  const menu=NSMenu.alloc().initWithTitle('Artboard Time-lapse');menu.setAutoenablesItems(false);
  for(const entry of menuModel(status)){
   if(entry.separator){menu.addItem(NSMenuItem.separatorItem());continue;}
   const item=NSMenuItem.alloc().initWithTitle_action_keyEquivalent(entry.title,null,'');item.setEnabled(!!entry.action);
   if(entry.action){const action=entry.action;item.setCOSJSTargetFunction(()=>run(action));}
   menu.addItem(item);
  }
  // Like Sketch's own toolbar menus (the + menu): the menu's top tucks 3.5 pt up over the group's
  // bottom edge. Measured from screenshots; at -6 it sat 1 pt below instead.
  menu.popUpMenuPositioningItem_atLocation_inView(null,NSMakePoint(0,-1.5),lightGroup.view);
  // The menu takes the pointer while it is open, so the exit can be missed: once it closes, show the
  // hover only if the pointer is still over the light.
  try{const b=shields.light.button,at=b.convertPoint_fromView(b.window().mouseLocationOutsideOfEventStream(),null);lightHover.show(NSPointInRect(at,b.bounds()));}catch(_){}
 });
 function colour(){
  const paused=status.state==='paused';
  setLightColors(light,paused,dark);for(const c of [toggleControl,stopControl])setButtonColors(c,dark);setHoverColor(lightHover,dark);
  for(const d of dividers)setDividerColors(d,dark);
  // The text's colour lives in its attributed string, so set the string again in the new colour. A
  // label draws its text twice, which would stack 70% ink to about 91%: draw it opaque and fade the
  // whole field to 70% instead.
  const ink=inkTone(dark);count.setAttributedStringValue(countString(countText(status),mono,grey({white:ink.white,alpha:1})));count.setAlphaValue(ink.alpha);
 }
 function render(){
  const paused=status.state==='paused';
  dark=isDark(holder);colour();count.sizeToFit();
  textWidth=Number(count.frame().size.width)-INDICATOR.fieldPad*2;fullWidth=indicatorWidth('full',textWidth);
  setPulse(light,!paused);
  toggleButton.setImage(paused?pillIcon('play','Resume','play.fill'):pillIcon('pause','Pause','pause.fill'));
  toggleButton.setAccessibilityLabel(paused?'Resume recording':'Pause recording');
  button.setAccessibilityLabel('Time-lapse '+(paused?'paused':'recording')+', '+frameLabel(status.count));
  count.setAccessibilityLabel(frameLabel(status.count)+', '+videoLength(status.count,status.fps||10,status.holdSeconds??2)+' of video');
  tip.refresh();
 }
 function place(window){
  const bounds=window.contentView().frame(),w=Number(bounds.size.width),h=Number(bounds.size.height);
  // Keep the current spot unless the window was resized (then start again from the centre).
  const prefer=placed&&placed.windowWidth===w?{x:placed.x}:null;
  const spot=placePill({items,width:w,full:fullWidth,prefer});
  if(spot.mode==='hidden'){holder.setHidden(true);shield.hide();tip.dismiss();lightHover.show(false);return;}
  placed={x:spot.x,windowWidth:w};
  const layout=indicatorLayout({mode:spot.mode,textWidth});
  const frame=NSMakeRect(spot.x,h-PILL_TOP-PILL_HEIGHT,layout.width,PILL_HEIGHT);holder.setFrame(frame);
  lightGroup.view.setFrame(NSMakeRect(0,0,INDICATOR.light,PILL_HEIGHT));
  const bars=pillGlyph(status.state,layout)==='pause-bars';light.core.setHidden(bars);light.halo.setHidden(bars);light.pause.setHidden(!bars);
  capsule.view.setHidden(!layout.capsule);
  if(layout.capsule){
   const cw=layout.capsule.w,{w:bw,h:bh}=INDICATOR.button;
   capsule.view.setFrame(NSMakeRect(layout.capsule.x,0,cw,PILL_HEIGHT));capsule.content.setFrame(NSMakeRect(0,0,cw,PILL_HEIGHT));
   toggleButton.setFrame(NSMakeRect(layout.toggle.x,layout.toggle.y,bw,bh));stopButton.setFrame(NSMakeRect(layout.stop.x,layout.stop.y,bw,bh));
   dividers.forEach((d,index)=>{const at=layout.dividers[index];d.view.setHidden(!at);if(at)d.view.setFrame(NSMakeRect(at.x,at.y,INDICATOR.divider.w,INDICATOR.divider.h));});
   count.setHidden(!layout.text);
   if(layout.text){const fh=Number(count.frame().size.height),pad=INDICATOR.fieldPad;count.setFrame(NSMakeRect(layout.text.right-layout.text.w-pad,Math.round((PILL_HEIGHT-fh)/2),layout.text.w+pad*2,fh));}
  }
  for(const control of [toggleControl,stopControl])if(!layout.capsule&&control.hover)control.hover.setHidden(true);
  holder.setHidden(false);
  // The shield's buttons sit exactly over the indicator's.
  shield.place(window,frame);
  const cx=layout.capsule?layout.capsule.x:0,{w:bw,h:bh}=INDICATOR.button,cf=count.frame();
  shields.light.button.setFrame(NSMakeRect(0,0,INDICATOR.light,PILL_HEIGHT));
  shields.toggle.button.setHidden(!layout.capsule);shields.stop.button.setHidden(!layout.capsule);shields.count.button.setHidden(!layout.text);
  if(layout.capsule){shields.toggle.button.setFrame(NSMakeRect(cx+layout.toggle.x,layout.toggle.y,bw,bh));shields.stop.button.setFrame(NSMakeRect(cx+layout.stop.x,layout.stop.y,bw,bh));}
  if(layout.text)shields.count.button.setFrame(NSMakeRect(cx+Number(cf.origin.x),0,Number(cf.size.width),PILL_HEIGHT));
  tip.refresh();
 }
 // The indicator follows a live resize through its autoresizing mask, between our 250 ms updates; move
 // the shield along with it at once, so clicks keep landing on the right control, and drop any tooltip.
 const resizeKey='r'+(++hoverKeys);let watched=null;
 function watchResizes(window){
  const center=NSNotificationCenter.defaultCenter();
  if(watched){try{center.removeObserver_name_object(tracker(),'NSWindowDidResizeNotification',watched);}catch(_){}delete resizeTargets[resizeKey];watched=null;}
  if(!window)return;
  resizeTargets[resizeKey]=w=>{
   if(closed||!parentWindow||!w||!parentWindow.isEqual(w)||holder.isHidden())return;
   tip.dismiss();shield.place(parentWindow,holder.frame());
  };
  try{center.addObserver_selector_name_object(tracker(),NSSelectorFromString('atlWindowDidResize:'),'NSWindowDidResizeNotification',window);watched=window;}catch(_){delete resizeTargets[resizeKey];}
 }
 return {
  update(next){
   if(closed)return;
   const window=getWindow();if(!window)return;
   const textKey=[next.state,next.count].join('|');status=next;let resized=false;
   // Attach before colouring: until the indicator is in the window it reports the app's appearance,
   // not the window's, and the first frame would be drawn in the wrong mode.
   if(!holder.superview()||!holder.window()||!window.isEqual(holder.window())){holder.removeFromSuperview();window.contentView().addSubview_positioned_relativeTo(holder,1,null);parentWindow=window;scannedAt=-Infinity;setPulse(light,status.state!=='paused');}
   if(shield.attach(window))watchResizes(window);
   if(textKey!==key){render();key=textKey;resized=true;}
   else if(isDark(holder)!==dark){dark=!dark;colour();}
   const now=clock(),size=window.contentView().frame().size,contentWidth=Number(size.width),contentHeight=Number(size.height);
   // The scan walks the toolbar's accessibility tree (~60 ms), so the periodic one waits until the
   // person is idle; the first placement and window resizes scan right away.
   if(contentWidth!==width||scannedAt===-Infinity||now-scannedAt>=RESCAN_MS&&isIdle()){
    const current=holder.isHidden()?null:{x:Number(holder.frame().origin.x),w:Number(holder.frame().size.width)};
    items=toolbarItems(window,current);scannedAt=now;width=contentWidth;height=contentHeight;place(window);
   }else if(resized||contentHeight!==height){height=contentHeight;place(window);}
  },
  previewTooltip(name){tip.preview(name);},
  close(){if(closed)return;closed=true;watchResizes(null);tip.close();for(const k of [toggleControl,stopControl,...tipKeys])releaseHover(k);setPulse(light,false);shield.close();holder.removeFromSuperview();}
 };
}
module.exports={reviewWindow,buildReview,reviewLayout,REVIEW,stripHit,stripIndex,stripBoundary,dragTrim,fineX,FINE,activityMonitor,countdownRing,offer,offerText,centreOver,OFFER,settingsWindow,buildSettings,recordingIndicator,confirmFinish,confirmTrash,missingRecording,savedBanner,bannerLayout,BANNER,folderParts,MODE_NOTES,SETTINGS,placePill,menuModel,countText,capsuleWidth,indicatorWidth,indicatorLayout,hoverFill,pillGlyph,pausedGrey,lightRed,dividerTones,inkTone,pillIconSVG,PILL_ICONS,PILL,INDICATOR,LIGHT,TOOLTIP,tooltipText,tooltipLayout,videoLength};
