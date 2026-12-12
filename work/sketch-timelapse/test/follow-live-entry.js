const sketch=require('sketch'),settings=require('sketch/settings');
const commands=require('../src/commands');
const docId='E4E4CCE0-7153-4847-8C57-8871A6546DD2';
exports.start=()=>{
 const doc=sketch.getDocuments().find(d=>d.id===docId),layer=doc.getLayerWithID('C25DC809-36C5-4B2E-A8FA-86FFD2495A24');
 commands.startRecording({documentId:doc.id,layerId:layer.id,name:layer.name,width:layer.frame.width,height:layer.frame.height},'/Users/artlambi/Documents/Codex/2026-10-08/i-m-looking-for-a-way/work/sketch-timelapse/live-captures');
};
exports.toggle=commands.toggle;
exports.finish=commands.finish;
exports.status=()=>console.log(JSON.stringify(settings.sessionVariable('recordingsV2')));

exports.onDocumentChanged=commands.onDocumentChanged;
exports.followThird=()=>{
 const doc=sketch.getDocuments().find(d=>d.id===docId),layer=doc.getLayerWithID('A40239EE-F142-432B-AED8-BE0F417550DC');
 const control=require('../src/control');control.enqueue(settings,control.liveFor(settings,doc.id).token,'follow',{documentId:doc.id,layerId:layer.id,name:layer.name,width:layer.frame.width,height:layer.frame.height});
};
