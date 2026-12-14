const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
// Cocoa is unavailable in Node. Exercise the real panel code with a zero-based
// scheduler matching Sketch's @skpm/timers (first setInterval returns 0).
function fixture(){
 const buttons=[],fibers=[],scheduled=new Map();let visible=false,next=0;
 const noop=()=>{};
 // Anything the code calls that a test doesn't care about answers with another stub.
 const stub=(extra={})=>new Proxy(extra,{get:(t,k)=>k in t?t[k]:(k==='then'?undefined:()=>stub())});
 const window=stub({contentView:()=>stub(),orderOut:()=>visible=false,close:()=>visible=false,orderFrontRegardless:()=>visible=true,makeKeyAndOrderFront:()=>{window.becameKey=true;visible=true;},isVisible:()=>visible,
  setFrameOrigin:p=>window.origin=p});
 const timers={setInterval:fn=>{const id=next++;scheduled.set(id,fn);return id;},clearInterval:id=>scheduled.delete(id)};
 const asyncAPI={createFiber:()=>{let cb;const fiber={onCleanup:fn=>cb=fn,cleanup:()=>cb&&cb()};fibers.push(fiber);return fiber;}};
 const makeButton=()=>{const b=stub({setTitle:t=>b.title=t,setCOSJSTargetFunction:fn=>b.click=fn,state:()=>0});buttons.push(b);return b;};
 // The Save in menu: items, the selected index, and its action.
 const popups=[];
 const makePopup=()=>{const p=stub({items:[],selected:-1,removeAllItems:()=>{p.items=[];},addItemWithTitle:t=>p.items.push(t),lastItem:()=>stub(),menu:()=>stub({addItem:()=>p.items.push('—')}),
  selectItemAtIndex:i=>p.selected=i,indexOfSelectedItem:()=>p.selected,setCOSJSTargetFunction:fn=>p.action=fn,pick:title=>{p.selected=p.items.filter(i=>i!=='—').indexOf(title);if(p.selected<0)throw Error('no item '+title);p.action();}});popups.push(p);return p;};
 const module={exports:{}};
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/native-ui.js'),'utf8'),{
  module,require:id=>id==='timers'?timers:asyncAPI,
  NSPanel:{alloc:()=>({initWithContentRect_styleMask_backing_defer:()=>window})},
  NSScreen:{mainScreen:()=>({visibleFrame:()=>({origin:{x:0,y:0},size:{width:1000,height:1000}})})},NSMakeRect:noop,NSMakePoint:(x,y)=>({x,y}),
  NSTextField:stub(),NSFont:stub(),NSColor:stub(),NSView:stub(),CALayer:stub(),NSApp:stub({isActive:()=>true}),NSButton:{alloc:()=>({initWithFrame:makeButton})},
  NSPopUpButton:{alloc:()=>({initWithFrame_pullsDown:makePopup})},NSMenuItem:stub(),NSWorkspace:stub(),NSMakeSize:noop
 });
 return {ui:module.exports,window,buttons,popups,fibers,scheduled,visible:()=>visible,tick:()=>Array.from(scheduled.values()).forEach(fn=>fn())};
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
test('narrower windows fall back to the light and Pause/Stop, then the light alone, then hide it',()=>{
 const {placePill,indicatorWidth,INDICATOR}=fixture().ui,full=indicatorWidth('full',37),compact=indicatorWidth('compact',0);
 assert.equal(compact,36+8+74);
 const spaced=free=>placePill({items:[{x:0,w:300},{x:300+free,w:300}],width:600+free,full,left:0,right:0});
 assert.equal(spaced(full+24).mode,'full');
 assert.equal(spaced(full+23).mode,'compact');assert.equal(spaced(compact+24).mode,'compact');
 assert.equal(spaced(compact+23).mode,'dot');assert.equal(spaced(INDICATOR.light+24).mode,'dot');
 assert.equal(spaced(INDICATOR.light+23).mode,'hidden');
});
test('without accessibility data the pill falls back to the window centre',()=>{
 const {placePill}=fixture().ui;
 assert.deepEqual(JSON.parse(JSON.stringify(placePill({items:[],width:1000,full:100}))),{mode:'full',x:450});
});
test('the pill menu offers the right controls for recording and paused states',()=>{
 const {menuModel,countText}=fixture().ui;
 const recording=menuModel({state:'recording',name:'signal visual',count:12});
 assert.equal(recording[0].title,'signal visual · 12 frames');assert.equal(recording[0].enabled,false);
 assert.deepEqual(JSON.parse(JSON.stringify(recording.filter(e=>e.action).map(e=>[e.title,e.action]))),[['Pause Recording','toggle'],['Finish & Create Video','finish'],['Show Recording Folder','folder'],['Move Recording…','move'],['Trash Recording…','trash']]);
 const paused=menuModel({state:'paused',name:'A',count:1});
 assert.equal(paused[0].title,'A · 1 frame · paused');assert.ok(paused.at(-2).separator,'Trash comes after a separator');assert.equal(paused[2].title,'Resume Recording');
 assert.equal(countText({state:'recording',count:120}),'120f');assert.equal(countText({state:'paused',count:1}),'1f');
});
test('the indicator matches Sketch 2026.4\'s glass groups and the mockup: a 36 pt light, then the capsule 8 pt after it',()=>{
 const {PILL,INDICATOR,indicatorLayout,capsuleWidth}=fixture().ui;
 // Measured from Sketch's own NSGlassEffectView tool groups: y 8, height 36, radius 18, 8 pt apart.
 assert.deepEqual([PILL.top,PILL.height,PILL.radius,INDICATOR.gap,INDICATOR.light],[8,36,18,8,36]);
 // The mockup: "120f" is 37 pt wide and the capsule 127 pt; dividers at 36 and 70, the text ending 13 pt from the end.
 assert.equal(capsuleWidth('full',37),127);
 const full=JSON.parse(JSON.stringify(indicatorLayout({mode:'full',textWidth:37})));
 assert.deepEqual(full,{width:36+8+127,capsule:{x:44,w:127},toggle:{x:4,y:4},stop:{x:38,y:4},dividers:[{x:36,y:10},{x:70,y:10}],text:{right:114,w:37}});
 const compact=JSON.parse(JSON.stringify(indicatorLayout({mode:'compact',textWidth:37})));
 assert.deepEqual(compact,{width:36+8+74,capsule:{x:44,w:74},toggle:{x:4,y:4},stop:{x:38,y:4},dividers:[{x:36,y:10}],text:null});
 assert.deepEqual(JSON.parse(JSON.stringify(indicatorLayout({mode:'dot',textWidth:37}))),{width:36,capsule:null,toggle:null,stop:null,dividers:[],text:null});
 // The count is last, so a wider count only moves the capsule's end: the buttons stay put.
 const wider=indicatorLayout({mode:'full',textWidth:46});
 assert.deepEqual([wider.toggle.x,wider.stop.x],[4,38]);assert.equal(wider.text.right-wider.text.w,full.text.right-full.text.w);
});
test('the light\'s 8 pt dot and its rippling halo stay inside the 36 pt circle',()=>{
 const {INDICATOR,LIGHT}=fixture().ui;
 assert.equal(INDICATOR.dot,8);
 assert.ok(INDICATOR.dot*LIGHT.halo.to<INDICATOR.light,'the halo stays inside the circle');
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
test('paused shows a grey dot beside the Resume button, but pause bars when the light stands alone',()=>{
 const {indicatorLayout,pillGlyph}=fixture().ui,at=mode=>indicatorLayout({mode,textWidth:37});
 for(const mode of ['full','compact'])assert.equal(pillGlyph('paused',at(mode)),'grey-dot',mode);
 assert.equal(pillGlyph('paused',at('dot')),'pause-bars');
 for(const mode of ['full','compact','dot'])assert.equal(pillGlyph('recording',at(mode)),'red-dot',mode);
});
test('colours follow the mockup in light mode and invert sensibly in dark mode',()=>{
 const {pausedGrey,lightRed,dividerTones,inkTone,INDICATOR}=fixture().ui;
 assert.deepEqual(Array.from(lightRed(false)),[255,56,60],'#FF383C');
 assert.deepEqual({...pausedGrey(false)},{white:0,alpha:0.3},'translucent black, close to #B3B3B3 on a light toolbar');assert.ok(pausedGrey(true).white>0.5);
 assert.deepEqual(JSON.parse(JSON.stringify(dividerTones(false))),[{white:0,alpha:0.1},{white:1,alpha:0.5}],'etched: black 10% then white 50%');
 assert.deepEqual({...inkTone(false)},{white:0,alpha:0.7});assert.deepEqual({...inkTone(true)},{white:1,alpha:0.7});
 assert.deepEqual([INDICATOR.font,INDICATOR.weight,INDICATOR.kern,INDICATOR.icon],[13,0.23,1,14],'SF Mono 13 Medium, 1 pt tracking, 14 pt icons');
});
test('the play, pause and stop icons are the mockup\'s 16 pt Central Icon System SVGs',()=>{
 const {pillIconSVG,PILL_ICONS}=fixture().ui;
 assert.deepEqual(Object.keys(PILL_ICONS).sort(),['pause','play','stop']);
 for(const name of Object.keys(PILL_ICONS)){
  const svg=pillIconSVG(name);
  assert.match(svg,/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="16" height="16" viewBox="0 0 16 16">/);
  assert.equal((svg.match(/<path /g)||[]).length,name==='pause'?2:1);
 }
 assert.equal(pillIconSVG('missing'),null);
});
test('the pill buttons hover like Sketch\'s toolbar items: a faint circle, black in light mode and white in dark',()=>{
 const {hoverFill}=fixture().ui;
 assert.deepEqual({...hoverFill(false)},{white:0,alpha:0.047});assert.deepEqual({...hoverFill(true)},{white:1,alpha:0.047});
});
test('tooltips name each control, and the frame count says how long the video will be',()=>{
 const {tooltipText,videoLength}=fixture().ui,rec={state:'recording',count:120,name:'Home'},paused={...rec,state:'paused'};
 assert.equal(tooltipText('light',rec),null,'the light has no tooltip');
 assert.equal(tooltipText('toggle',rec).title,'Pause Recording');assert.equal(tooltipText('toggle',paused).title,'Resume Recording');
 assert.equal(tooltipText('stop',rec).title,'Finish & Create Video');
 assert.deepEqual({...tooltipText('count',rec)},{title:'120 frames',detail:'14 s of video'});
 // The video holds its last frame for 2 s, as video.js encodes it.
 assert.deepEqual([videoLength(0),videoLength(1),videoLength(25),videoLength(125),videoLength(600),videoLength(6150),videoLength(10,10,0)],['0 s','2.1 s','4.5 s','14 s','1:02','10:17','1 s']);
});
test('a tooltip matches Sketch\'s: a 25 pt glass capsule with its two shadows, 11 pt padding, centred under its item and kept inside the window',()=>{
 const {tooltipLayout,TOOLTIP}=fixture().ui;
 assert.deepEqual([TOOLTIP.height,TOOLTIP.pad,TOOLTIP.below,TOOLTIP.font],[25,11,4,11]);
 // As in Sketch's MSQuickTooltipViewController: a sharp edge shadow and a soft drop shadow.
 assert.deepEqual(JSON.parse(JSON.stringify(TOOLTIP.shadows)),[{opacity:0.2,radius:0.5,y:0},{opacity:0.22,radius:15,y:-5}]);
 const both=JSON.parse(JSON.stringify(tooltipLayout({titleWidth:50,detailWidth:60,centre:300,windowWidth:1000})));
 assert.deepEqual(both,{x:232,width:137,title:{x:11,w:50},detail:{x:66,w:60}});
 const single=tooltipLayout({titleWidth:50,detailWidth:0,centre:300,windowWidth:1000});
 assert.equal(single.width,72);assert.equal(single.detail,null);
 assert.equal(tooltipLayout({titleWidth:50,detailWidth:0,centre:10,windowWidth:1000}).x,8,'clamped at the left');
 assert.equal(tooltipLayout({titleWidth:50,detailWidth:0,centre:995,windowWidth:1000}).x,1000-8-72,'clamped at the right');
});

test('settings show the save folder by name, with its location shortened to ~, and explain each recording mode',()=>{
 const {folderParts,MODE_NOTES}=fixture().ui;
 assert.deepEqual({...folderParts('/Users/me/Dropbox/Design/Time-lapses','/Users/me')},{name:'Time-lapses',where:'~/Dropbox/Design'});
 assert.deepEqual({...folderParts('/Volumes/Work/Time-lapses','/Users/me')},{name:'Time-lapses',where:'/Volumes/Work'});
 assert.equal(folderParts(null).name,'Not chosen yet');
 assert.deepEqual(Object.keys(MODE_NOTES).sort(),['ask','auto','manual']);
});

test('the Record prompt opens centred over its document window, or the screen without one',()=>{
 const {centreOver,offerText}=fixture().ui;
 const screen={origin:{x:0,y:0},size:{width:1000,height:800}};
 assert.deepEqual({...centreOver({origin:{x:100,y:50},size:{width:1200,height:900}},{width:340,height:180},screen)},{x:530,y:410});
 assert.deepEqual({...centreOver(null,{width:340,height:180},screen)},{x:330,y:310});
 assert.match(offerText({resume:false,name:'Logo'}).body,/“Logo”/);
 assert.equal(offerText({resume:true,name:'Logo'}).accept,'Continue');
});
test('the Record prompt is placed over the document window when it opens',()=>{
 const f=fixture();
 f.ui.offer({name:'Test',getWindow:()=>({frame:()=>({origin:{x:0,y:0},size:{width:1000,height:1000}})}),isAvailable:()=>true,isVisible:()=>true,onDismiss(){},onAccept(){}});
 assert.equal(f.visible(),true);assert.equal(f.window.origin.x,320,'centred across the window');assert.notEqual(f.window.becameKey,true,'never takes focus on its own');
});

test('the Record prompt saves where its Save in menu points, and Choose… adds the picked folder',()=>{
 const f=fixture();const accepted=[];let chosen='/Drive/Mesh/Telegram';
 const destination={folders:['/Pictures/Screenshots','/Drive/Mesh/Other'],titles:folders=>folders.map(x=>x.split('/').pop()),where:x=>x.startsWith('/Drive')?'Google Drive':'Only on this Mac',choose:()=>chosen};
 f.ui.offer({name:'Header',destination,isAvailable:()=>true,isVisible:()=>true,onDismiss(){},onAccept:(automatic,folder)=>accepted.push({automatic,folder})});
 const [menu]=f.popups;
 assert.deepEqual(menu.items,['Screenshots','Other','—','Choose…'],'suggested first, then the others, then Choose…');assert.equal(menu.selected,0);
 menu.pick('Choose…');
 assert.deepEqual(menu.items,['Telegram','Screenshots','Other','—','Choose…'],'the picked folder joins the top of the menu');assert.equal(menu.selected,0);
 f.buttons.find(b=>b.title==='Record').click();
 assert.deepEqual(accepted,[{automatic:false,folder:'/Drive/Mesh/Telegram'}]);
});
test('cancelling Choose… keeps the folder that was selected',()=>{
 const f=fixture();const accepted=[];
 const destination={folders:['/a/One','/b/Two'],titles:folders=>folders.map(x=>x.split('/').pop()),where:()=>'',choose:()=>null};
 f.ui.offer({name:'Header',destination,isAvailable:()=>true,isVisible:()=>true,onDismiss(){},onAccept:(_,folder)=>accepted.push(folder)});
 const [menu]=f.popups;menu.pick('Two');menu.pick('Choose…');
 assert.equal(menu.selected,1);f.buttons.find(b=>b.title==='Record').click();assert.deepEqual(accepted,['/b/Two']);
});
test('a prompt opened from the menu has no “always” checkbox, and continuing shows where it is saved',()=>{
 const f=fixture();const accepted=[];
 f.ui.offer({manual:true,name:'Header',destination:{folders:['/a/One'],titles:x=>x,where:()=>'',choose:()=>null},isAvailable:()=>true,isVisible:()=>true,onDismiss(){},onAccept:(automatic,folder)=>accepted.push({automatic,folder})});
 assert.equal(f.buttons.some(b=>/Always/.test(b.title||'')),false);
 f.buttons.find(b=>b.title==='Record').click();assert.deepEqual(accepted,[{automatic:false,folder:'/a/One'}]);
 const g=fixture();let folder='unset';
 g.ui.offer({resume:true,name:'Header',savedIn:{title:'Telegram',path:'/Drive/Telegram',where:'Google Drive'},isAvailable:()=>true,isVisible:()=>true,onDismiss(){},onAccept:(_,f2)=>folder=f2});
 assert.equal(g.popups.length,0,'no menu when continuing');g.buttons.find(b=>b.title==='Continue').click();assert.equal(folder,null);
});

test('the review window fits the screen: a smaller snapshot on short screens, capped on tall ones',()=>{
 const {reviewLayout,REVIEW}=fixture().ui;
 const tall=reviewLayout(1400),laptop=reviewLayout(860),tiny=reviewLayout(500);
 assert.equal(tall.image,REVIEW.maxImage);assert.ok(laptop.height<=860-60,'fits a laptop with room to spare: '+laptop.height);
 assert.equal(tiny.image,REVIEW.minImage);
 for(const l of [tall,laptop,tiny])assert.ok(l.imageTop<l.stripTop&&l.stripTop<l.rowTop&&l.rowTop<l.dividerTop&&l.dividerTop<l.footTop&&l.footTop<l.height);
});

test('trim strip: pressing near a handle grabs it, elsewhere scrubs',()=>{
 const {stripHit}=fixture().ui,g={unit:10,pad:14,grab:6,start:2,end:5};
 // Start edge at 14+20=34, end edge at 14+60=74.
 assert.equal(stripHit(25,g),'start');assert.equal(stripHit(38,g),'start');
 assert.equal(stripHit(80,g),'end');assert.equal(stripHit(70,g),'end');
 assert.equal(stripHit(55,g),'scrub');assert.equal(stripHit(5,g),'scrub');
 // One snapshot kept: both handles within reach, the nearer one wins.
 const one={unit:4,pad:14,grab:6,start:3,end:3};
 assert.equal(stripHit(20,one),'start');assert.equal(stripHit(35,one),'end');
});
test('trim strip: dragged handles stop at each other and clear the end at the last snapshot',()=>{
 const {dragTrim}=fixture().ui,g={unit:10,pad:14,n:10},edit={start:2,end:5,leftOut:[]};
 assert.deepEqual(JSON.parse(JSON.stringify(dragTrim(edit,'start',14+40,g))),{edit:{...edit,start:4},at:4});
 assert.equal(dragTrim(edit,'start',14+90,g).edit.start,5,'start stops at the end');
 assert.equal(dragTrim(edit,'start',-50,g).edit.start,0);
 assert.deepEqual(JSON.parse(JSON.stringify(dragTrim(edit,'end',14+80,g))),{edit:{...edit,end:7},at:7});
 assert.equal(dragTrim(edit,'end',14,g).edit.end,2,'end stops at the start');
 assert.equal(dragTrim(edit,'end',14+500,g).edit.end,null,'dragged to the last snapshot: open end');
});
test('fine trimming scales pointer travel without a jump, and leaves wide snapshots alone',()=>{
 const {fineX,dragTrim}=fixture().ui;
 // 300 snapshots across 712 points: about 2.4 points each; fine mode makes each 10 points of travel.
 const unit=712/300,f={anchorX:200,anchorEdge:214,unit};
 assert.equal(fineX(200,f),214,'no jump when fine mode starts');
 assert.ok(Math.abs(fineX(230,f)-(214+30*unit/10))<1e-9);
 const g={unit,pad:14,n:300},edit={start:84,end:null,leftOut:[]};
 const steps=[0,10,20,30].map(dx=>dragTrim(edit,'start',fineX(200+dx,{anchorX:200,anchorEdge:14+84*unit,unit}),g).edit.start);
 assert.deepEqual(steps,[84,85,86,87],'one snapshot per 10 points');
 assert.equal(fineX(260,{anchorX:200,anchorEdge:100,unit:40}),160,'already 10+ points per snapshot: unchanged');
});

// The review window's playback, run on a stand-in for Cocoa: unknown calls answer with another
// stand-in (0 as a number), buttons and the timer record what is done to them, and the clock is ours.
function reviewFixture(count=10){
 const stub=(o={})=>new Proxy(o,{get:(t,k)=>k in t?t[k]:k===Symbol.toPrimitive?()=>0:k==='then'?undefined:()=>stub()});
 const buttons=[],timers=[],heads=[];let now=1000,methods={},modal=null;
 const makeButton=()=>{const b=stub({setTitle:t=>b.title=t,setKeyEquivalent:k=>b.key=k,setCOSJSTargetFunction:fn=>b.press=fn,setImage:i=>b.icon=i&&i.symbol,setRefusesFirstResponder:v=>b.unfocusable=v});buttons.push(b);return b;};
 // Every CALayer is recorded; the playhead is the one drawn 3 points wide across the strip.
 const layers=[];const makeLayer=()=>{const l=stub({setFrame:f=>{l.frame=f;if(f&&f.w===3&&f.y===0&&f.h>40)heads.push(f.x);},setSublayers:()=>{l.cleared=(l.cleared||0)+1;}});layers.push(l);return l;};
 class FakeDate extends Date{static now(){return now;}}
 const module={exports:{}};
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/native-ui.js'),'utf8'),{
  module,require:id=>id==='./review'?require('../src/review'):id==='timers'?{}:{},Date:FakeDate,Math,
  NSMakeRect:(x,y,w,h)=>({x,y,w,h}),NSMakeSize:()=>({}),NSMakePoint:(x,y)=>({x,y}),
  NSButton:{alloc:()=>({initWithFrame:makeButton})},
  NSImage:stub({imageWithSystemSymbolName_accessibilityDescription:name=>stub({symbol:name,imageWithSymbolConfiguration:()=>null}),alloc:()=>stub()}),
  CALayer:{layer:makeLayer},NSView:{alloc:()=>({initWithFrame:()=>stub({layer:makeLayer})})},
  MOClassDescription:{allocateDescriptionForClassWithName_superclass:()=>({addInstanceMethodWithSelector_function:(sel,fn)=>methods[sel]=fn,registerClass:()=>({new:()=>stub({tick:()=>methods['tick:']()})})})},
  NSSelectorFromString:s=>s,
  NSTimer:{timerWithTimeInterval_target_selector_userInfo_repeats:(interval,target,sel,info,repeats)=>{const t={interval,target,sel,repeats,live:true,invalidate(){t.live=false;}};timers.push(t);return t;}},
  NSRunLoop:{currentRunLoop:()=>({addTimer_forMode:(t,mode)=>t.mode=mode})},NSRunLoopCommonModes:'common',
  NSApp:stub({runModalForWindow:()=>modal&&modal(),stopModalWithCode:()=>{}}),
  NSTextField:stub(),NSFont:stub(),NSColor:stub(),NSImageView:stub(),NSScreen:stub(),NSSlider:stub(),NSBox:stub(),NSWindow:stub(),
  NSImageSymbolConfiguration:stub(),NSCursor:stub(),CATransaction:stub(),NSObject:{},log:()=>{}
 });
 const frames=Array.from({length:count},(_,i)=>({file:'frame-'+String(i+1).padStart(6,'0')+'.jpg',capturedAt:Date.UTC(2026,11,14,9,0,i*5)}));
 const named=title=>buttons.findLast(b=>b.title===title||b.icon===title);
 return {ui:module.exports,frames,buttons,named,timers,heads,layers,
  tick:ms=>{now+=ms;const t=timers.at(-1);if(t&&t.live)t.target.tick();},
  modal:fn=>modal=fn};
}
test('Play in the review window: a timer in the common modes moves through the kept snapshots and stops at the end',()=>{
 const f=reviewFixture(10),r=f.ui.buildReview({name:'Rec',folder:'/tmp',frames:f.frames,edit:{from:null,to:null,leftOut:[f.frames[2].file]}});
 const play=f.named('play.fill');assert.equal(play.key,' ','Space plays');
 play.press();assert.equal(r.playing(),true);
 const t=f.timers[0];assert.equal(t.mode,'common','ticks inside the modal session');assert.equal(t.repeats,true);assert.equal(t.interval,0.05);
 assert.equal(play.icon,'pause.fill','the button becomes Pause');
 f.tick(100);f.tick(100);
 const shownAfterTwo=f.heads.at(-1);
 f.tick(2000);assert.equal(r.playing(),false,'stops on the last kept snapshot');assert.equal(t.live,false,'and the timer is invalidated');
 assert.equal(play.icon,'play.fill','back to Play');
 assert.ok(f.heads.at(-1)>shownAfterTwo,'the playhead moved on');
});
test('stepping, Leave Out, I and O pause playback first; closing the window stops it',()=>{
 const f=reviewFixture(10),r=f.ui.buildReview({name:'Rec',folder:'/tmp',frames:f.frames,edit:null});
 for(const action of ['chevron.right','chevron.left','eye.slash','i','o']){
  f.named('play.fill').press();assert.equal(r.playing(),true);
  f.tick(300);const before=f.timers.at(-1);
  f.named(action).press();
  assert.equal(r.playing(),false,action+' stops playback');assert.equal(before.live,false);
  if(action==='eye.slash'){f.tick(500);assert.deepEqual(r.read().leftOut.length,1,'one snapshot left out, the one on screen');}
 }
 f.modal(()=>{f.named('play.fill').press();return 1001;});
 f.ui.reviewWindow({name:'Rec',folder:'/tmp',frames:f.frames,edit:null});
 assert.equal(f.timers.at(-1).live,false,'closing the window invalidates the timer');
});
test('no review button takes keyboard focus, so Space always reaches Play',()=>{
 const f=reviewFixture(5);f.ui.buildReview({name:'Rec',folder:'/tmp',frames:f.frames,edit:null});
 assert.ok(f.buttons.length>=8);for(const b of f.buttons)assert.equal(b.unfocusable,true,(b.title||b.icon)+' refuses focus');
});
test('playing redraws only the playhead: the cuts are rebuilt only when the edit changes',()=>{
 const f=reviewFixture(10);f.ui.buildReview({name:'Rec',folder:'/tmp',frames:f.frames,edit:{from:null,to:null,leftOut:[f.frames[5].file]}});
 const cleared=()=>f.layers.reduce((n,l)=>n+(l.cleared||0),0),start=cleared();
 f.named('play.fill').press();for(let i=0;i<5;i++)f.tick(100);
 assert.equal(cleared(),start,'no layers rebuilt while playing');
 f.named('eye.slash').press();assert.ok(cleared()>start,'leaving one out redraws the cuts');
});
