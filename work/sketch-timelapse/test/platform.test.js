const test=require('node:test'),assert=require('node:assert/strict');
const {createCheckedIO}=require('../src/checked-io');
const {selectedTarget,artboardChoices,touchedArtboard}=require('../src/target');
test('native write failures throw rather than pretending a frame was saved',()=>{
 const io=createCheckedIO({},()=>false,()=> 'disk full');assert.throws(()=>io.writeFileSync('/tmp/frame.png',Buffer.from('x')),/disk full/);
});
test('exclusive frame writes are rejected if a frame already exists',()=>{
 const io=createCheckedIO({existsSync:()=>true},()=>true,()=>null);assert.throws(()=>io.writeFileSync('/tmp/frame.png',Buffer.from('x'),{flag:'wx'}),/exists/);
});
test('selection resolves one top-level frame and rejects ambiguity',()=>{
 const page={type:'Page'},a={id:'a',isFrame:true,parent:page,frame:{width:50,height:30},name:'a'},b={...a,id:'b'};
 const doc={id:'d',selectedLayers:{layers:[{parent:a},{parent:a}]}};
 assert.equal(selectedTarget(doc).layerId,'a');doc.selectedLayers.layers=[a,b];assert.throws(()=>selectedTarget(doc),/one artboard/i);
 doc.selectedLayers.layers=[{parent:page}];assert.throws(()=>selectedTarget(doc),/artboard/i);
});
test('the artboard picker lists the current page first, top of the layer list first, with sizes and page names',()=>{
 const p1={id:'p1',type:'Page',name:'Explore'},p2={id:'p2',type:'Page',name:'Archive'};
 const frame=(id,name,page,w=100,h=50)=>({id,name,isFrame:true,parent:page,frame:{width:w,height:h}});
 p1.layers=[frame('a','Hero',p1),{id:'loose',type:'ShapePath',parent:p1,frame:{width:1,height:1}},frame('b','Hero',p1),frame('c','Card',p1,320,200.4)];
 p2.layers=[frame('d','Old hero',p2)];
 const doc={id:'d',pages:[p2,p1],selectedPage:p1,selectedLayers:{layers:[]}};
 const choices=artboardChoices(doc);
 assert.deepEqual(choices.map(c=>c.label),['Card  ·  320×200','Hero  ·  100×50','Hero  ·  100×50 (2)','Old hero  ·  100×50  ·  Archive']);
 assert.deepEqual(choices.map(c=>c.target.layerId),['c','b','a','d']);
 assert.equal(choices[0].target.width,320);
 assert.equal(touchedArtboard(doc),null);
 doc.selectedLayers.layers=[{parent:p1.layers[3]},{parent:p1.layers[0]}];assert.equal(touchedArtboard(doc),'c');
});
