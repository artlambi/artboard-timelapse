function selectedTarget(doc){
 if(!doc)throw Error('Open a Sketch document and select one artboard.');
 const targets={};
 for(const selected of doc.selectedLayers.layers){
  let layer=selected;
  while(layer && layer.parent && layer.parent.type!=='Page')layer=layer.parent;
  if(!layer||!layer.parent||!layer.isFrame)throw Error('Select one artboard or layers inside that artboard.');
  targets[layer.id]=layer;
 }
 const ids=Object.keys(targets);if(ids.length!==1)throw Error('Select one artboard or layers inside that artboard.');
 const layer=targets[ids[0]];
 return {documentId:doc.id,layerId:layer.id,name:layer.name,width:layer.frame.width,height:layer.frame.height};
}
module.exports={selectedTarget};
