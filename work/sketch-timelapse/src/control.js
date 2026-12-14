// The running recordings, shared through Sketch's session variables: every plugin command runs in
// its own script context, so a recording's timer, its indicator's buttons and the menu commands can
// only reach each other here. Each recording has a token; its status and its pending requests are
// kept under that token, so every open document can record at the same time, one recording each.
const KEY='recordingsV2',QUEUE='requestsV2',TERMINAL=['stopped','error','suspended'];
function live(status){return !!status&&!TERMINAL.includes(status.state);}
function recordings(settings){return settings.sessionVariable(KEY)||{};}
// A recording started by an earlier build of the plugin keeps running after an update until Sketch
// restarts, under the old single slot ('recorder', with one 'requests' list). It still holds its
// document, and the menu can still pause or finish it.
const LEGACY={key:'recorder',queue:'requests'};
function legacy(settings){const status=settings.sessionVariable(LEGACY.key);return live(status)&&status.token?{...status,legacy:true}:null;}
// A recording whose folder was trashed: nothing should point at it any more.
function forget(settings,token){
 const all={...recordings(settings)};delete all[token];settings.setSessionVariable(KEY,all);
 const queues={...(settings.sessionVariable(QUEUE)||{})};delete queues[token];settings.setSessionVariable(QUEUE,queues);
}
function setStatus(settings,token,status){settings.setSessionVariable(KEY,{...recordings(settings),[token]:status});}
// The recording of a document: the running one if there is one, otherwise the latest that ended
// (a suspended or failed recording still names its folder, which Finish falls back to).
function recordingFor(settings,documentId){
 const all=Object.values(recordings(settings)).filter(s=>s&&s.documentId===documentId);
 return all.find(live)||all.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))[0]||null;
}
// The most recent recording that ended without finishing (for example, its document was closed).
function latestEnded(settings){
 return Object.values(recordings(settings)).filter(s=>s&&['suspended','error'].includes(s.state)&&s.folder).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))[0]||null;
}
function liveFor(settings,documentId){
 const status=recordingFor(settings,documentId);if(live(status))return status;
 const old=legacy(settings);return old&&old.documentId===documentId?old:null;
}
function liveRecordings(settings){const old=legacy(settings);return [...Object.values(recordings(settings)).filter(live),...(old?[old]:[])];}
// Starting a recording takes the document's slot. Ended recordings of the same document are
// forgotten, so the shared list only ever holds about one entry per open document.
function claim(settings,token,documentId){
 if(liveFor(settings,documentId))throw Error('This document is already recording. Pause or finish it from its indicator first.');
 const kept={};for(const [key,status] of Object.entries(recordings(settings)))if(!(status&&status.documentId===documentId))kept[key]=status;
 settings.setSessionVariable(KEY,{...kept,[token]:{token,state:'starting',count:0,documentId,updatedAt:Date.now()}});
 const queues=settings.sessionVariable(QUEUE)||{};settings.setSessionVariable(QUEUE,{...queues,[token]:[]});
}
function enqueue(settings,token,action,target) {
 const old=legacy(settings);
 if(old&&old.token===token){const list=settings.sessionVariable(LEGACY.queue)||[];settings.setSessionVariable(LEGACY.queue,[...list,{token,action,...(target?{target}:{})}]);return;}
 const status=recordings(settings)[token];
 if(!live(status))throw Error('No active recording. Use Export Time-lapse Video for previous frames.');
 const queues=settings.sessionVariable(QUEUE)||{},requests=(queues[token]||[]).slice();
 const previous=requests[requests.length-1];
 if(action==='follow'&&previous&&previous.action==='follow'&&previous.target.layerId===target.layerId)return;
 requests.push({token,action,...(target?{target}:{})});settings.setSessionVariable(QUEUE,{...queues,[token]:requests});
}
function drain(settings,token) {
 // Only a running recording takes requests; an ended one's leftovers are ignored as stale.
 if(!live(recordings(settings)[token]))return [];
 const queues=settings.sessionVariable(QUEUE)||{},requests=queues[token]||[];
 if(!requests.length)return [];
 settings.setSessionVariable(QUEUE,{...queues,[token]:[]});
 return requests.filter(r=>r.token===token);
}
function pending(settings){return Object.values(settings.sessionVariable(QUEUE)||{}).reduce((n,list)=>n+(list?list.length:0),0);}
module.exports={forget,claim,enqueue,drain,setStatus,recordings,recordingFor,liveFor,liveRecordings,latestEnded,pending,live,KEY,QUEUE,TERMINAL};
