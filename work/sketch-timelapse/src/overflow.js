// An artboard that doesn't clip its content exports with every layer hanging over its edges, so
// its image grows. Where the artboard sits in that larger image is known only when the artboard and
// its visible layers' frames explain the export's size exactly (a shadow or blur past an edge
// doesn't show in a frame): then the artboard is cut back out; otherwise the result is unknown.
// Frames in points at 1×, the artboard's on the canvas, its layers' relative to it; Sketch exports
// to the whole pixels around them.
// `expected` is the size the recording's snapshots already have, if any: a recording that began
// before cropping existed, with layers over the edge, keeps that larger size.
function artboardCrop(artboard,layers,image,expected=null){
 const x0=artboard.x,y0=artboard.y;
 const own={width:Math.ceil(x0+artboard.width)-Math.floor(x0),height:Math.ceil(y0+artboard.height)-Math.floor(y0)};
 // Already the artboard's size (Clip Content on, or nothing over the edges): nothing to cut.
 if(image.width===own.width&&image.height===own.height)return {crop:null};
 if(expected&&image.width===expected.width&&image.height===expected.height)return {crop:null};
 let minX=x0,minY=y0,maxX=x0+artboard.width,maxY=y0+artboard.height;
 for(const l of layers){
  if(l.hidden)continue;
  minX=Math.min(minX,x0+l.x);minY=Math.min(minY,y0+l.y);
  maxX=Math.max(maxX,x0+l.x+l.width);maxY=Math.max(maxY,y0+l.y+l.height);
 }
 const left=Math.floor(minX),top=Math.floor(minY);
 if(Math.ceil(maxX)-left!==image.width||Math.ceil(maxY)-top!==image.height)return {unknown:true};
 return {crop:{x:Math.floor(x0)-left,y:Math.floor(y0)-top,...own}};
}
function overflowMessage(name,image,artboard){
 return 'Layers outside “'+name+'” make its image bigger ('+image.width+'×'+image.height+' instead of '+artboard.width+'×'+artboard.height+'). Turn on Clip Content, or move them inside the artboard, then Resume.';
}
module.exports={artboardCrop,overflowMessage};
