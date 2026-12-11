const asyncAPI=require('sketch/async'),timers=require('timers');
function panel(height){
 const window=NSPanel.alloc().initWithContentRect_styleMask_backing_defer(NSMakeRect(0,0,360,height),1|128,2,false);
 window.setTitle('Artboard Time-lapse');window.setFloatingPanel(true);window.setHidesOnDeactivate(true);window.setReleasedWhenClosed(false);
 const screen=NSScreen.mainScreen().visibleFrame();
 window.setFrameTopLeftPoint(NSMakePoint(screen.origin.x+screen.size.width-380,screen.origin.y+screen.size.height-70));
 return window;
}
function label(window,text,x,y,w,h,size=13){
 const view=NSTextField.labelWithString(String(text));view.setFrame(NSMakeRect(x,y,w,h));view.setFont(NSFont.systemFontOfSize(size));
 view.setLineBreakMode(0);window.contentView().addSubview(view);return view;
}
function button(window,title,x,y,w,callback){
 const view=NSButton.alloc().initWithFrame(NSMakeRect(x,y,w,28));view.setTitle(title);view.setBezelStyle(1);view.setCOSJSTargetFunction(callback);
 window.contentView().addSubview(view);return view;
}
function offer({resume=false,name,isAvailable,isVisible,onAccept,onDismiss}){
 const fiber=asyncAPI.createFiber(),window=panel(176);let closed=false,timer;
 function close(){if(closed)return;closed=true;if(timer!==undefined)timers.clearInterval(timer);window.orderOut(null);window.close();fiber.cleanup();}
 fiber.onCleanup(()=>{if(timer!==undefined)timers.clearInterval(timer);if(!closed){closed=true;window.orderOut(null);window.close();}});
 label(window,resume?'Continue this recording?':'Record this exploration?',18,134,324,25,16);
 label(window,resume?'Add today’s work to the same time-lapse.':'Save your progress as a time-lapse.',18,105,324,22);
 label(window,name,18,82,324,20,11);
 const always=NSButton.alloc().initWithFrame(NSMakeRect(18,49,324,24));always.setButtonType(3);always.setTitle('Always start and continue automatically');window.contentView().addSubview(always);
 button(window,'Not now',136,12,94,()=>{close();onDismiss();});
 button(window,resume?'Continue':'Record',238,12,104,()=>{const automatic=Number(always.state())===1;close();if(isAvailable())onAccept(automatic);});
 timer=timers.setInterval(()=>{if(closed)return;if(!isAvailable()){close();return;}if(isVisible())window.orderFrontRegardless();else window.orderOut(null);},500);
 window.makeKeyAndOrderFront(null);return {close};
}
// Settings: one modal sheet with the recording mode, the save folder and the frame options.
const MODES=[['ask','Ask before recording'],['auto','Record automatically'],['manual','Only when I start it']];
function buildSettings({mode='ask',root=null,deleteFrames=false,lossless=false,chooseFolder,showFolder}){
 const W=440,view=NSView.alloc().initWithFrame(NSMakeRect(0,0,W,236));let folder=root;
 const text=(value,x,y,w,size=13,secondary=false)=>{const field=NSTextField.labelWithString(String(value));field.setFrame(NSMakeRect(x,y,w,18));field.setFont(NSFont.systemFontOfSize(size));if(secondary)field.setTextColor(NSColor.secondaryLabelColor());view.addSubview(field);return field;};
 text('When you edit a document',0,214,W,13);
 const popup=NSPopUpButton.alloc().initWithFrame_pullsDown(NSMakeRect(-3,184,240,26),false);
 for(const [,title] of MODES)popup.addItemWithTitle(title);
 popup.selectItemAtIndex(Math.max(0,MODES.findIndex(m=>m[0]===mode)));view.addSubview(popup);
 text('Save recordings to',0,154,W,13);
 const where=text(folder||'Not chosen yet — you’ll be asked on your first recording.',0,132,W,12,true);
 where.setLineBreakMode(5);where.setToolTip(folder||'');
 const change=NSButton.alloc().initWithFrame(NSMakeRect(-6,98,110,30));change.setTitle('Change…');change.setBezelStyle(1);
 const show=NSButton.alloc().initWithFrame(NSMakeRect(100,98,130,30));show.setTitle('Show in Finder');show.setBezelStyle(1);show.setEnabled(!!folder);
 change.setCOSJSTargetFunction(()=>{const picked=chooseFolder&&chooseFolder();if(picked){folder=picked;where.setStringValue(picked);where.setToolTip(picked);show.setEnabled(true);}});
 show.setCOSJSTargetFunction(()=>{if(folder&&showFolder)showFolder(folder);});
 view.addSubview(change);view.addSubview(show);
 const check=(title,note,y,on)=>{const box=NSButton.alloc().initWithFrame(NSMakeRect(0,y,W,20));box.setButtonType(3);box.setTitle(title);box.setState(on?1:0);view.addSubview(box);text(note,20,y-19,W-20,11,true);return box;};
 const remove=check('Delete frames after the video is made','Each recording folder then keeps only its video.',62,deleteFrames);
 const png=check('Lossless frames (PNG)','About four times larger. Applies to new recordings.',12,lossless);
 const alert=NSAlert.alloc().init();alert.setMessageText('Time-lapse Settings');alert.setInformativeText('Each recording gets its own folder with its video and frames.');
 alert.addButtonWithTitle('Save');alert.addButtonWithTitle('Cancel');alert.setAccessoryView(view);
 return {alert,read:()=>({mode:MODES[Number(popup.indexOfSelectedItem())][0],root:folder,deleteFrames:Number(remove.state())===1,lossless:Number(png.state())===1})};
}
function settingsWindow(options){const {alert,read}=buildSettings(options);return Number(alert.runModal())===1000?read():null;}
// Recording indicator: a small capsule inside the recorded document's own window,
// placed in the widest empty stretch of Sketch's toolbar row. Sketch draws its
// toolbar in SwiftUI without an NSToolbar, so free space is found through the
// window's accessibility tree. Pause/Resume and Stop sit inside the pill as 28 pt toolbar buttons;
// clicking the status opens a menu with Pause/Finish/Folder.
// Matches Sketch 2026.4's own toolbar groups: NSGlassEffectView, 36 pt tall, 8 pt from the top,
// corner radius 18, regular style, items 28 pt tall inset by 4 pt, system 13 pt text.
const PILL={top:8,height:36,radius:18,inset:4,item:28,font:13,lead:13,glyph:8,gap:6,split:6,symbol:12,icon:13};
// Recording light: a solid core that beats slightly while a soft halo grows from its edge and fades,
// once per period (after LottieFiles' "Dot recording light red").
const LIGHT={period:1.6,box:20,halo:{from:1,to:1.9,fade:{values:[0.5,0.4,0],keyTimes:[0,0.45,1]}},beat:{values:[1,1.15,1,1],keyTimes:[0,0.15,0.4,1]}};
// Narrower fallbacks: the dot with Pause (64 pt), then the dot alone (36 pt).
const COMPACT_WIDTH=PILL.inset*2+PILL.item*2,DOT_WIDTH=PILL.height;
const PILL_TOP=PILL.top,PILL_HEIGHT=PILL.height,ROW_BOTTOM=52,LEFT_RESERVED=90,RIGHT_RESERVED=8,GAP_PADDING=12,RESCAN_MS=10000;
// Where the pill goes. Sketch's toolbar is contextual (selecting layers adds tool groups), so the
// pill must not follow the free gap around: it starts at the window centre, stays put while its
// spot is clear (keeping its left edge as the frame count grows), and when it does have to move,
// it takes the nearest clear spot. Sizes fall back from full to compact (dot and Pause), to the dot
// alone, then to hidden.
function placePill({items,width,full,compact=COMPACT_WIDTH,dot=DOT_WIDTH,left=LEFT_RESERVED,right=RIGHT_RESERVED,pad=GAP_PADDING,prefer=null}){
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
function pillTitleParts(status){return {state:status.state==='paused'?'Paused':'Recording',count:String(status.count)};}
// The status row: the state at full strength, a hairline divider, then the dimmed frame count. Its
// width is reserved for the wider state ("Recording"), so Pause and Resume never resize the pill and
// move the button under the pointer; the divider and count follow the state's own text.
const DIVIDER={gap:4,width:1,height:12};
// How far to raise a label (bottom-up) so its baseline matches another's: a label's baseline sits its
// font's ascender below its top edge.
function baselineShift(reference,other){return (reference.height-reference.ascender)-(other.height-other.ascender);}
function pillStatusRow({stateWidth,widestState,countWidth}){
 const state=Math.ceil(stateWidth),count=Math.ceil(countWidth),divider=state+DIVIDER.gap;
 return {width:Math.ceil(widestState)+DIVIDER.gap*2+DIVIDER.width+count,state:{x:0,w:state},divider:{x:divider},count:{x:divider+DIVIDER.width+DIVIDER.gap,w:count}};
}
function menuModel(status){
 const paused=status.state==='paused';
 return [
  {title:(status.name||'Artboard')+' · '+frameLabel(status.count||0)+(paused?' · paused':''),enabled:false},
  {separator:true},
  {title:paused?'Resume Recording':'Pause Recording',action:'toggle'},
  {title:'Finish & Create Video',action:'finish'},
  {separator:true},
  {title:'Show Recording Folder',action:'folder'}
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
// Pill layout in the glass view's bottom-up coordinates: the status (glyph and label, which opens
// the menu) on the left, then Pause/Resume and Stop as 28 pt items inset 4 pt like Sketch's own
// tool groups. The glyph is centred on the label's cap height (not its line box), which is where
// the eye reads the middle of "Recording".
function pillWidth(labelWidth){return Math.ceil(labelWidth)+PILL.lead+PILL.glyph+PILL.gap+PILL.split+PILL.item*2+PILL.inset;}
function pillLayout({mode='full',labelWidth,labelHeight,ascender,capHeight}){
 const h=PILL.height,g=PILL.glyph,i=PILL.inset,item=PILL.item;
 if(mode==='dot')return {width:DOT_WIDTH,glyph:{x:(h-g)/2,y:(h-g)/2},label:null,menu:{x:0,w:DOT_WIDTH},toggle:null,stop:null};
 if(mode==='compact')return {width:COMPACT_WIDTH,glyph:{x:i+(item-g)/2,y:(h-g)/2},label:null,menu:{x:0,w:i+item},toggle:{x:i+item,y:i},stop:null};
 const labelY=Math.round((h-labelHeight)/2),labelTop=h-labelY-labelHeight;
 const capCentre=labelTop+ascender-capHeight/2,glyphY=Math.round((h-capCentre-g/2)*2)/2;
 const width=pillWidth(labelWidth),labelX=PILL.lead+g+PILL.gap,controls=width-i-item*2;
 return {width,glyph:{x:PILL.lead,y:glyphY},label:{x:labelX,y:labelY,w:Math.ceil(labelWidth),h:labelHeight},
  menu:{x:0,w:controls},toggle:{x:controls,y:i},stop:{x:controls+item,y:i}};
}
function pillContainer({width=COMPACT_WIDTH,height=PILL_HEIGHT,radius=PILL.radius}={}){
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
function circle(size,offset,color,opacity){
 const layer=CALayer.layer();layer.setFrame(NSMakeRect(offset,offset,size,size));layer.setCornerRadius(size/2);
 layer.setBackgroundColor(color.CGColor());layer.setOpacity(opacity);return layer;
}
function recordingGlyphs(){
 const g=PILL.glyph,inset=(LIGHT.box-g)/2,red=NSColor.systemRedColor();
 // Plain sublayers scale about their centre (a view's own layer scales from its corner).
 const light=layerView(LIGHT.box,LIGHT.box),halo=circle(g,inset,red,0),core=circle(g,inset,red,1);
 light.layer().setMasksToBounds(false);light.layer().addSublayer(halo);light.layer().addSublayer(core);
 const pause=layerView(g,g+1);
 const bars=[0,5].map(x=>{const bar=CALayer.layer();bar.setFrame(NSMakeRect(x,0,3,g+1));bar.setCornerRadius(1);pause.layer().addSublayer(bar);return bar;});
 return {light,halo,core,pause,bars};
}
// While paused the light stays put but goes still and grey, like a recording light switched off,
// because the Resume button beside it already says it is paused. When the pill shrinks to the dot
// alone there is no button, so pause bars show instead: colour alone is too weak a cue.
function pillGlyph(state,layout){
 if(state!=='paused')return 'red-dot';
 return layout.toggle?'grey-dot':'pause-bars';
}
// The grey matches macOS's secondary label colour. Layers hold a fixed CGColor, so a dynamic
// NSColor would stay in whichever mode was current when it was set: pick the shade per appearance
// and set it again whenever the pill's appearance changes.
function pausedGrey(dark){return dark?{white:1,alpha:0.55}:{white:0,alpha:0.5};}
function isDark(view){
 try{return String(view.effectiveAppearance().bestMatchFromAppearancesWithNames(['NSAppearanceNameAqua','NSAppearanceNameDarkAqua']))==='NSAppearanceNameDarkAqua';}
 catch(_){return false;}
}
// A hairline like the separators in Sketch's toolbar: fainter than the dimmed count.
function dividerGrey(dark){return dark?{white:1,alpha:0.25}:{white:0,alpha:0.2};}
function setDividerColor(view,dark){const c=dividerGrey(dark);view.layer().setBackgroundColor(NSColor.colorWithWhite_alpha(c.white,c.alpha).CGColor());}
function setGlyphColors(glyphs,paused,dark){
 const grey=pausedGrey(dark),greyColor=NSColor.colorWithWhite_alpha(grey.white,grey.alpha).CGColor();
 const light=paused?greyColor:NSColor.systemRedColor().CGColor();
 glyphs.core.setBackgroundColor(light);glyphs.halo.setBackgroundColor(light);
 for(const bar of glyphs.bars)bar.setBackgroundColor(greyColor);
}
// Hover like Sketch's own toolbar items (MSContextualToolbar.Item): a 28 pt circle behind the icon,
// black at 4.7% in light mode and white at 4.7% in dark mode, shown while the pointer is over it.
const HOVER={alpha:0.047};
function hoverFill(dark){return {white:dark?1:0,alpha:HOVER.alpha};}
// AppKit reports the pointer entering and leaving to an Objective-C object, so register one small
// class per plugin load. Each tracking area names its button in userInfo.
let hoverTracker=null;const hoverTargets={};let hoverKeys=0;
function tracker(){
 if(hoverTracker)return hoverTracker;
 const d=MOClassDescription.allocateDescriptionForClassWithName_superclass('ATLPillHover'+Date.now()+Math.floor(Math.random()*1e6),NSObject);
 const target=event=>{try{return hoverTargets[String(event.trackingArea().userInfo().objectForKey('key'))];}catch(_){return null;}};
 d.addInstanceMethodWithSelector_function(NSSelectorFromString('mouseEntered:'),function(event){const t=target(event);if(t)t(true);});
 d.addInstanceMethodWithSelector_function(NSSelectorFromString('mouseExited:'),function(event){const t=target(event);if(t)t(false);});
 hoverTracker=d.registerClass().new();return hoverTracker;
}
function controlButton(){
 const button=NSButton.alloc().initWithFrame(NSMakeRect(0,0,PILL.item,PILL.item));
 button.setTitle('');button.setImagePosition(1);
 try{button.setContentTintColor(NSColor.labelColor());}catch(_){}
 try{
  button.setBordered(false);button.setWantsLayer(true);
  const hover=CALayer.layer();hover.setFrame(NSMakeRect(0,0,PILL.item,PILL.item));hover.setCornerRadius(PILL.item/2);hover.setHidden(true);
  button.layer().insertSublayer_atIndex(hover,0);
  const key='b'+(++hoverKeys);hoverTargets[key]=inside=>{hover.setHidden(!inside||button.isHidden());};
  // Entered/exited (1), always active even when Sketch isn't frontmost (64), following the button's bounds (512).
  button.addTrackingArea(NSTrackingArea.alloc().initWithRect_options_owner_userInfo(NSMakeRect(0,0,0,0),1|64|512,tracker(),{key}));
  return {button,hover,key};
 }catch(_){
  // Without a hover tracker, fall back to AppKit's own hover border.
  button.setBezelStyle(11);button.setShowsBorderOnlyWhileMouseInside(true);
  return {button,hover:null,key:null};
 }
}
function setHoverColor(control,dark){if(!control.hover)return;const c=hoverFill(dark);control.hover.setBackgroundColor(NSColor.colorWithWhite_alpha(c.white,c.alpha).CGColor());}
function releaseHover(control){if(control.key)delete hoverTargets[control.key];}
function symbol(name,description,{size=PILL.symbol,weight=0.23}={}){
 try{
  const image=NSImage.imageWithSystemSymbolName_accessibilityDescription(name,description);
  const config=NSImageSymbolConfiguration.configurationWithPointSize_weight(size,weight);
  return image.imageWithSymbolConfiguration(config)||image;
 }catch(_){return null;}
}
// Play, pause and stop in the pill come from Central Icon System v1.35 (filled, stroke 1.5, radius 2,
// round join): the path data of each 24-pt icon. Drawn as template images so they take the button's
// tint and follow light and dark mode like the SF Symbols they replace.
const PILL_ICONS={
 play:['M9.24394 2.36758C7.41419 1.18362 5 2.49701 5 4.67639V19.3238C5 21.5032 7.41419 22.8166 9.24394 21.6326L20.5624 14.3089C22.2371 13.2253 22.2372 10.775 20.5624 9.69129L9.24394 2.36758Z'],
 pause:['M6.75 3C5.23122 3 4 4.23122 4 5.75V18.25C4 19.7688 5.23122 21 6.75 21H7.25C8.76878 21 10 19.7688 10 18.25V5.75C10 4.23122 8.76878 3 7.25 3H6.75Z','M16.75 3C15.2312 3 14 4.23122 14 5.75V18.25C14 19.7688 15.2312 21 16.75 21H17.25C18.7688 21 20 19.7688 20 18.25V5.75C20 4.23122 18.7688 3 17.25 3H16.75Z'],
 stop:['M17.0804 3H6.91957C6.38542 2.99999 5.93956 2.99998 5.57533 3.02974C5.19545 3.06078 4.83879 3.12789 4.50153 3.29973C3.98408 3.56338 3.56338 3.98408 3.29973 4.50153C3.12789 4.83879 3.06078 5.19545 3.02974 5.57533C2.99998 5.93956 2.99999 6.38541 3 6.91956V17.0804C2.99999 17.6146 2.99998 18.0604 3.02974 18.4247C3.06078 18.8046 3.12789 19.1612 3.29973 19.4985C3.56338 20.0159 3.98408 20.4366 4.50153 20.7003C4.83879 20.8721 5.19545 20.9392 5.57533 20.9703C5.93956 21 6.3854 21 6.91955 21H17.0805C17.6146 21 18.0604 21 18.4247 20.9703C18.8046 20.9392 19.1612 20.8721 19.4985 20.7003C20.0159 20.4366 20.4366 20.0159 20.7003 19.4985C20.8721 19.1612 20.9392 18.8046 20.9703 18.4247C21 18.0604 21 17.6146 21 17.0805V6.91955C21 6.3854 21 5.93956 20.9703 5.57533C20.9392 5.19545 20.8721 4.83879 20.7003 4.50153C20.4366 3.98408 20.0159 3.56338 19.4985 3.29973C19.1612 3.12789 18.8046 3.06078 18.4247 3.02974C18.0604 2.99998 17.6146 2.99999 17.0804 3Z']
};
function pillIconSVG(name){
 const paths=PILL_ICONS[name];if(!paths)return null;
 return '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">'+paths.map(d=>'<path d="'+d+'" fill="black"/>').join('')+'</svg>';
}
// NSImage reads SVG from macOS 14. Falls back to the matching SF Symbol if it can't.
function pillIcon(name,description,fallback){
 try{
  const data=NSString.stringWithString(pillIconSVG(name)).dataUsingEncoding(4),image=NSImage.alloc().initWithData(data);
  if(image){image.setSize(NSMakeSize(PILL.icon,PILL.icon));image.setTemplate(true);image.setAccessibilityDescription(description);return image;}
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
function setPulse(glyphs,on){
 const {halo,core}=glyphs;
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
function recordingIndicator({getWindow,onToggle,onFinish,onShowFolder,clock=Date.now,confirm=confirmFinish}){
 const container=pillContainer(),box=container.view,content=container.content;
 box.setIdentifier('timelapse-indicator');box.setAutoresizingMask(1|4|8);
 // Digits of equal width, so the count ticking up doesn't nudge the width either.
 // The frame count is set in SF Mono: equal-width digits, so it ticking up doesn't nudge the width.
 const font=NSFont.systemFontOfSize(PILL.font);
 let mono;try{mono=NSFont.monospacedSystemFontOfSize_weight(PILL.font,0);}catch(_){}
 if(!mono)mono=font;
 const label=NSTextField.labelWithString(''),countLabel=NSTextField.labelWithString(''),divider=layerView(DIVIDER.width,DIVIDER.height);
 for(const [field,f,color] of [[label,font,NSColor.labelColor()],[countLabel,mono,NSColor.secondaryLabelColor()]]){field.setFont(f);field.setTextColor(color);field.setLineBreakMode(4);}
 const glyphs=recordingGlyphs();
 // A transparent button over the status opens the menu.
 const button=NSButton.alloc().initWithFrame(NSMakeRect(0,0,DOT_WIDTH,PILL_HEIGHT));
 button.setBordered(false);button.setTitle('');button.setTransparent(true);
 const toggleControl=controlButton(),stopControl=controlButton(),toggleButton=toggleControl.button,stopButton=stopControl.button;
 stopButton.setImage(pillIcon('stop','Finish','stop.fill'));stopButton.setToolTip('Finish and create the video');stopButton.setAccessibilityLabel('Finish and create the video');
 for(const view of [glyphs.light,glyphs.pause,label,divider,countLabel,button,toggleButton,stopButton])content.addSubview(view);
 let status=null,dark=null,items=[],scannedAt=-Infinity,width=-1,key='',fullWidth=COMPACT_WIDTH,closed=false,metrics=null,placed=null,row=null;
 function run(action){if(action==='toggle')onToggle();if(action==='finish')onFinish();if(action==='folder')onShowFolder();}
 toggleButton.setCOSJSTargetFunction(()=>{if(status&&!closed)onToggle();});
 stopButton.setCOSJSTargetFunction(()=>{if(status&&!closed&&confirm(status)&&!closed)onFinish();});
 button.setCOSJSTargetFunction(()=>{
  if(!status||closed)return;
  const menu=NSMenu.alloc().initWithTitle('Artboard Time-lapse');menu.setAutoenablesItems(false);
  for(const entry of menuModel(status)){
   if(entry.separator){menu.addItem(NSMenuItem.separatorItem());continue;}
   const item=NSMenuItem.alloc().initWithTitle_action_keyEquivalent(entry.title,null,'');item.setEnabled(!!entry.action);
   if(entry.action){const action=entry.action;item.setCOSJSTargetFunction(()=>run(action));}
   menu.addItem(item);
  }
  menu.popUpMenuPositioningItem_atLocation_inView(null,NSMakePoint(0,-6),box);
 });
 function render(){
  const paused=status.state==='paused';
  const parts=pillTitleParts(status);let widestState=0;
  for(const state of ['Paused','Recording']){label.setStringValue(state);label.sizeToFit();widestState=Math.max(widestState,Number(label.frame().size.width));}
  label.setStringValue(parts.state);label.sizeToFit();countLabel.setStringValue(parts.count);countLabel.sizeToFit();
  row=pillStatusRow({stateWidth:Number(label.frame().size.width),widestState,countWidth:Number(countLabel.frame().size.width)});
  dark=isDark(box);setGlyphColors(glyphs,paused,dark);setDividerColor(divider,dark);for(const c of [toggleControl,stopControl])setHoverColor(c,dark);setPulse(glyphs,!paused);
  button.setToolTip('Artboard Time-lapse is '+(paused?'paused':'recording')+' “'+status.name+'”. Click for options.');
  toggleButton.setImage(paused?pillIcon('play','Resume','play.fill'):pillIcon('pause','Pause','pause.fill'));
  toggleButton.setToolTip(paused?'Resume recording':'Pause recording');toggleButton.setAccessibilityLabel(paused?'Resume recording':'Pause recording');
  button.setAccessibilityLabel('Time-lapse '+(paused?'paused':'recording')+', '+frameLabel(status.count));
  const size=label.frame().size;
  metrics={labelWidth:row.width,labelHeight:Number(size.height),ascender:Number(font.ascender()),capHeight:Number(font.capHeight())};
  fullWidth=pillWidth(metrics.labelWidth);
 }
 function place(window){
  const bounds=window.contentView().frame(),w=Number(bounds.size.width),h=Number(bounds.size.height);
  // Keep the current spot unless the window was resized (then start again from the centre).
  const prefer=placed&&placed.windowWidth===w?{x:placed.x}:null;
  const spot=placePill({items,width:w,full:fullWidth,prefer});
  if(spot.mode==='hidden'){box.setHidden(true);return;}
  placed={x:spot.x,windowWidth:w};
  const layout=pillLayout({...metrics,mode:spot.mode}),g=PILL.glyph;
  box.setFrame(NSMakeRect(spot.x,h-PILL_TOP-PILL_HEIGHT,layout.width,PILL_HEIGHT));
  content.setFrame(NSMakeRect(0,0,layout.width,PILL_HEIGHT));
  const spill=(LIGHT.box-g)/2;glyphs.light.setFrame(NSMakeRect(layout.glyph.x-spill,layout.glyph.y-spill,LIGHT.box,LIGHT.box));
  glyphs.pause.setFrame(NSMakeRect(layout.glyph.x,layout.glyph.y-0.5,g,g+1));
  const bars=pillGlyph(status.state,layout)==='pause-bars';glyphs.light.setHidden(bars);glyphs.pause.setHidden(!bars);
  for(const view of [label,divider,countLabel])view.setHidden(!layout.label);
  if(layout.label){
   const {x,y,h:lh}=layout.label;
   label.setFrame(NSMakeRect(x+row.state.x,y,row.state.w,lh));
   // SF Mono has different metrics: shift the count so both labels share a baseline.
   const ch=Number(countLabel.frame().size.height);countLabel.setFrame(NSMakeRect(x+row.count.x,y+baselineShift({height:lh,ascender:Number(font.ascender())},{height:ch,ascender:Number(mono.ascender())}),row.count.w,ch));
   // Centred on the same line as the dot: the middle of the state's capital letters.
   divider.setFrame(NSMakeRect(x+row.divider.x,layout.glyph.y+g/2-DIVIDER.height/2,DIVIDER.width,DIVIDER.height));
  }
  button.setFrame(NSMakeRect(layout.menu.x,0,layout.menu.w,PILL_HEIGHT));
  for(const [view,spot,control] of [[toggleButton,layout.toggle,toggleControl],[stopButton,layout.stop,stopControl]]){view.setHidden(!spot);if(!spot&&control.hover)control.hover.setHidden(true);if(spot)view.setFrame(NSMakeRect(spot.x,spot.y,PILL.item,PILL.item));}
  box.setHidden(false);
 }
 return {
  update(next){
   if(closed)return;
   const window=getWindow();if(!window)return;
   const textKey=[next.state,next.count].join('|');status=next;let resized=false;
   // Attach before colouring: until the pill is in the window it reports the app's appearance, not
   // the window's, and the first frame would be drawn in the wrong mode.
   if(!box.superview()||!box.window()||!window.isEqual(box.window())){box.removeFromSuperview();window.contentView().addSubview_positioned_relativeTo(box,1,null);scannedAt=-Infinity;setPulse(glyphs,status.state!=='paused');}
   if(textKey!==key){render();key=textKey;resized=true;}
   else if(isDark(box)!==dark){dark=!dark;setGlyphColors(glyphs,status.state==='paused',dark);setDividerColor(divider,dark);for(const c of [toggleControl,stopControl])setHoverColor(c,dark);}
   const now=clock(),contentWidth=Number(window.contentView().frame().size.width);
   if(contentWidth!==width||now-scannedAt>=RESCAN_MS){
    const current=box.isHidden()?null:{x:Number(box.frame().origin.x),w:Number(box.frame().size.width)};
    items=toolbarItems(window,current);scannedAt=now;width=contentWidth;place(window);
   }else if(resized)place(window);
  },
  close(){if(closed)return;closed=true;releaseHover(toggleControl);releaseHover(stopControl);box.removeFromSuperview();}
 };
}
module.exports={countdownRing,offer,settingsWindow,buildSettings,recordingIndicator,confirmFinish,missingRecording,savedBanner,bannerLayout,BANNER,placePill,menuModel,pillTitleParts,pillStatusRow,hoverFill,baselineShift,DIVIDER,dividerGrey,pillWidth,pillLayout,pillGlyph,pausedGrey,pillIconSVG,PILL_ICONS,PILL,LIGHT};
