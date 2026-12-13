const sketch=require('sketch'),{artboardCrop,overflowMessage}=require('./overflow');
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
// With a folder, Sketch writes the frame to disk itself and the image never becomes a JavaScript
// Buffer: turning a 0.5 MB frame into a Buffer and back into NSData to save it cost ~50 ms of
// Sketch's main thread per frame. The export goes to a scratch folder (named by the layer, which
// can contain slashes), then session.appendFrame compares and moves it natively.
function capture(target,format='png',folder=null){
 if(!folder)return sketch.export(target.layer,captureOptions(format));
 const files=NSFileManager.defaultManager(),scratch=folder+'/.capture';
 files.removeItemAtPath_error(scratch,null);
 sketch.export(target.layer,{...captureOptions(format),output:scratch,overwriting:true});
 const found=files.subpathsAtPath(scratch);let file=null;
 for(let i=0;found&&i<found.count();i++){const sub=String(found.objectAtIndex(i));if(sub.toLowerCase().endsWith('.'+format)){file=scratch+'/'+sub;break;}}
 if(!file){files.removeItemAtPath_error(scratch,null);throw Error('Sketch didn’t export the frame.');}
 try{fitToArtboard(target,file,format);}catch(e){files.removeItemAtPath_error(scratch,null);throw e;}
 return nativeFrame(file,scratch);
}
// Layers hanging over an artboard that doesn't clip make Sketch's export bigger than the artboard:
// the artboard is cut back out of it, so the recording keeps its size. Only decoded when a visible
// layer actually reaches past an edge. When the export can't be accounted for, the error (marked
// overflow) pauses the recording with a message saying what to do.
function fitToArtboard(target,file,format){
 const layer=target.layer,frame=layer.frame;
 const layers=(layer.layers||[]).map(l=>({x:l.frame.x,y:l.frame.y,width:l.frame.width,height:l.frame.height,hidden:!!l.hidden}));
 if(!layers.some(l=>!l.hidden&&(l.x<0||l.y<0||l.x+l.width>frame.width||l.y+l.height>frame.height)))return;
 const rep=NSBitmapImageRep.imageRepWithData(NSData.dataWithContentsOfFile(file));
 if(!rep)throw Error('Sketch didn’t export the frame.');
 const image={width:Number(rep.pixelsWide()),height:Number(rep.pixelsHigh())};
 const fit=artboardCrop({x:frame.x,y:frame.y,width:frame.width,height:frame.height},layers,image);
 if(fit.unknown){const e=Error(overflowMessage(layer.name||'the artboard',image,{width:Math.round(frame.width),height:Math.round(frame.height)}));e.overflow=true;throw e;}
 if(fit.crop)cropImage(rep,fit.crop,file,format);
}
// Copies the pixels as they are: the new image is tagged with the export's own colour space, so
// nothing is converted and cropped snapshots match uncropped ones.
function cropImage(rep,crop,file,format){
 const blank=NSBitmapImageRep.alloc().initWithBitmapDataPlanes_pixelsWide_pixelsHigh_bitsPerSample_samplesPerPixel_hasAlpha_isPlanar_colorSpaceName_bytesPerRow_bitsPerPixel(null,crop.width,crop.height,8,4,true,false,'NSCalibratedRGBColorSpace',0,0);
 let out=blank;try{out=blank.bitmapImageRepByRetaggingWithColorSpace(rep.colorSpace())||blank;}catch(_){out=blank;}
 const height=Number(rep.pixelsHigh());
 rep.setSize(NSMakeSize(Number(rep.pixelsWide()),height));out.setSize(NSMakeSize(crop.width,crop.height));
 NSGraphicsContext.saveGraphicsState();
 try{
  const context=NSGraphicsContext.graphicsContextWithBitmapImageRep(out);NSGraphicsContext.setCurrentContext(context);
  // Image reps draw from the bottom left; crop.y counts from the top.
  rep.drawInRect_fromRect_operation_fraction_respectFlipped_hints(NSMakeRect(0,0,crop.width,crop.height),NSMakeRect(crop.x,height-crop.y-crop.height,crop.width,crop.height),1,1,false,null);
  context.flushGraphics();
 }finally{NSGraphicsContext.restoreGraphicsState();}
 const properties=format==='jpg'?NSDictionary.dictionaryWithObject_forKey(0.9,'NSImageCompressionFactor'):NSDictionary.dictionary();
 const data=out.representationUsingType_properties(format==='jpg'?3:4,properties);
 if(!data||!data.writeToFile_atomically(file,true))throw Error('Sketch didn’t export the frame.');
}
function nativeFrame(file,scratch){
 const files=NSFileManager.defaultManager();
 const open=()=>{const handle=NSFileHandle.fileHandleForReadingAtPath(file);if(!handle)throw Error('Sketch didn’t export the frame.');return handle;};
 return {
  native:true,
  header(){const handle=open();try{return Buffer.from(handle.readDataOfLength(65536));}finally{handle.closeFile();}},
  tail(){const handle=open();try{const end=Number(handle.seekToEndOfFile());handle.seekToFileOffset(Math.max(0,end-16));return Buffer.from(handle.readDataToEndOfFile());}finally{handle.closeFile();}},
  bytes(){const data=NSData.dataWithContentsOfFile(file);if(!data)throw Error('Sketch didn’t export the frame.');return Buffer.from(data);},
  sameAs(other){const a=NSData.dataWithContentsOfFile(other),b=NSData.dataWithContentsOfFile(file);return !!(a&&b&&a.isEqualToData(b));},
  moveTo(destination){const error=MOPointer.alloc().init();if(!files.moveItemAtPath_toPath_error(file,destination,error))throw Error('Unable to save '+destination+': '+(error.value()?String(error.value().localizedDescription()):'move failed'));},
  discard(){files.removeItemAtPath_error(scratch,null);}
 };
}
// Free bytes on the folder's volume, as Finder counts them (purgeable space included); null if unknown.
function freeSpace(folder){
 try{
  const values=NSURL.fileURLWithPath(folder).resourceValuesForKeys_error(['NSURLVolumeAvailableCapacityForImportantUsageKey'],null);
  const important=values&&values.objectForKey('NSURLVolumeAvailableCapacityForImportantUsageKey');
  if(important!=null&&Number.isFinite(Number(important)))return Number(important);
 }catch(_){}
 try{const attributes=NSFileManager.defaultManager().attributesOfFileSystemForPath_error(folder,null),free=attributes&&attributes.objectForKey('NSFileSystemFreeSize');return free!=null&&Number.isFinite(Number(free))?Number(free):null;}catch(_){return null;}
}
function documentIsOpen(documentId){return sketch.getDocuments().some(d=>d.id===documentId);}
module.exports={resolveTarget,capture,captureOptions,documentIsOpen,freeSpace};
