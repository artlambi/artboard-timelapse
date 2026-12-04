const sketch=require('sketch');
function resolveTarget(documentId,layerId){
 const doc=sketch.getDocuments().find(d=>d.id===documentId);
 const layer=doc && doc.getLayerWithID(layerId);
 if(!layer)return null;
 return {layer,width:layer.frame.width,height:layer.frame.height};
}
// JPEG at 90% is about a quarter of the PNG size and exports faster; the video is white-filled,
// so frames need no transparency.
function captureOptions(format){
 return format==='jpg'?{formats:'jpg',compression:0.9,scales:'1',output:false,trimmed:false}:{formats:'png',scales:'1',output:false,trimmed:false,saveForWeb:true};
}
function capture(target,format='png'){
 return sketch.export(target.layer,captureOptions(format));
}
function documentIsOpen(documentId){return sketch.getDocuments().some(d=>d.id===documentId);}
module.exports={resolveTarget,capture,captureOptions,documentIsOpen};
