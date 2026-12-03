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
// Recording indicator: a small capsule inside the recorded document's own window,
// placed in the widest empty stretch of Sketch's toolbar row. Sketch draws its
// toolbar in SwiftUI without an NSToolbar, so free space is found through the
// window's accessibility tree. Clicking the capsule opens Pause/Finish/Folder.
// Matches Sketch 2026.4's own toolbar groups: NSGlassEffectView, 36 pt tall, 8 pt from the top,
// corner radius 18, regular style, items 28 pt tall inset by 4 pt, system 13 pt text.
const PILL={top:8,height:36,radius:18,inset:4,item:28,font:13,textPadding:10};
const PILL_TOP=PILL.top,PILL_HEIGHT=PILL.height,COMPACT_WIDTH=PILL.height,ROW_BOTTOM=52,LEFT_RESERVED=90,RIGHT_RESERVED=8,GAP_PADDING=12,RESCAN_MS=10000;
function placePill({items,width,full,compact=COMPACT_WIDTH,left=LEFT_RESERVED,right=RIGHT_RESERVED,pad=GAP_PADDING}){
 if(!items.length)return full+2*pad<=width?{mode:'full',x:Math.round((width-full)/2)}:{mode:'hidden'};
 const spans=items.filter(i=>i.w>0&&i.x+i.w>left&&i.x<width-right).map(i=>[i.x,i.x+i.w]).sort((a,b)=>a[0]-b[0]);
 const gaps=[];let cursor=left;
 for(const [from,to] of spans){if(from>cursor)gaps.push([cursor,from]);cursor=Math.max(cursor,to);}
 if(width-right>cursor)gaps.push([cursor,width-right]);
 const middle=width/2,distance=g=>middle<g[0]?g[0]-middle:middle>g[1]?middle-g[1]:0;
 for(const [mode,size] of [['full',full],['compact',compact]]){
  const fitting=gaps.filter(g=>g[1]-g[0]>=size+2*pad).sort((a,b)=>distance(a)-distance(b)||(b[1]-b[0])-(a[1]-a[0]));
  if(fitting.length){const g=fitting[0];return {mode,x:Math.round(g[0]+(g[1]-g[0]-size)/2)};}
 }
 return {mode:'hidden'};
}
function frameLabel(count){return count===1?'1 frame':count+' frames';}
function pillTitle(status){return (status.state==='paused'?'Paused':'Recording')+' · '+status.count;}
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
function symbol(name,color,size){
 const image=NSImage.imageWithSystemSymbolName_accessibilityDescription(name,null);
 const config=NSImageSymbolConfiguration.configurationWithPointSize_weight(size,0).configurationByApplyingConfiguration(NSImageSymbolConfiguration.configurationWithPaletteColors(NSArray.arrayWithObject(color)));
 return image.imageWithSymbolConfiguration(config);
}
function pillWidth(contentWidth){return Math.ceil(contentWidth)+2*PILL.textPadding+2*PILL.inset;}
function pillContainer(){
 const rect=NSMakeRect(0,0,COMPACT_WIDTH,PILL_HEIGHT),Glass=NSClassFromString('NSGlassEffectView');
 if(Glass){
  // Same liquid glass Sketch uses for its tool groups (macOS 26 and later).
  const glass=Glass.alloc().initWithFrame(rect),content=NSView.alloc().initWithFrame(rect);
  glass.setCornerRadius(PILL.radius);glass.setContentView(content);
  return {view:glass,content,glass:true};
 }
 const box=NSBox.alloc().initWithFrame(rect);
 box.setBoxType(4);box.setTitlePosition(0);box.setBorderWidth(1);box.setCornerRadius(PILL.radius);
 box.setBorderColor(NSColor.separatorColor());box.setFillColor(NSColor.controlBackgroundColor());box.setContentViewMargins(NSMakeSize(0,0));
 return {view:box,content:box.contentView(),glass:false};
}
function recordingIndicator({getWindow,onToggle,onFinish,onShowFolder,clock=Date.now}){
 const container=pillContainer(),box=container.view;
 box.setIdentifier('timelapse-indicator');box.setAutoresizingMask(1|4|8);
 const button=NSButton.alloc().initWithFrame(NSMakeRect(PILL.inset,PILL.inset,COMPACT_WIDTH-2*PILL.inset,PILL.item));
 button.setBordered(false);button.setImagePosition(2);button.setImageHugsTitle(true);button.setFont(NSFont.systemFontOfSize(PILL.font));
 // Sketch's toolbar items use full-strength label colour, not the dimmed default of a borderless button.
 if(button.setContentTintColor)button.setContentTintColor(NSColor.labelColor());
 container.content.addSubview(button);
 const dots={recording:symbol('circle.fill',NSColor.systemRedColor(),8),paused:symbol('pause.fill',NSColor.secondaryLabelColor(),10)};
 let status=null,items=[],scannedAt=-Infinity,width=-1,key='',fullWidth=COMPACT_WIDTH,closed=false;
 function run(action){if(action==='toggle')onToggle();if(action==='finish')onFinish();if(action==='folder')onShowFolder();}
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
  const paused=status.state==='paused',title=pillTitle(status);
  button.setImage(paused?dots.paused:dots.recording);button.setTitle(' '+title);
  button.setToolTip('Artboard Time-lapse is '+(paused?'paused':'recording')+' “'+status.name+'”. Click for options.');
  button.setAccessibilityLabel('Time-lapse '+(paused?'paused':'recording')+', '+frameLabel(status.count));
  button.sizeToFit();fullWidth=pillWidth(Number(button.frame().size.width));
 }
 function place(window){
  const content=window.contentView(),bounds=content.frame(),w=Number(bounds.size.width),h=Number(bounds.size.height);
  const spot=placePill({items,width:w,full:fullWidth});
  if(spot.mode==='hidden'){box.setHidden(true);return;}
  const compact=spot.mode==='compact',pillW=compact?COMPACT_WIDTH:fullWidth;
  button.setImagePosition(compact?1:2);
  box.setFrame(NSMakeRect(spot.x,h-PILL_TOP-PILL_HEIGHT,pillW,PILL_HEIGHT));
  container.content.setFrame(NSMakeRect(0,0,pillW,PILL_HEIGHT));
  button.setFrame(NSMakeRect(PILL.inset,PILL.inset,pillW-2*PILL.inset,PILL.item));box.setHidden(false);
 }
 return {
  update(next){
   if(closed)return;
   const window=getWindow();if(!window)return;
   const textKey=[next.state,next.count].join('|');status=next;let resized=false;
   if(textKey!==key){render();key=textKey;resized=true;}
   if(!box.superview()||!box.window()||!window.isEqual(box.window())){box.removeFromSuperview();window.contentView().addSubview_positioned_relativeTo(box,1,null);scannedAt=-Infinity;}
   const now=clock(),contentWidth=Number(window.contentView().frame().size.width);
   if(contentWidth!==width||now-scannedAt>=RESCAN_MS){
    const current=box.isHidden()?null:{x:Number(box.frame().origin.x),w:Number(box.frame().size.width)};
    items=toolbarItems(window,current);scannedAt=now;width=contentWidth;place(window);
   }else if(resized)place(window);
  },
  close(){if(closed)return;closed=true;box.removeFromSuperview();}
 };
}
module.exports={offer,recordingIndicator,placePill,menuModel,pillTitle,pillWidth,PILL};
