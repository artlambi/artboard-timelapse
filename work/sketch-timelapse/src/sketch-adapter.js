const sketch=require('sketch');
function resolveTarget(documentId,layerId){
 const doc=sketch.getDocuments().find(d=>d.id===documentId);
 const layer=doc && doc.getLayerWithID(layerId);
 if(!layer)return null;
 return {layer,width:layer.frame.width,height:layer.frame.height};
}
function capture(target){
 return sketch.export(target.layer,{formats:'png',scales:'1',output:false,trimmed:false,saveForWeb:true});
}
function documentIsOpen(documentId){return sketch.getDocuments().some(d=>d.id===documentId);}
module.exports={resolveTarget,capture,documentIsOpen};
