// Disk space: a recording pauses below LOW_SPACE, and a video isn't started unless it will fit.
// Sizes in decimal units, as Finder shows them.
const LOW_SPACE=1e9,MARGIN=200e6;
function formatBytes(n){
 n=Math.max(0,Number(n)||0);
 if(n<1e9)return Math.round(n/1e6)+' MB';
 const gb=n/1e9;return (gb<10?Math.round(gb*10)/10:Math.round(gb))+' GB';
}
function lowSpaceMessage(free){return 'Your disk is almost full ('+formatBytes(free)+' left), so recording is paused. Free up some space, then Resume.';}
// The encoder's average bitrate is max(4 Mbit/s, width×height×4 bits/s) (native/encoder.swift), so
// the videos' size follows their length and pixel size, not how large the snapshot files are.
// A quarter more for bitrate overshoot, plus a margin for the encoder's working files.
// (300 snapshots at 1180×1536: estimate about 270 MB; the two videos took about 45 MB.)
function videoSpaceNeeded({width,height,seconds}){return Math.max(4e6,width*height*4)/8*seconds*1.25+MARGIN;}
// The error is marked lowSpace, so a refused Finish can still owe its video (see commands.encode).
function videoSpaceError(need,free){const e=Error('Not enough disk space to make the video: it needs about '+formatBytes(need)+' and '+formatBytes(free)+' is free. Free up some space, then use Export Time-lapse Video.');e.lowSpace=true;return e;}
// Free space from an injected reader; null when it can't be told, which never blocks anything.
function readFree(freeSpace,folder){try{const n=freeSpace(folder);return Number.isFinite(n)?n:null;}catch(_){return null;}}
module.exports={LOW_SPACE,formatBytes,lowSpaceMessage,videoSpaceNeeded,videoSpaceError,readFree};
