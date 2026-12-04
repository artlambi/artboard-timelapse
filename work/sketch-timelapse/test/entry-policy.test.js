const test=require('node:test'),assert=require('node:assert/strict');
const {entryAction,rememberSession,rememberDismissal,lookup}=require('../src/entry-policy');
const input={event:'edit',hasTarget:true,mode:'ask'};
test('first artwork edit asks; opening an empty document and repeated prompts do nothing',()=>{
 assert.equal(entryAction(input),'prompt-new');assert.equal(entryAction({...input,event:'open'}),'none');
 assert.equal(entryAction({...input,hasTarget:false}),'none');assert.equal(entryAction({...input,seen:true}),'none');
 assert.equal(entryAction({...input,busy:true}),'none');assert.equal(entryAction({...input,record:{dismissed:true}}),'none');
});
test('automatic is opt-in and manual suppresses prompts',()=>{
 assert.equal(entryAction({...input,mode:'auto'}),'start-new');assert.equal(entryAction({...input,mode:'manual'}),'none');
});
test('reopening unfinished recording asks or resumes, paused stays paused, finished never resumes',()=>{
 const base={...input,event:'open',record:{folder:'/session'},manifest:{state:'suspended',resumeState:'recording'}};
 assert.equal(entryAction(base),'prompt-resume');assert.equal(entryAction({...base,mode:'auto'}),'resume');
 assert.equal(entryAction({...base,manifest:{state:'suspended',resumeState:'paused'}}),'restore-paused');
 assert.equal(entryAction({...base,manifest:{state:'stopped'}}),'none');
 assert.equal(entryAction({...base,event:'edit',manifest:{state:'stopped'}}),'prompt-new');
 assert.equal(entryAction({...base,manifest:null}),'recover');
});
test('document links and dismissals survive fresh plugin contexts without affecting other documents',()=>{
 const values={};const settings={settingForKey:k=>values[k],setSettingForKey:(k,v)=>values[k]=JSON.parse(JSON.stringify(v))};
 rememberSession(settings,{folder:'/frames/A',manifest:{documentId:'A'}},'/design.sketch');rememberDismissal(settings,'B');
 assert.equal(lookup(settings,'A').folder,'/frames/A');assert.equal(lookup(settings,'B').dismissed,true);assert.equal(lookup(settings,'C'),null);
});
test('saved paths retain the recording link when unsaved metadata is discarded',()=>{
 const values={},settings={settingForKey:k=>values[k],setSettingForKey:(k,v)=>values[k]=v};
 rememberSession(settings,{folder:'/frames/A',manifest:{documentId:'A',documentKey:'stable'}},'/design.sketch');
 assert.equal(lookup(settings,'path:/design.sketch').folder,'/frames/A');
 rememberDismissal(settings,'stable','/design.sketch');assert.equal(lookup(settings,'path:/design.sketch').dismissed,true);
});

test('a finished recording whose frames were deleted is not treated as missing',()=>{
 assert.equal(entryAction({...input,record:{folder:'/gone/Frames'}}),'recover');
 assert.equal(entryAction({...input,record:{folder:'/gone/Frames',finished:true}}),'prompt-new');
 assert.equal(entryAction({...input,event:'open',record:{folder:'/gone/Frames',finished:true}}),'none');
});
