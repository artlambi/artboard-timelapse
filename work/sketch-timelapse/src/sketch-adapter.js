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
 return nativeFrame(file,scratch);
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
