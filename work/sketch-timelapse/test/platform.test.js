const test=require('node:test'),assert=require('node:assert/strict');
const {createCheckedIO}=require('../src/checked-io');
const {selectedTarget}=require('../src/target');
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
