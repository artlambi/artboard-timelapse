const sketch=require('sketch'),{artboardCrop,overflowMessage}=require('./overflow'),{imageSize}=require('./session');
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
// `expected` is the pixel size the recording's snapshots already have (null for the first).
function capture(target,format,folder,expected=null){
 if(!folder)throw Error('No recording folder to capture into.');
 const files=NSFileManager.defaultManager(),scratch=folder+'/.capture';
 files.removeItemAtPath_error(scratch,null);
 sketch.export(target.layer,{...captureOptions(format),output:scratch,overwriting:true});
 const found=files.subpathsAtPath(scratch);let file=null;
 for(let i=0;found&&i<found.count();i++){const sub=String(found.objectAtIndex(i));if(sub.toLowerCase().endsWith('.'+format)){file=scratch+'/'+sub;break;}}
 if(!file){files.removeItemAtPath_error(scratch,null);throw Error('Sketch didn’t export the frame.');}
 try{fitToArtboard(target,file,format,expected);}catch(e){files.removeItemAtPath_error(scratch,null);throw e;}
 return nativeFrame(file,scratch);
}
// Layers hanging over an artboard that doesn't clip make Sketch's export bigger than the artboard:
// the artboard is cut back out of it, so the recording keeps its size. The export's size comes from
// its header (about a millisecond); it's only decoded when it has to be cropped. When the export
// can't be accounted for (a shadow past an edge, say), the error (marked overflow) pauses the
// recording with a message saying what to do. Recorded artboards are always top-level, so their
// frames are canvas coordinates, as artboardCrop expects.
function fitToArtboard(target,file,format,expected){
 const layer=target.layer,frame=layer.frame;
 const image=exportedSize(file,format);
 const layers=(layer.layers||[]).map(l=>({x:l.frame.x,y:l.frame.y,width:l.frame.width,height:l.frame.height,hidden:!!l.hidden}));
 const fit=artboardCrop({x:frame.x,y:frame.y,width:frame.width,height:frame.height},layers,image,expected);
 if(!fit.crop&&!fit.unknown)return;
 if(fit.unknown){const e=Error(overflowMessage(layer.name||'the artboard',image,{width:Math.round(frame.width),height:Math.round(frame.height)}));e.overflow=true;throw e;}
 const rep=NSBitmapImageRep.imageRepWithData(NSData.dataWithContentsOfFile(file));
 if(!rep)throw Error('Sketch didn’t export the frame.');
 cropImage(rep,fit.crop,file,format);
}
function exportedSize(file,format){
 const handle=NSFileHandle.fileHandleForReadingAtPath(file);if(!handle)throw Error('Sketch didn’t export the frame.');
 let header;try{header=Buffer.from(handle.readDataOfLength(65536));}finally{handle.closeFile();}
 // The size is usually in the first 64 KB; a JPEG with large metadata first is read in full.
 try{return imageSize(header,format);}catch(_){const data=NSData.dataWithContentsOfFile(file);if(!data)throw Error('Sketch didn’t export the frame.');return imageSize(Buffer.from(data),format);}
}
// Copies the pixels as they are: the new image is tagged with the export's own colour space (Sketch
// tags both PNG and JPEG frames with the document's profile, Display P3 here), so nothing is
// converted and cropped snapshots match uncropped ones. Checked by drawing both into sRGB as the
// encoder does.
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
// Moves a folder to the macOS Trash (it can be put back from there). Throws if it can't.
function trashFolder(folder){
 const ok=NSFileManager.defaultManager().trashItemAtURL_resultingItemURL_error(NSURL.fileURLWithPath(folder),null,null);
 if(!ok)throw Error('Couldn’t move '+folder+' to the Trash.');
}
// Moves a folder, across disks too (copy, then remove the original).
function moveFolder(from,to){
 const error=MOPointer.alloc().init();
 if(!NSFileManager.defaultManager().moveItemAtPath_toPath_error(from,to,error)){
  const e=error.value();throw Error(e?String(e.localizedDescription()):'Couldn’t move '+from+'.');
 }
}
module.exports={resolveTarget,capture,captureOptions,documentIsOpen,freeSpace,trashFolder,moveFolder};
