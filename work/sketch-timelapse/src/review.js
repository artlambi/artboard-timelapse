// What the review window edits: where the video starts and ends, and single snapshots left out.
// Stored in session.json as `edit: {from, to, leftOut}`, all by frame file name (from/to null for
// "from the first" / "to the last"), so the cuts still mean the same snapshots if the frame list
// changes. While editing it is held as indexes, {start, end, leftOut} (end inclusive, or null).
// Frames on disk are never touched, so an edit can be changed or undone, and Export Time-lapse
// Video remakes the video with the same cuts.
const {FPS,HOLD,SHORT,needsShort}=require('./video-plan');
// frame-000042.jpg → 42; names sort by this number, so a cut can be found again even if the frame
// it named is gone (the nearest one inside the cut is used).
const number=file=>{const m=/(\d+)\.\w+$/.exec(String(file));return m?Number(m[1]):NaN;};
function normalEdit(edit,frames){
 const e=edit&&typeof edit==='object'?edit:{},count=frames.length,last=count-1;
 let start=0,end=null;
 if(typeof e.from==='string'){const n=number(e.from),i=frames.findIndex(f=>number(f.file)>=n);start=i<0?last:i;}
 else if(Number.isInteger(e.start)&&e.start>0)start=Math.min(e.start,last);
 if(typeof e.to==='string'){const n=number(e.to);let i=-1;frames.forEach((f,j)=>{if(number(f.file)<=n)i=j;});end=i>=0&&i<last?i:null;}
 else if(Number.isInteger(e.end)&&e.end<last)end=Math.max(e.end,0);
 start=Math.max(start,0);
 if(end!==null&&end<start)end=null;
 const leftOut=Array.isArray(e.leftOut)?[...new Set(e.leftOut.filter(f=>typeof f==='string'))]:[];
 return {start,end,leftOut};
}
// The form kept in session.json.
function stored(edit,frames){return {from:edit.start>0?frames[edit.start].file:null,to:edit.end!==null?frames[edit.end].file:null,leftOut:edit.leftOut.slice()};}
function isEdited(edit){return !!edit&&(edit.start>0||edit.end!==null||edit.leftOut.length>0);}
// 'kept', 'trimmed' (before the start or after the end) or 'out' (left out on its own).
function kindOf(frames,edit,i){
 if(i<edit.start||(edit.end!==null&&i>edit.end))return 'trimmed';
 return edit.leftOut.includes(frames[i].file)?'out':'kept';
}
function keptFrames(manifest){
 const frames=manifest.frames||[],edit=normalEdit(manifest.edit,frames),out=new Set(edit.leftOut);
 return frames.filter((f,i)=>i>=edit.start&&(edit.end===null||i<=edit.end)&&!out.has(f.file));
}
// Runs of the same kind, for drawing the timeline: [{from,to,kind}] with `to` inclusive.
function runs(frames,edit){
 const list=[];
 for(let i=0;i<frames.length;i++){const kind=kindOf(frames,edit,i),last=list[list.length-1];if(last&&last.kind===kind)last.to=i;else list.push({from:i,to:i,kind});}
 return list;
}
function startAt(edit,i){return {...edit,start:i,end:edit.end!==null&&edit.end<i?null:edit.end};}
function endAt(edit,i,count){return {...edit,end:i>=count-1?null:i,start:edit.start>i?0:edit.start};}
function toggle(edit,file){return {...edit,leftOut:edit.leftOut.includes(file)?edit.leftOut.filter(f=>f!==file):edit.leftOut.concat(file)};}
const seconds=s=>(Math.round(s*10)/10).toFixed(1).replace(/\.0$/,'')+' s';
function summary(frames,edit){
 const kept=frames.filter((_,i)=>kindOf(frames,edit,i)==='kept').length;
 if(!kept)return {kept,text:'Every snapshot is left out. Put some back to make a video.'};
 const of=kept===frames.length?(kept===1?'1 snapshot':kept+' snapshots'):kept+' of '+frames.length+' snapshots';
 return {kept,text:of+' · '+seconds(kept/FPS+HOLD)+' video'+(needsShort(kept)?' and a '+SHORT+'-second version':'')};
}
function clock(ms){
 if(!Number.isFinite(ms))return '';
 const d=new Date(ms),two=n=>String(n).padStart(2,'0');
 return two(d.getHours())+':'+two(d.getMinutes());
}
function position(frames,edit,i){
 const kind=kindOf(frames,edit,i),time=clock(frames[i]&&frames[i].capturedAt);
 return 'Snapshot '+(i+1)+' of '+frames.length+(time?' · '+time:'')+(kind==='out'?' · Left out':kind==='trimmed'?' · Trimmed':'');
}
// Playing previews the video: only kept snapshots, at the video's frame rate. It starts at the
// snapshot on screen, or the next kept one after it; from the last kept one (or past it) it starts
// over from the first. null when every snapshot is cut.
function playFrom(frames,edit,at){
 const kept=[];for(let i=0;i<frames.length;i++)if(kindOf(frames,edit,i)==='kept')kept.push(i);
 if(!kept.length)return null;
 const next=kept.find(i=>i>=at);
 return next===undefined||next===kept[kept.length-1]?kept[0]:next;
}
// The kept snapshot after `at`, or null at the end. Uses the edit as it is now, so a snapshot left
// out while playing is skipped from then on.
function playNext(frames,edit,at){
 for(let i=at+1;i<frames.length;i++)if(kindOf(frames,edit,i)==='kept')return i;
 return null;
}
// Playback follows the clock, not the timer's ticks: when drawing a snapshot takes longer than a
// frame (Sketch in the background, a large artboard), it skips ahead instead of slowing down, so
// it lasts as long as the video. Moves `steps` kept snapshots on from `at`; ended at the last one.
function playAdvance(frames,edit,at,steps){
 let i=at;
 for(let k=0;k<steps;k++){const next=playNext(frames,edit,i);if(next===null)return {at:i,ended:true};i=next;}
 return {at:i,ended:false};
}
const PLAY_INTERVAL=1/FPS;
module.exports={playFrom,playNext,playAdvance,PLAY_INTERVAL,normalEdit,stored,isEdited,kindOf,keptFrames,runs,startAt,endAt,toggle,summary,position,clock};
