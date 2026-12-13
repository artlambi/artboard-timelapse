// Disk space: a recording pauses below LOW_SPACE, and a video isn't started unless it will fit.
// Sizes in decimal units, as Finder shows them.
const LOW_SPACE=1e9,MARGIN=200e6;
function formatBytes(n){
 n=Math.max(0,Number(n)||0);
 if(n<1e9)return Math.round(n/1e6)+' MB';
 const gb=n/1e9;return (gb<10?Math.round(gb*10)/10:Math.round(gb))+' GB';
}
function lowSpaceMessage(free){return 'Your disk is almost full ('+formatBytes(free)+' left), so recording is paused. Free up some space, then Resume.';}
// Both videos together run to about 1.5× the frames they're made from (300 snapshots: 32 MB of
// frames, about 45 MB of video), plus a margin for the encoder's working files.
function videoSpaceNeeded(frameBytes){return frameBytes*1.5+MARGIN;}
function videoSpaceMessage(need,free){return 'Not enough disk space to make the video: it needs about '+formatBytes(need)+' and '+formatBytes(free)+' is free. Free up some space, then use Export Time-lapse Video.';}
// Free space from an injected reader; null when it can't be told, which never blocks anything.
function readFree(freeSpace,folder){try{const n=freeSpace(folder);return Number.isFinite(n)?n:null;}catch(_){return null;}}
module.exports={LOW_SPACE,formatBytes,lowSpaceMessage,videoSpaceNeeded,videoSpaceMessage,readFree};
