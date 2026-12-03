var sketch=require('sketch');
var path='/Users/artlambi/Documents/Codex/2026-10-08/i-m-looking-for-a-way/work/sketch-timelapse/repair/Not now fixed QA.sketch';
function doc(){return sketch.getDocuments().find(d=>d.path&&decodeURIComponent(d.path)===path);}
function setup(){var d=new sketch.Document();var b=new sketch.Group.Frame({name:'Dismissal check',parent:d.selectedPage,frame:{x:0,y:0,width:320,height:200}});d.selectedLayers.layers=[b];d.save(path);console.log('Created dismissal check document');}
function edit(){var d=doc();var b=d.selectedPage.layers[0];new sketch.ShapePath({name:'Test edit',parent:b,frame:{x:10+b.layers.length*30,y:10,width:20,height:20}});console.log('Edited dismissal check document');}
function closeTest(){var d=doc();if(d){d.save();d.close();}console.log('Closed dismissal check document');}
