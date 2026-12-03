const KEY='recorder';const QUEUE='requests';
function claim(settings,token) {
 const active=settings.sessionVariable(KEY);
 if(active && !['stopped','error','suspended'].includes(active.state))throw Error('A time-lapse is already running. Finish it before starting another.');
 settings.setSessionVariable(KEY,{token,state:'starting',count:0});settings.setSessionVariable(QUEUE,[]);
}
function enqueue(settings,action,target) {
 const active=settings.sessionVariable(KEY);
 if(!active||['stopped','error','suspended'].includes(active.state))throw Error('No active recording. Use Export Saved Session for previous frames.');
 const requests=settings.sessionVariable(QUEUE)||[];
 const previous=requests[requests.length-1];
 if(action==='follow'&&previous&&previous.action==='follow'&&previous.target.layerId===target.layerId)return;
 requests.push({token:active.token,action,...(target?{target}:{})});settings.setSessionVariable(QUEUE,requests);
}
function drain(settings,token) {
 const active=settings.sessionVariable(KEY);
 if(!active||active.token!==token)return [];
 const requests=settings.sessionVariable(QUEUE)||[];
 if(!requests.length)return [];
 settings.setSessionVariable(QUEUE,[]);
 return requests.filter(r=>r.token===token);
}
module.exports={claim,enqueue,drain,KEY};
