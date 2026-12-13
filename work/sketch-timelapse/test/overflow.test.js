const test=require('node:test');const assert=require('node:assert/strict');
const {artboardCrop,overflowMessage}=require('../src/overflow');
const paused={x:629,y:229,width:256,height:160};
test('an artboard that exports at its own size needs no crop',()=>{
 assert.deepEqual(artboardCrop(paused,[{x:41,y:62,width:36,height:36}],{width:256,height:160}),{crop:null});
 // Clip Content on: layers hang over the edges but the export is the artboard's own size.
 assert.deepEqual(artboardCrop(paused,[{x:59,y:447,width:892,height:875}],{width:256,height:160}),{crop:null});
});
test('layers hanging over the edges: the artboard is cut out of the larger export',()=>{
 // The real case: a screenshot dropped below the artboard made a 256×160 artboard export at 951×1322.
 const kids=[{x:41,y:62,width:36,height:36},{x:85,y:62,width:130,height:36},{x:59,y:447,width:892,height:875}];
 assert.deepEqual(artboardCrop(paused,kids,{width:951,height:1322}),{crop:{x:0,y:0,width:256,height:160}});
 // Overhanging up and to the left moves the artboard inside the export.
 assert.deepEqual(artboardCrop(paused,[{x:-40,y:-10.5,width:60,height:20}],{width:296,height:171}),{crop:{x:40,y:11,width:256,height:160}});
});
test('hidden layers don’t count, and an export it can’t account for is left uncertain',()=>{
 assert.deepEqual(artboardCrop(paused,[{x:300,y:0,width:50,height:50,hidden:true}],{width:256,height:160}),{crop:null});
 // A shadow past the edge makes the export bigger than the layers explain.
 assert.deepEqual(artboardCrop(paused,[{x:200,y:0,width:100,height:50}],{width:312,height:166}),{unknown:true});
});
test('a shadow past the edge of a layer that is itself inside the artboard is caught too',()=>{
 assert.deepEqual(artboardCrop(paused,[{x:200,y:20,width:50,height:50}],{width:262,height:166}),{unknown:true});
});
test('a recording that began with layers over the edge keeps its first size',()=>{
 // Its first snapshot was saved at the larger export size (before cropping existed): keep matching it.
 assert.deepEqual(artboardCrop(paused,[{x:59,y:447,width:892,height:875}],{width:951,height:1322},{width:951,height:1322}),{crop:null});
});
test('the fallback message names the artboard and both sizes',()=>{
 assert.equal(overflowMessage('paused',{width:951,height:1322},{width:256,height:160}),'Layers outside “paused” make its image bigger (951×1322 instead of 256×160). Turn on Clip Content, or move them inside the artboard, then Resume.');
});
