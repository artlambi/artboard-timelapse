// What the review window edits: where the video starts and ends, and single snapshots left out.
// Stored in session.json as `edit: {start, end, leftOut}` (indexes into frames, end inclusive or
// null for "to the last snapshot", and frame file names). Frames on disk are never touched, so an
// edit can be changed or undone, and Export Time-lapse Video remakes the video with the same cuts.
const {FPS,HOLD,SHORT,needsShort}=require('./video-plan');
function normalEdit(edit,count){
 const e=edit&&typeof edit==='object'?edit:{};
 const last=count-1;
 let start=Number.isInteger(e.start)&&e.start>0?Math.min(e.start,last):0;
 let end=Number.isInteger(e.end)&&e.end<last?Math.max(e.end,0):null;
 if(end!==null&&end<start)end=null;
 const leftOut=Array.isArray(e.leftOut)?[...new Set(e.leftOut.filter(f=>typeof f==='string'))]:[];
 return {start,end,leftOut};
}
function isEdited(edit){return !!edit&&(edit.start>0||edit.end!==null||edit.leftOut.length>0);}
// 'kept', 'trimmed' (before the start or after the end) or 'out' (left out on its own).
function kindOf(frames,edit,i){
 if(i<edit.start||(edit.end!==null&&i>edit.end))return 'trimmed';
 return edit.leftOut.includes(frames[i].file)?'out':'kept';
}
function keptFrames(manifest){
 const frames=manifest.frames||[],edit=normalEdit(manifest.edit,frames.length),out=new Set(edit.leftOut);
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
module.exports={normalEdit,isEdited,kindOf,keptFrames,runs,startAt,endAt,toggle,summary,position,clock};
