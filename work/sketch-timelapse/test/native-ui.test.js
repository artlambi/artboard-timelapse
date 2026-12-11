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
// Toolbar-row items measured from Sketch 2026.4.1 (1920 pt window, both sidebars).
const measured=[[189,30],[242,38],[278,38],[330,30],[374,38],[410,38],[446,38],[498,30],[542,30],[586,30],[1477,38],[1513,38],[1565,81],[1669,38],[1705,38],[1833,32],[1879,30]].map(([x,w])=>({x,w}));
const shift=(items,from,by)=>items.map(i=>i.x>=from?{...i,x:i.x+by}:i);
test('the pill starts at the window centre when that spot is clear of every control',()=>{
 const {placePill}=fixture().ui;
 const spot=placePill({items:measured,width:1920,full:120});
 assert.equal(spot.mode,'full');assert.equal(spot.x,900);assert.ok(spot.x>=616+12&&spot.x+120<=1477-12,JSON.stringify(spot));
});
test('the pill stays put when Sketch\'s contextual toolbar grows or shrinks, and as the frame count widens it',()=>{
 const {placePill}=fixture().ui;
 // Nothing selected: the left tool groups end at 515. With a layer selected they extend to 616.
 const idle=measured.filter(i=>i.x<480||i.x>1400),selected=measured;
 const first=placePill({items:idle,width:1920,full:120});
 for(const items of [selected,idle,selected])assert.equal(placePill({items,width:1920,full:120,prefer:first}).x,first.x);
 assert.equal(placePill({items:selected,width:1920,full:128,prefer:first}).x,first.x,'the left edge holds as the count goes from 9 to 10');
 // A spot that was moved off-centre stays there too, instead of drifting back.
 assert.equal(placePill({items:selected,width:1920,full:120,prefer:{x:700}}).x,700);
});
test('when the toolbar grows into the pill, it moves the shortest distance to a clear spot',()=>{
 const {placePill}=fixture().ui;
 const blocked=measured.concat([{x:640,w:80}]);
 const spot=placePill({items:blocked,width:1920,full:120,prefer:{x:650}});
 assert.equal(spot.mode,'full');assert.equal(spot.x,720+12);
});
test('narrower windows keep the pill between the tool groups, then drop Stop and the label, then the controls, then hide it',()=>{
 const {placePill}=fixture().ui;
 const at=width=>placePill({items:shift(measured,1400,width-1920),width,full:184});
 const medium=at(1280);assert.equal(medium.mode,'full');assert.ok(medium.x>=628&&medium.x+184<=1477-640-12);
 const narrow=at(1150);assert.equal(narrow.mode,'compact');assert.ok(narrow.x>=628&&narrow.x+64<=1477-770-12,'dot and Pause stay between the tool groups: '+JSON.stringify(narrow));
 const tight=at(1080);assert.equal(tight.mode,'compact');assert.ok(tight.x>=90+12&&tight.x+64<=189-12,'falls back to the free strip beside the window buttons');
 assert.equal(placePill({items:[{x:90,w:840}],width:1000,full:184}).mode,'dot');
 assert.equal(placePill({items:[{x:90,w:900}],width:1000,full:184}).mode,'hidden');
});
test('without accessibility data the pill falls back to the window centre',()=>{
 const {placePill}=fixture().ui;
 assert.deepEqual(JSON.parse(JSON.stringify(placePill({items:[],width:1000,full:100}))),{mode:'full',x:450});
});
test('the pill menu offers the right controls for recording and paused states',()=>{
 const {menuModel,pillTitleParts}=fixture().ui;
 const recording=menuModel({state:'recording',name:'signal visual',count:12});
 assert.equal(recording[0].title,'signal visual · 12 frames');assert.equal(recording[0].enabled,false);
 assert.deepEqual(JSON.parse(JSON.stringify(recording.filter(e=>e.action).map(e=>[e.title,e.action]))),[['Pause Recording','toggle'],['Finish & Create Video','finish'],['Show Recording Folder','folder']]);
 const paused=menuModel({state:'paused',name:'A',count:1});
 assert.equal(paused[0].title,'A · 1 frame · paused');assert.equal(paused[2].title,'Resume Recording');
 assert.deepEqual({...pillTitleParts({state:'recording',count:3})},{state:'Recording',count:'3'});assert.deepEqual({...pillTitleParts({state:'paused',count:3})},{state:'Paused',count:'3'});
});
test('the pill uses the same glass group geometry as Sketch 2026.4\'s toolbar',()=>{
 const {PILL,pillWidth,pillLayout}=fixture().ui;
 // Measured from Sketch's own NSGlassEffectView tool groups: y 8, height 36, radius 18, 28 pt items inset by 4.
 assert.deepEqual([PILL.top,PILL.height,PILL.radius,PILL.inset,PILL.item,PILL.font],[8,36,18,4,28,13]);
 assert.equal(PILL.top+PILL.height,44);assert.equal(PILL.inset*2+PILL.item,PILL.height);
 assert.equal(pillWidth(90.2),91+13+8+6+6+28+28+4);
 // SF Pro 13 pt metrics as AppKit reports them: line box 16, ascender 12.38, cap height 9.14.
 const full=pillLayout({mode:'full',labelWidth:90.2,labelHeight:16,ascender:12.38,capHeight:9.14});
 const labelTop=36-full.label.y-full.label.h,capCentre=labelTop+12.38-9.14/2,dotCentre=36-(full.glyph.y+PILL.glyph/2);
 assert.ok(Math.abs(dotCentre-capCentre)<=0.25,`dot ${dotCentre} vs text ${capCentre}`);
 assert.equal(full.label.y,10);assert.equal(full.glyph.x,13);assert.equal(full.label.x,13+8+6);
 // Pause and Stop are 28 pt items, 4 pt from the right edge and centred vertically like Sketch's tools.
 assert.deepEqual(JSON.parse(JSON.stringify([full.toggle,full.stop])),[{x:full.width-4-56,y:4},{x:full.width-4-28,y:4}]);
 assert.ok(full.label.x+full.label.w+PILL.split<=full.toggle.x,'the label never runs under Pause');
 assert.deepEqual(JSON.parse(JSON.stringify(full.menu)),{x:0,w:full.toggle.x},'clicking the status opens the menu; the buttons keep their own clicks');
 const compact=pillLayout({mode:'compact',labelWidth:90,labelHeight:16,ascender:12.38,capHeight:9.14});
 assert.deepEqual(JSON.parse(JSON.stringify(compact)),{width:64,glyph:{x:14,y:14},label:null,menu:{x:0,w:32},toggle:{x:32,y:4},stop:null});
 const dot=pillLayout({mode:'dot',labelWidth:90,labelHeight:16,ascender:12.38,capHeight:9.14});
 assert.deepEqual(JSON.parse(JSON.stringify(dot)),{width:36,glyph:{x:14,y:14},label:null,menu:{x:0,w:36},toggle:null,stop:null});
});
test('the recording light\'s halo stays inside its box and clear of the label',()=>{
 const {PILL,LIGHT,pillLayout}=fixture().ui;
 const haloMax=PILL.glyph*LIGHT.halo.to,coreMax=PILL.glyph*Math.max(...LIGHT.beat.values);
 assert.ok(haloMax<=LIGHT.box&&coreMax<=LIGHT.box,'nothing is cut off by the light\'s box');
 const layout=pillLayout({mode:'full',labelWidth:90,labelHeight:16,ascender:12.38,capHeight:9.14});
 const centreX=layout.glyph.x+PILL.glyph/2,centreY=layout.glyph.y+PILL.glyph/2;
 assert.ok(centreX+haloMax/2<layout.label.x,'halo never touches the text');
 assert.ok(centreX-haloMax/2>0&&centreY-haloMax/2>0&&centreY+haloMax/2<PILL.height,'halo stays inside the pill');
 for(const track of [LIGHT.beat,LIGHT.halo.fade]){assert.equal(track.values.length,track.keyTimes.length);assert.equal(track.keyTimes.at(-1),1);}
 assert.equal(LIGHT.halo.fade.values.at(-1),0,'the halo fully fades before the next beat');
});

