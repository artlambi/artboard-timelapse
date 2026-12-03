const sketch=require('sketch');
const fs=require('fs');
exports.onDocumentChanged=function(context){
 const doc=sketch.getSelectedDocument();
 if(!doc)return;
 let eventDoc;try{eventDoc=sketch.fromNative(context.document);}catch(_){}
 const changes=Array.from(context.actionContext||[]).map(c=>({path:String(c.fullPath()),type:Number(c.type()),move:typeof c.isMove==='function'?Boolean(c.isMove()):false}));
 const dest='/Users/artlambi/Documents/Codex/2026-10-08/i-m-looking-for-a-way/work/sketch-timelapse/probe/changes.json';
 let old=[];try{old=JSON.parse(fs.readFileSync(dest,'utf8'));}catch(_){}
 fs.writeFileSync(dest,JSON.stringify(old.concat({at:Date.now(),keys:Object.keys(context),eventDocId:eventDoc&&eventDoc.id,currentDocId:doc.id,selected:doc.selectedLayers.layers.map(l=>({id:l.id})),changes}).slice(-30),null,2));
};
