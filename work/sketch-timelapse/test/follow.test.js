const test=require('node:test'),assert=require('node:assert/strict');
const {root,png,target}=require('./helpers');const {createSession,loadSession}=require('../src/session');
const {createRecorder}=require('../src/recorder');const {findEditedTarget}=require('../src/follow');
const page={type:'Page'};
const a={id:'A',name:'A',isFrame:true,parent:page,frame:{width:3,height:3}};
const b={...a,id:'B',name:'B'};
const doc={id:'doc',pages:[{layers:[a,b]}],selectedLayers:{layers:[b]}};
const change=(path,type=1)=>({path,type});
test('edit routing follows artwork changes, not selection, duplication, naming or canvas position',()=>{
 for(const c of [change('pages[0].layers[1].name'),change('pages[0].layers[1].frame.x'),change('pages[0].layers[1].isSelected'),change('pages[0].layers[1]',3),change('pages[0].layers[1]',2)])assert.equal(findEditedTarget(doc,[c]),null);
 assert.equal(findEditedTarget(doc,[change('pages[0].layers[1].layers[0].style.fills[0].color')]).layerId,'B');
 assert.equal(findEditedTarget(doc,[change('pages[0].layers[1].layers[0]',2)]).layerId,'B');
 assert.equal(findEditedTarget(doc,[change('pages[0].layers[1].layers[0]',3)]).layerId,'B');
 assert.equal(findEditedTarget(doc,[change('pages[900].layers[1].style.opacity')]),null);
});
test('ambiguous multi-artboard changes follow only a single selected affected artboard',()=>{
 const edits=[change('pages[0].layers[0].style.opacity'),change('pages[0].layers[1].style.opacity')];
 assert.equal(findEditedTarget(doc,edits).layerId,'B');
 assert.equal(findEditedTarget({...doc,selectedLayers:{layers:[a,b]}},edits),null);
});
function setup(t){
 const session=createSession(root(t),{...target,layerId:'A',name:'A'});
 let live={A:{width:3,height:3,layerId:'A'},B:{width:3,height:3,layerId:'B'}};
 let colors={A:[255,0,0,255],B:[0,0,255,255]};
 const recorder=createRecorder({session,resolveTarget:(d,id)=>live[id],capture:t=>png(colors[t.layerId]),notify:()=>{},clock:()=>100});
 return {session,recorder,live,colors};
}
test('A to B to A remains one session with old final state and frame provenance',async t=>{
 const f=setup(t);await f.recorder.start();f.colors.A=[0,255,0,255];
 await f.recorder.follow({documentId:'doc',layerId:'B',name:'B',width:3,height:3});
 assert.equal(f.session.manifest.frames.length,3);assert.equal(f.recorder.status().layerId,'B');
 assert.equal(f.recorder.status().name,'B');
 await f.recorder.follow({documentId:'doc',layerId:'A',name:'A',width:3,height:3});
 assert.deepEqual(f.session.manifest.frames.map(x=>x.layerId),['A','A','B','A']);
 assert.equal(loadSession(f.session.folder).manifest.targetHistory.length,3);
});
test('paused edits retarget without capturing; Resume starts on copy',async t=>{
 const f=setup(t);await f.recorder.start();f.recorder.pause();
 await f.recorder.follow({documentId:'doc',layerId:'B',name:'B',width:3,height:3});
 assert.equal(f.recorder.status().state,'paused');assert.equal(f.session.manifest.frames.length,1);
 await f.recorder.resume();assert.equal(f.session.manifest.frames.length,2);assert.equal(f.session.manifest.frames[1].layerId,'B');
});
test('rejects different documents or dimensions without replacing original target',async t=>{
 const f=setup(t);await f.recorder.start();
 await f.recorder.follow({documentId:'other',layerId:'B',name:'B',width:3,height:3});assert.equal(f.session.manifest.layerId,'A');
 f.live.B.width=4;await f.recorder.follow({documentId:'doc',layerId:'B',name:'B',width:4,height:3});assert.equal(f.session.manifest.layerId,'A');
});
test('follow failure preserves target and frames; finalized recordings cannot retarget',async t=>{
 const f=setup(t);await f.recorder.start();f.session.io={...f.session.io,renameSync(){throw Error('disk failed');}};
 await f.recorder.follow({documentId:'doc',layerId:'B',name:'B',width:3,height:3});assert.equal(f.recorder.status().state,'error');assert.equal(f.session.manifest.layerId,'A');
 const g=setup(t);await g.recorder.start();await g.recorder.finish();await g.recorder.follow({documentId:'doc',layerId:'B',name:'B',width:3,height:3});assert.equal(g.session.manifest.layerId,'A');
});
test('only pixel-affecting changes count as edits worth exporting',()=>{
 const {hasArtworkChange}=require('../src/follow');
 for(const path of ['pages[0].layers[1].isSelected','pages[0].layers[1].layers[2].isSelected','pages[0].layers[1].name','pages[0].layers[1].frame.x','pages[0].layers[1].layers[0].layerListExpandedType','pages[0].horizontalRulerData','selectedPage'])
  assert.equal(hasArtworkChange([change(path)]),false,path);
 for(const path of ['pages[0].layers[1].layers[0].frame.x','pages[0].layers[1].layers[0].style.fills[0].color','pages[2].layers[0].layers[4]','pages[0].layers[1].layers[0].attributedString'])
  assert.equal(hasArtworkChange([change(path)]),true,path);
});
test('layer-list disclosure and ruler guides are not artwork edits',()=>{
 for(const suffix of ['.layerListExpandedType','.layers[0].layerListExpandedType','.horizontalRulerData.guides[0]','.verticalRulerData.guides[0]'])assert.equal(findEditedTarget(doc,[change('pages[0].layers[1]'+suffix)]),null);
});
test('edits inside the recorded artboard are recognised from one layer lookup',()=>{
 const pageA={id:'P',type:'Page'},board={id:'A',index:1,parent:pageA},other=(p)=>({path:p,type:1});
 const d={pages:[{id:'Q'},pageA],getLayerWithID:id=>id==='A'?board:null};
 const {onlyTouches}=require('../src/follow');
 assert.equal(onlyTouches(d,[other('pages[1].layers[1].layers[0].style')],'A'),true);
 assert.equal(onlyTouches(d,[other('pages[1].layers[1].layers[0].style'),other('pages[1].layers[0].layers[2].frame.x')],'A'),false);
 assert.equal(onlyTouches(d,[other('pages[0].layers[1].layers[0].style')],'A'),false,'same index on another page');
 assert.equal(onlyTouches(d,[other('pages[1].layers[1].layers[0].style')],'gone'),false);
});
