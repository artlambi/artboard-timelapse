const test=require('node:test'),assert=require('node:assert/strict');
const d=require('../src/destination');
const has=list=>folder=>list.includes(folder);

test('the folder that holds a recording, for new and older layouts',()=>{
 assert.equal(d.rootOf('/Drive/Mesh/Telegram/header — 11 Dec 2026 19.46/Frames'),'/Drive/Mesh/Telegram');
 assert.equal(d.rootOf('/Pictures/Screenshots/Header-abc123'),'/Pictures/Screenshots');
 assert.equal(d.rootOf(null),null);
});
test('synced drives are named, and anything else is only on this Mac',()=>{
 const home='/Users/a';
 assert.equal(d.whereLabel(home+'/Library/CloudStorage/GoogleDrive-a@b.com/Shared drives/Mesh'),'Google Drive');
 assert.equal(d.whereLabel(home+'/Library/Mobile Documents/com~apple~CloudDocs/Work'),'iCloud Drive');
 assert.equal(d.whereLabel(home+'/Library/CloudStorage/Dropbox/Work'),'Dropbox');
 assert.equal(d.whereLabel(home+'/Dropbox/Work'),'Dropbox');
 assert.equal(d.whereLabel(home+'/Documents/Work',home+'/Library/Mobile Documents/com~apple~CloudDocs/Documents/Work'),'iCloud Drive','Documents kept in iCloud');
 assert.equal(d.whereLabel(home+'/Pictures/Screenshots'),'Only on this Mac');
});
test('a Sketch file saved in a folder suggests that folder, but not Sketch’s own storage',()=>{
 assert.equal(d.documentFolder('/Drive/Mesh/Telegram/header.sketch'),'/Drive/Mesh/Telegram');
 assert.equal(d.documentFolder('/Users/a/Library/Containers/com.bohemiancoding.sketch3/Data/Library/Application Support/com.bohemiancoding.sketch3/cloud/x.sketch'),null);
 assert.equal(d.documentFolder('/Users/a/Library/Application Support/com.bohemiancoding.sketch3/Autosave/x.sketch'),null);
 assert.equal(d.documentFolder(null),null);assert.equal(d.documentFolder('/design.sketch'),null);
});
test('the suggested folder: last recording’s folder, then next to the file, then the latest pick, then the default',()=>{
 const all=['/last','/file','/recent','/default'];
 const pick=(exists,extra={})=>d.suggestion({lastForDocument:'/last',documentPath:'/file/x.sketch',recent:['/recent'],defaultRoot:'/default',exists:has(exists),...extra});
 assert.equal(pick(all),'/last');
 assert.equal(pick(all.slice(1)),'/file','a folder that is gone is skipped');
 assert.equal(pick(all.slice(2)),'/recent');
 assert.equal(pick(['/default']),'/default');
 assert.equal(pick([]),null);
});
test('the menu lists each folder once, the suggested one first, and only folders that exist',()=>{
 const folders=d.menuFolders({suggested:'/b',recent:['/a','/b','/gone','/c'],defaultRoot:'/a',exists:has(['/a','/b','/c'])});
 assert.deepEqual(folders,['/b','/a','/c']);
 assert.deepEqual(d.menuFolders({suggested:null,recent:[],defaultRoot:null,exists:()=>true}),[]);
});
test('recent folders keep the latest pick first, without repeats, up to five',()=>{
 let recent=[];for(const f of ['/1','/2','/3','/2','/4','/5','/6'])recent=d.rememberRecent(recent,f);
 assert.deepEqual(recent,['/6','/5','/4','/2','/3']);
 assert.deepEqual(d.rememberRecent(undefined,'/x'),['/x']);
});
test('menu titles add the parent folder when two folders share a name',()=>{
 assert.deepEqual(d.folderTitles(['/Mesh/Telegram/Recordings','/Other/Recordings','/Pictures/Screenshots']),['Recordings — Telegram','Recordings — Other','Screenshots']);
});
test('a synced folder’s place is the same on every Mac: the drive and the path inside it',()=>{
 assert.deepEqual(d.cloudLocation('/Users/a/Library/CloudStorage/GoogleDrive-a@b.com/Shared drives/Mesh/Telegram/Rec/Frames'),{drive:'GoogleDrive',path:'Shared drives/Mesh/Telegram/Rec/Frames'});
 assert.deepEqual(d.cloudLocation('/Users/a/Library/Mobile Documents/com~apple~CloudDocs/Work/Frames'),{drive:'iCloud',path:'com~apple~CloudDocs/Work/Frames'});
 assert.deepEqual(d.cloudLocation('/Users/a/Library/CloudStorage/Dropbox-Personal/Work/Frames'),{drive:'Dropbox',path:'Work/Frames'});
 assert.equal(d.cloudLocation('/Users/a/Pictures/Screenshots/Rec/Frames'),null);
});
test('on another Mac, the same place is looked for in each drive of that kind',()=>{
 const list=()=>['GoogleDrive-a@b.com','GoogleDrive-c@d.com','Dropbox','OneDrive-Work'];
 assert.deepEqual(d.cloudCandidates({drive:'GoogleDrive',path:'Shared drives/Mesh/F'},'/Users/z',list),['/Users/z/Library/CloudStorage/GoogleDrive-a@b.com/Shared drives/Mesh/F','/Users/z/Library/CloudStorage/GoogleDrive-c@d.com/Shared drives/Mesh/F']);
 assert.deepEqual(d.cloudCandidates({drive:'iCloud',path:'com~apple~CloudDocs/W'},'/Users/z',list),['/Users/z/Library/Mobile Documents/com~apple~CloudDocs/W']);
 assert.deepEqual(d.cloudCandidates({drive:'GoogleDrive',path:'../../etc'},'/Users/z',list),[],'never outside the drive');
 assert.deepEqual(d.cloudCandidates({drive:'Box',path:'x'},'/Users/z',()=>{throw Error('no CloudStorage');}),[]);
});
