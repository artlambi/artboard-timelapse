const sketch=require('sketch'),settings=require('sketch/settings'),fs=require('fs');
const commands=require('../src/commands');
const root='/Users/artlambi/Documents/Codex/2026-10-08/i-m-looking-for-a-way/work/sketch-timelapse/resume-qa';
const file=root+'/Resume QA.sketch';
function doc(){return sketch.getDocuments().find(d=>d.path&&decodeURIComponent(d.path)===file);}
Object.assign(exports,commands);
exports.setup=()=>{
 const d=new sketch.Document();d.selectedPage.name='Resume QA';
 const board=new sketch.Group.Frame({name:'Resume QA',parent:d.selectedPage,frame:{x:0,y:0,width:320,height:200}});
 d.selectedLayers.layers=[board];settings.setSettingForKey('qaDoc',d.id);settings.setSettingForKey('qaBoard',board.id);
 settings.setSettingForKey('captureRoot',root);settings.setSettingForKey('recordingMode','ask');
 d.save(file);console.log(JSON.stringify({id:d.id,board:board.id,file}));
};
exports.edit=()=>{
 const d=doc(),board=d.getLayerWithID(settings.settingForKey('qaBoard'));
 const n=board.layers.length;
 new sketch.ShapePath({parent:board,name:'Progress '+n,shapeType:sketch.ShapePath.ShapeType.Oval,frame:{x:20+n*35,y:50,width:60,height:60},style:{fills:[n%2?'#CB7159':'#737BB3'],borders:[]}});
 console.log(JSON.stringify({ok:true,layers:board.layers.length}));
};
exports.close=()=>{const d=doc();if(d)d.close();console.log('closed');};
exports.reopen=()=>{const fiber=require('sketch/async').createFiber();sketch.Document.open(file,(error,d)=>{console.log(JSON.stringify({error:error&&String(error),id:d&&d.id}));fiber.cleanup();});};
exports.inspect=()=>console.log(JSON.stringify({active:Object.values(settings.sessionVariable('recordingsV2')||{}).pop(),index:settings.settingForKey('documentRecordingsV1'),mode:settings.settingForKey('recordingMode'),seen:doc()&&settings.sessionVariable('entrySeen:'+(settings.documentSettingForKey(doc(),'recordingIdentity')||doc().id))}));
exports.auto=()=>settings.setSettingForKey('recordingMode','auto');
exports.ask=()=>settings.setSettingForKey('recordingMode','ask');
exports.onDocumentChanged=context=>{const d=sketch.getSelectedDocument();if(d&&doc()&&d.id===doc().id)commands.onDocumentChanged(context);};
exports.onOpenDocument=context=>{console.log('QA open action '+JSON.stringify(Object.keys(context.actionContext||{})));commands.onOpenDocument(context);};
exports.onCloseDocument=context=>{console.log('QA close action '+JSON.stringify(Object.keys(context.actionContext||{})));commands.onCloseDocument(context);};
exports.prepare=()=>{settings.setSettingForKey('qaBoard','81ED880A-94D4-46F7-9165-EA1D302478D7');settings.setSettingForKey('captureRoot',root);settings.setSettingForKey('recordingMode','ask');console.log('prepared');};
exports.offer=()=>commands.considerDocument(doc(),'edit',{documentId:doc().id,layerId:settings.settingForKey('qaBoard'),name:'Resume QA',width:320,height:200});
exports.showOffer=()=>{const d=doc();settings.setSessionVariable('entrySeen:'+(settings.documentSettingForKey(d,'recordingIdentity')||d.id),null);exports.offer();};

exports.save=()=>{doc().save();console.log('saved');};
exports.diagnose=()=>{console.log('before panel');require('../src/native-ui').offer({name:'UI check',isAvailable:()=>true,isVisible:()=>true,onAccept:()=>console.log('accepted'),onDismiss:()=>console.log('dismissed')});console.log('after panel');};
