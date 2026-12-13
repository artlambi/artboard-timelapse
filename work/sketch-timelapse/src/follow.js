const {selectedTarget}=require('./target');
const ROOT_METADATA=/^\.(frame|name|nameIsFixed|isSelected|selected|isLocked|locked|exportOptions|layerListExpandedType|horizontalRulerData|verticalRulerData)(\.|\[|$)/;
const NESTED_METADATA=/\.(name|nameIsFixed|isSelected|selected|isLocked|locked|exportOptions|layerListExpandedType|horizontalRulerData|verticalRulerData)(\.|\[|$)/;
// Returns the page and top-level layer index a change touches when it can alter
// pixels inside that layer, or null for selection, naming, locking, layer-list,
// ruler, export-setting and root-position changes.
function artworkChange(path){
 const match=/^pages\[(\d+)\]\.layers\[(\d+)\](.+)$/.exec(String(path));
 if(!match)return null;
 const suffix=match[3];
 if(ROOT_METADATA.test(suffix)||NESTED_METADATA.test(suffix))return null;
 return {page:Number(match[1]),index:Number(match[2])};
}
function hasArtworkChange(changes){return changes.some(change=>!!artworkChange(change.path));}
function findEditedTarget(doc,changes){
 if(!doc)return null;
 const affected={};
 for(const change of changes){
  const hit=artworkChange(change.path);
  if(!hit)continue;
  const page=doc.pages[hit.page],layer=page&&page.layers[hit.index];
  if(layer&&layer.isFrame)affected[layer.id]=layer;
 }
 const ids=Object.keys(affected);let layer;
 if(ids.length===1)layer=affected[ids[0]];
 else if(ids.length>1){try{layer=affected[selectedTarget(doc).layerId];}catch(_){}}
 return layer?{documentId:doc.id,layerId:layer.id,name:layer.name,width:layer.frame.width,height:layer.frame.height}:null;
}
// Whether every artwork change is inside the given artboard. One layer lookup instead of wrapping
// the page's layers: edits to the artboard being recorded (most of them) stop here.
function onlyTouches(doc,changes,layerId){
 let layer;try{layer=doc&&doc.getLayerWithID(layerId);}catch(_){layer=null;}
 if(!layer||!layer.parent)return false;
 let page=-1;try{page=doc.pages.findIndex(p=>p.id===layer.parent.id);}catch(_){return false;}
 const index=layer.index;
 return changes.every(change=>{const hit=artworkChange(change.path);return !hit||hit.page===page&&hit.index===index;});
}
module.exports={findEditedTarget,hasArtworkChange,artworkChange,onlyTouches};
