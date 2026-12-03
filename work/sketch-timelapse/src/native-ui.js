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
function recordingControls({onToggle,onFinish,isVisible}){
 const window=panel(104),title=label(window,'',18,68,324,22,13),detail=label(window,'',18,47,324,20,11);
 const toggle=button(window,'Pause',132,10,94,onToggle);button(window,'Finish',238,10,104,onFinish);let last='';
 return {update(status){
  const key=[status.state,status.name,status.count].join('|');
  if(key!==last){title.setStringValue((status.state==='paused'?'Paused · ':'Recording · ')+status.name);detail.setStringValue(status.count+' saved frames');toggle.setTitle(status.state==='paused'?'Resume':'Pause');last=key;}
  if(isVisible())window.orderFrontRegardless();else window.orderOut(null);
 },close(){window.orderOut(null);window.close();}};
}
module.exports={offer,recordingControls};
