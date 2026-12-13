// Every recording gets a full-length video: each snapshot for a tenth of a second, then the last one
// held for two seconds. When that runs longer than SHORT seconds, a second video shows the whole
// session in SHORT seconds (the same two-second hold at the end): every snapshot when they fit at
// up to 30 per second, otherwise evenly spaced ones.
const FPS=10,HOLD=2,SHORT=30,SHORT_FPS=30;
function fullPlan(count){return {frames:Array.from({length:count},(_,i)=>({index:i,start:i/FPS})),end:count/FPS+HOLD};}
function needsShort(count){return count/FPS+HOLD>SHORT;}
function shortPlan(count){
 const room=SHORT-HOLD,most=room*SHORT_FPS;
 if(count<=most){const step=room/count;return {frames:Array.from({length:count},(_,i)=>({index:i,start:i*step})),end:SHORT};}
 return {frames:Array.from({length:most},(_,i)=>({index:Math.round(i*(count-1)/(most-1)),start:i/SHORT_FPS})),end:SHORT};
}
module.exports={fullPlan,shortPlan,needsShort,FPS,HOLD,SHORT,SHORT_FPS};
