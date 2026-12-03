const {selectedTarget}=require('./target');
function findEditedTarget(doc,changes){
 if(!doc)return null;
 const affected={};
 for(const change of changes){
  const match=/^pages\[(\d+)\]\.layers\[(\d+)\](.+)$/.exec(change.path);
  if(!match)continue;
  const suffix=match[3];
  if(/^\.(frame|name|nameIsFixed|isSelected|selected|isLocked|locked|exportOptions|layerListExpandedType|horizontalRulerData|verticalRulerData)(\.|\[|$)/.test(suffix))continue;
  if(/\.(name|nameIsFixed|isSelected|selected|isLocked|locked|exportOptions|layerListExpandedType|horizontalRulerData|verticalRulerData)(\.|\[|$)/.test(suffix))continue;
  const page=doc.pages[Number(match[1])],layer=page&&page.layers[Number(match[2])];
  if(layer&&layer.isFrame)affected[layer.id]=layer;
 }
 const ids=Object.keys(affected);let layer;
 if(ids.length===1)layer=affected[ids[0]];
 else if(ids.length>1){try{layer=affected[selectedTarget(doc).layerId];}catch(_){}}
 return layer?{documentId:doc.id,layerId:layer.id,name:layer.name,width:layer.frame.width,height:layer.frame.height}:null;
}
module.exports={findEditedTarget};