// The saved banner, exercised with a stand-in for Cocoa: every unknown call is a no-op.
function bannerFixture(windowWidth=1200){
 const any=(overrides={})=>new Proxy(overrides,{get:(t,k)=>k in t?t[k]:k===Symbol.toPrimitive?undefined:()=>any()});
 const buttons=[],added=[],removed=[],rings=[],arcs=[],timeouts=new Map();let next=1;
 const makeButton=()=>{const b=any({setCOSJSTargetFunction:fn=>b.click=fn,setToolTip:t=>b.tip=t});buttons.push(b);return b;};
 const makeBox=()=>{const box=any({contentView:()=>any(),removeFromSuperview:()=>removed.push(box)});return box;};
 const window=any({contentView:()=>any({frame:()=>({size:{width:windowWidth,height:800}}),addSubview_positioned_relativeTo:view=>added.push(view)})});
 const module={exports:{}};
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/native-ui.js'),'utf8'),{
  module,require:id=>id==='timers'?{setTimeout:(fn,ms)=>{const id=next++;timeouts.set(id,{fn,ms});return id;},clearTimeout:id=>timeouts.delete(id)}:{createFiber:()=>{let cb;return {onCleanup:fn=>cb=fn,cleanup:()=>cb&&cb()};}},
  NSMakeRect:(x,y,w,h)=>({x,y,w,h}),NSMakeSize:()=>({}),NSClassFromString:()=>null,NSBox:{alloc:()=>({initWithFrame:makeBox})},NSButton:{alloc:()=>({initWithFrame:makeButton})},
  NSTextField:{labelWithString:()=>any({frame:()=>({size:{width:380,height:16}})})},NSFont:{systemFontOfSize:()=>any()},NSColor:any(),NSImage:any(),NSImageSymbolConfiguration:any(),
  NSMakePoint:(x,y)=>({x,y}),NSView:{alloc:()=>({initWithFrame:frame=>{const view=any({layer:()=>layer,setFrame:f=>view.frame=f});const layer=any({addSublayer:l=>view.sublayer=l});rings.push(view);return view;}})},
  NSBezierPath:{bezierPath:()=>any({appendBezierPathWithArcWithCenter_radius_startAngle_endAngle_clockwise:(c,r,from,to,cw)=>arcs.push({c,r,from,to,cw})})},
  CAShapeLayer:{layer:()=>{const l=any({setStrokeEnd:v=>l.strokeEnd=v,addAnimation_forKey:(a,k)=>l.animations[k]=a});l.animations={};return l;}},
  CABasicAnimation:{animationWithKeyPath:key=>{const a=any({setFromValue:v=>a.from=v,setToValue:v=>a.to=v,setDuration:v=>a.duration=v});a.key=key;return a;}},
  CAMediaTimingFunction:any()
 });
 return {ui:module.exports,buttons,added,removed,timeouts,window,rings,arcs};
}
test('the saved banner lays out like Sketch\'s export banner: message, then Show in Finder, then close',()=>{
 const {bannerLayout,BANNER}=bannerFixture().ui;
 assert.equal(BANNER.height,33);assert.equal(BANNER.radius,16);assert.equal(BANNER.font,12);assert.equal(BANNER.bottom,12);
 const layout=JSON.parse(JSON.stringify(bannerLayout({labelWidth:380.4,labelHeight:15,areaWidth:1200})));
 assert.equal(layout.width,13+381+8+17+8+17+13);assert.equal(layout.x,Math.round((1200-layout.width)/2));assert.equal(layout.y,BANNER.bottom);
 assert.deepEqual(layout.label,{x:13,y:9,w:381,h:15});
 assert.deepEqual(layout.reveal,{x:13+381+8,y:8});assert.deepEqual(layout.close,{x:13+381+8+17+8,y:8});
 const canvas=bannerLayout({labelWidth:380,labelHeight:15,areaX:231,areaWidth:1426});
 assert.equal(canvas.x,Math.round(231+(1426-canvas.width)/2),'centred on the canvas, between the sidebars');
 const narrow=bannerLayout({labelWidth:900,labelHeight:15,areaWidth:500});
 assert.equal(narrow.width,500-32,'a long message is truncated to fit the window');
 assert.equal(bannerLayout({labelWidth:300,labelHeight:15,areaWidth:150}),null,'no banner when the window is too narrow');
});
test('the close button counts down: a ring fills clockwise from 12 o\'clock until the banner closes',()=>{
 const f=bannerFixture();
 f.ui.savedBanner({window:f.window,text:'Saved',onReveal(){},showFor:10000});
 assert.equal(f.rings.length,1);const ring=f.rings[0];
 assert.deepEqual(JSON.parse(JSON.stringify(f.arcs)),[{c:{x:10.5,y:10.5},r:8.2,from:90,to:-270,cw:true}],'starts at 12 o\'clock and goes clockwise');
 const fill=ring.sublayer.animations.countdown;
 assert.equal(fill.key,'strokeEnd');assert.equal(fill.from,0);assert.equal(fill.to,1);assert.equal(fill.duration,10,'lasts as long as the banner');
 assert.equal(ring.sublayer.strokeEnd,0);
 const [,close]=f.buttons;close.click();assert.equal(f.removed.length,1,'the close button still works with the ring under it');
});
test('the saved banner shows the file in Finder, closes on click or after a few seconds, and replaces an earlier one',()=>{
 const f=bannerFixture();let revealed=0;
 const first=f.ui.savedBanner({window:f.window,text:'Time-lapse saved',onReveal:()=>revealed++});
 assert.ok(first);assert.equal(f.added.length,1);
 const [reveal,close]=f.buttons;assert.equal(reveal.tip,'Show in Finder');assert.equal(close.tip,'Close');
 reveal.click();assert.equal(revealed,1);assert.equal(f.removed.length,1,'Show in Finder also closes the banner');
 reveal.click();assert.equal(revealed,1,'a closed banner ignores further clicks');
 f.ui.savedBanner({window:f.window,text:'Again',onReveal(){}});
 const [{fn,ms}]=f.timeouts.values();assert.equal(ms,f.ui.BANNER.showMs);fn();assert.equal(f.removed.length,2,'closes by itself');
 f.ui.savedBanner({window:f.window,text:'One',onReveal(){}});f.ui.savedBanner({window:f.window,text:'Two',onReveal(){}});
 assert.equal(f.removed.length,3,'a new banner replaces the previous one');
 f.buttons.at(-1).click();assert.equal(f.removed.length,4);assert.equal(f.timeouts.size,0);
 assert.equal(f.ui.savedBanner({window:null,text:'x',onReveal(){}}),null);
});
test('paused shows a grey dot beside the Resume button, but pause bars when the dot stands alone',()=>{
 const {pillLayout,pillGlyph}=fixture().ui,metrics={labelWidth:80,labelHeight:16,ascender:12,capHeight:9};
 for(const mode of ['full','compact'])assert.equal(pillGlyph('paused',pillLayout({...metrics,mode})),'grey-dot',mode);
 assert.equal(pillGlyph('paused',pillLayout({...metrics,mode:'dot'})),'pause-bars');
 for(const mode of ['full','compact','dot'])assert.equal(pillGlyph('recording',pillLayout({...metrics,mode})),'red-dot',mode);
});
test('the paused grey is dark on a light pill and light on a dark pill',()=>{
 const {pausedGrey}=fixture().ui,light=pausedGrey(false),dark=pausedGrey(true);
 assert.ok(light.white<0.5,'dark grey in light mode');assert.ok(dark.white>0.5,'light grey in dark mode');
 for(const c of [light,dark])assert.ok(c.alpha>0.4&&c.alpha<=1);
});
test('the pill\'s play, pause and stop icons come from Central Icon System as clean 24-pt SVGs',()=>{
 const {pillIconSVG,PILL_ICONS}=fixture().ui;
 assert.deepEqual(Object.keys(PILL_ICONS).sort(),['pause','play','stop']);
 for(const name of Object.keys(PILL_ICONS)){
  const svg=pillIconSVG(name);
  assert.match(svg,/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="24" height="24" viewBox="0 0 24 24">/);
  assert.ok(!/<rect/.test(svg),'no Figma background rects');
  assert.equal((svg.match(/<path /g)||[]).length,name==='pause'?2:1);
 }
 assert.equal(pillIconSVG('missing'),null);
});
test('the status row reserves room for "Recording", so toggling never moves the buttons, and the divider follows the state',()=>{
 const {pillStatusRow,DIVIDER}=fixture().ui,widestState=70,countWidth=26;
 const recording=pillStatusRow({stateWidth:70,widestState,countWidth}),paused=pillStatusRow({stateWidth:52.3,widestState,countWidth});
 assert.equal(recording.width,paused.width,'same width paused or recording');
 assert.equal(recording.width,70+DIVIDER.gap*2+DIVIDER.width+26);
 assert.equal(paused.divider.x,53+DIVIDER.gap,'the divider sits just after "Paused"');
 assert.equal(paused.count.x,paused.divider.x+DIVIDER.width+DIVIDER.gap);
 assert.ok(paused.count.x+paused.count.w<=paused.width,'the count stays inside the reserved width');
});
test('the divider is a faint hairline in light and dark mode',()=>{
 const {dividerGrey,pausedGrey,DIVIDER}=fixture().ui;
 assert.equal(DIVIDER.width,1);
 for(const dark of [false,true])assert.ok(dividerGrey(dark).alpha<pausedGrey(dark).alpha,'fainter than the dimmed grey');
});
test('the pill buttons hover like Sketch\'s toolbar items: a faint circle, black in light mode and white in dark',()=>{
 const {hoverFill}=fixture().ui;
 assert.deepEqual({...hoverFill(false)},{white:0,alpha:0.047});assert.deepEqual({...hoverFill(true)},{white:1,alpha:0.047});
});
test('the SF Mono count is raised or lowered to share the state label\'s baseline',()=>{
 const {baselineShift}=fixture().ui;
 assert.equal(baselineShift({height:16,ascender:12.4},{height:16,ascender:12.4}),0,'same metrics, no shift');
 const shift=baselineShift({height:16,ascender:12.4},{height:15,ascender:10.8});
 assert.ok(Math.abs((0+16-12.4)-(shift+15-10.8))<1e-9,'baselines line up');
});
