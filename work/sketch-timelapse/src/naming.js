// Human-readable names for recording folders and videos, e.g. "Garden — Hero — 4 Dec 2026 14.32".
const path=require('path');
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function stamp(date=new Date()){
 const d=date instanceof Date?date:new Date(date),pad=n=>String(n).padStart(2,'0');
 return d.getDate()+' '+MONTHS[d.getMonth()]+' '+d.getFullYear()+' '+pad(d.getHours())+'.'+pad(d.getMinutes());
}
function documentName(documentPath){
 if(!documentPath)return 'Untitled';
 let name=String(documentPath);try{name=decodeURIComponent(name);}catch(_){}
 return path.basename(name).replace(/\.sketch(cloud)?$/i,'').trim()||'Untitled';
}
// The document and artboard, once if they share a name ("signal visual", not "signal visual — signal visual").
function recordingTitle(documentPath,artboardName){
 const doc=documentName(documentPath),artboard=String(artboardName||'').trim()||'Artboard';
 return doc.toLowerCase()===artboard.toLowerCase()?artboard:doc+' — '+artboard;
}
// Folders and videos made before 0.5.0 ended in a random identifier: "signal-visual-mx7mgu86-36gd42oh",
// "timelapse-mx7nbifr-bkstv9yx.mp4".
const LEGACY_FOLDER=/-[0-9a-z]{6,10}-[0-9a-z]{6,8}$/,LEGACY_VIDEO=/^timelapse-[0-9a-z]{6,10}-[0-9a-z]{6,8}\.mp4$/;
module.exports={stamp,documentName,recordingTitle,LEGACY_FOLDER,LEGACY_VIDEO};
