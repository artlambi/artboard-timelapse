const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
// Cocoa is unavailable in Node. Exercise the real panel code with a zero-based
// scheduler matching Sketch's @skpm/timers (first setInterval returns 0).
function fixture(){
 const buttons=[],fibers=[],scheduled=new Map();let visible=false,next=0;
 const noop=()=>{};
 const window={setTitle:noop,setFloatingPanel:noop,setHidesOnDeactivate:noop,setReleasedWhenClosed:noop,setFrameTopLeftPoint:noop,
  contentView:()=>({addSubview:noop}),orderOut:()=>visible=false,close:()=>visible=false,orderFrontRegardless:()=>visible=true,makeKeyAndOrderFront:()=>visible=true};
 const timers={setInterval:fn=>{const id=next++;scheduled.set(id,fn);return id;},clearInterval:id=>scheduled.delete(id)};
 const asyncAPI={createFiber:()=>{let cb;const fiber={onCleanup:fn=>cb=fn,cleanup:()=>cb&&cb()};fibers.push(fiber);return fiber;}};
 const makeButton=()=>{const b={setTitle:t=>b.title=t,setBezelStyle:noop,setCOSJSTargetFunction:fn=>b.click=fn,setButtonType:noop,state:()=>0};buttons.push(b);return b;};
 const module={exports:{}};
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/native-ui.js'),'utf8'),{
  module,require:id=>id==='timers'?timers:asyncAPI,
  NSPanel:{alloc:()=>({initWithContentRect_styleMask_backing_defer:()=>window})},
  NSScreen:{mainScreen:()=>({visibleFrame:()=>({origin:{x:0,y:0},size:{width:1000,height:1000}})})},NSMakeRect:noop,NSMakePoint:noop,
  NSTextField:{labelWithString:()=>({setFrame:noop,setFont:noop,setLineBreakMode:noop})},NSFont:{systemFontOfSize:noop},NSButton:{alloc:()=>({initWithFrame:makeButton})}
 });
 return {ui:module.exports,buttons,fibers,scheduled,visible:()=>visible,tick:()=>Array.from(scheduled.values()).forEach(fn=>fn())};
}
for(const action of ['Not now','Record','runtime cleanup'])test(`${action} permanently closes a prompt when its timer ID is zero`,()=>{
 const f=fixture();let dismissed=0,accepted=0;
 f.ui.offer({name:'Test',isAvailable:()=>true,isVisible:()=>true,onDismiss:()=>dismissed++,onAccept:()=>accepted++});
 const lateTick=f.scheduled.get(0);assert.equal(f.visible(),true);
 if(action==='runtime cleanup')f.fibers[0].cleanup();else f.buttons.find(b=>b.title===action).click();
 assert.equal(f.visible(),false);f.tick();assert.equal(f.visible(),false,'a closed prompt must not reappear on its next timer tick');
 assert.equal(f.scheduled.size,0,'the timer must be cancelled, including ID zero');
 lateTick();assert.equal(f.visible(),false,'a previously queued tick must also respect closure');
 assert.equal(dismissed,action==='Not now'?1:0);assert.equal(accepted,action==='Record'?1:0);
});
