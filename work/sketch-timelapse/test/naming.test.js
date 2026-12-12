const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {root,png,target}=require('./helpers');
const {createSession,appendFrame,loadSession}=require('../src/session');
const {stamp,recordingTitle,documentName}=require('../src/naming');
const {tidyLegacyNames}=require('../src/tidy');
function store(values={}){return {values,settingForKey:k=>values[k],setSettingForKey:(k,v)=>values[k]=v,sessionVariable:k=>values['session:'+k],setSessionVariable:(k,v)=>values['session:'+k]=v};}

test('recording titles name the document and artboard once each',()=>{
 assert.equal(recordingTitle('/Projects/Garden.sketch','Hero'),'Garden — Hero');
 assert.equal(recordingTitle('/Projects/signal%20visual.sketch','signal visual'),'signal visual','same name is not repeated');
 assert.equal(recordingTitle(null,'Hero'),'Untitled — Hero');
 assert.equal(documentName('/a/b/Plan.sketchcloud'),'Plan');
 assert.equal(stamp(new Date(2026,11,4,9,5)),'4 Dec 2026 09.05');
});
test('older folders and videos with random identifiers get readable names, and the index follows',t=>{
 const base=root(t),old=createSession(base,{...target,name:'email header / instagram'});appendFrame(old,png(),1);
 fs.writeFileSync(path.join(old.folder,'timelapse-mx7qdr70-f93hy3jt.mp4'),'second');
 fs.writeFileSync(path.join(old.folder,'timelapse-mx7nbifr-bkstv9yx.mp4'),'first');
 const running=createSession(base,{...target,name:'Running'});
 const settings=store({documentRecordingsV1:{key:{folder:old.folder,path:'/Projects/Brand.sketch'},'path:/Projects/Brand.sketch':{folder:old.folder,path:'/Projects/Brand.sketch'},other:{folder:running.folder,path:null}},lastSession:old.folder,'session:recordingsV2':{t1:{token:'t1',state:'suspended',folder:old.folder,count:1}}});
 assert.match(path.basename(old.folder),/-[0-9a-z]+-[0-9a-z]+$/);
 const renamed=tidyLegacyNames(settings,{activeFolders:[running.folder]});
 const next=renamed[old.folder];
 assert.match(path.basename(next),/^Brand — email header - instagram — \d{1,2} [A-Z][a-z]{2} \d{4} \d{2}\.\d{2}$/);
 assert.equal(fs.existsSync(old.folder),false);assert.equal(fs.existsSync(running.folder),true,'the running recording is left alone');
 assert.equal(fs.readFileSync(path.join(next,'Brand — email header - instagram.mp4'),'utf8'),'first','the oldest video gets the plain name');
 assert.equal(fs.readFileSync(path.join(next,'Brand — email header - instagram 2.mp4'),'utf8'),'second');
 assert.equal(settings.values.documentRecordingsV1.key.folder,next);assert.equal(settings.values.documentRecordingsV1['path:/Projects/Brand.sketch'].folder,next);
 assert.equal(settings.values.documentRecordingsV1.other.folder,running.folder);assert.equal(settings.values.lastSession,next);
 assert.deepEqual(settings.values['session:recordingsV2'].t1,{token:'t1',state:'suspended',folder:next,count:1},'Finish falls back to the renamed folder');
 const saved=loadSession(next).manifest;assert.equal(saved.frames.length,1);assert.equal(saved.title,'Brand — email header / instagram');
 assert.deepEqual(tidyLegacyNames(settings,{activeFolders:[running.folder]}),{},'readable folders are not renamed again');
});
