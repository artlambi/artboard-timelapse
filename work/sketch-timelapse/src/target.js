function frameTarget(doc,layer){return {documentId:doc.id,layerId:layer.id,name:layer.name,width:layer.frame.width,height:layer.frame.height};}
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
 return frameTarget(doc,targets[ids[0]]);
}
// Artboards to offer when nothing usable is selected: the current page first, in layer-list
// order (top first), then other pages. Labels carry the size, plus the page when it isn't the current one.
function artboardChoices(doc){
 const current=doc.selectedPage,pages=(doc.pages||[]).slice(),choices=[],seen={};
 const ordered=current?[current].concat(pages.filter(page=>page.id!==current.id)):pages;
 for(const page of ordered){
  const layers=(page.layers||[]).slice().reverse();
  for(const layer of layers){
   if(!layer||!layer.isFrame||!layer.frame)continue;
   let label=(layer.name||'Artboard')+'  ·  '+Math.round(layer.frame.width)+'×'+Math.round(layer.frame.height);
   if(current&&page.id!==current.id)label+='  ·  '+(page.name||'Page');
   seen[label]=(seen[label]||0)+1;if(seen[label]>1)label+=' ('+seen[label]+')';
   choices.push({label,target:frameTarget(doc,layer)});
  }
 }
 return choices;
}
// The artboard a partial or mixed selection touches first, used as the picker's default.
function touchedArtboard(doc){
 for(const selected of (doc.selectedLayers&&doc.selectedLayers.layers)||[]){
  let layer=selected;while(layer&&layer.parent&&layer.parent.type!=='Page')layer=layer.parent;
  if(layer&&layer.isFrame&&layer.parent)return layer.id;
 }
 return null;
}
module.exports={selectedTarget,artboardChoices,touchedArtboard};
