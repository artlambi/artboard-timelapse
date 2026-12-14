// Where a new recording is saved. The Record prompt offers a folder menu: a suggested folder first,
// then recently used folders and the default from Settings, then Choose…. Pure logic: the caller
// passes in what it knows about the file system, so this runs the same in Sketch and in tests.
const RECENT_MAX=5;

// The folder that holds a session's recording folder: "<root>/<recording>/Frames" for recordings
// since 0.5.0, "<root>/<session>" for older flat sessions.
function rootOf(framesFolder){
 if(!framesFolder)return null;
 const parts=String(framesFolder).replace(/\/+$/,'').split('/');
 if(parts[parts.length-1]==='Frames')parts.pop();
 parts.pop();
 return parts.join('/')||null;
}

// Synced drives, recognised by where macOS keeps them. `real` is the folder with symlinks resolved,
// so a Documents or Desktop folder kept in iCloud Drive counts as iCloud Drive.
const DRIVES=[
 [/\/Library\/Mobile Documents\/com~apple~CloudDocs(\/|$)/,'iCloud Drive'],
 [/\/Library\/Mobile Documents\//,'iCloud Drive'],
 [/\/Library\/CloudStorage\/GoogleDrive-/,'Google Drive'],
 [/\/Library\/CloudStorage\/Dropbox/,'Dropbox'],
 [/\/Library\/CloudStorage\/OneDrive/,'OneDrive'],
 [/\/Library\/CloudStorage\/Box/,'Box'],
 [/\/Library\/CloudStorage\/[^/]+/,'Cloud storage']
];
function driveOf(folder,real){
 for(const candidate of [real,folder])if(candidate)for(const [pattern,name] of DRIVES)if(pattern.test(candidate))return name;
 if(folder&&/^\/Users\/[^/]+\/Dropbox(\/|$)/.test(folder))return 'Dropbox';
 return null;
}
function whereLabel(folder,real){return driveOf(folder,real)||'Only on this Mac';}

// A Sketch file saved in a project folder suggests that folder. Sketch keeps cloud documents and
// unsaved ones in its own app data, which is no place for a recording.
function documentFolder(documentPath){
 if(!documentPath)return null;
 const file=String(documentPath);
 if(!/\.sketch$/i.test(file))return null;
 if(/\/Library\/(Application Support|Containers|Group Containers|Caches)\//.test(file))return null;
 return file.slice(0,file.lastIndexOf('/'))||null;
}

// The starting folder, first match wins: the folder this document's last recording used, the folder
// next to the Sketch file, the most recent pick, then the default from Settings.
function suggestion({lastForDocument,documentPath,recent=[],defaultRoot,exists}){
 const candidates=[lastForDocument,documentFolder(documentPath),recent[0],defaultRoot];
 return candidates.find(folder=>folder&&exists(folder))||null;
}

// The menu's folders, suggested first, then recent picks and the default, each once and only if it
// still exists. Choose… is added by the prompt itself.
function menuFolders({suggested,recent=[],defaultRoot,exists,max=RECENT_MAX+2}){
 const out=[];
 for(const folder of [suggested,...recent,defaultRoot])if(folder&&!out.includes(folder)&&exists(folder))out.push(folder);
 return out.slice(0,max);
}

function rememberRecent(recent,folder,max=RECENT_MAX){
 if(!folder)return (recent||[]).slice(0,max);
 return [folder,...(recent||[]).filter(f=>f!==folder)].slice(0,max);
}

// Menu titles: the folder's name, with its parent's name added when two folders share a name.
function folderTitles(folders){
 const base=f=>String(f).split('/').filter(Boolean).pop()||f;
 const parent=f=>String(f).split('/').filter(Boolean).slice(-2,-1)[0]||'';
 return folders.map(f=>folders.filter(g=>base(g)===base(f)).length>1?base(f)+' — '+parent(f):base(f));
}

// A folder's place in a synced drive, the same on every Mac: the drive, and the path inside it.
// `real` has symlinks resolved. Google Drive's folder name carries the account, so only its kind is kept.
function cloudLocation(real){
 const m=String(real||'').match(/^.*?\/Library\/(Mobile Documents|CloudStorage\/([^/]+))\/(.+)$/);
 if(!m)return null;
 if(m[1]==='Mobile Documents')return {drive:'iCloud',path:m[3]};
 return {drive:m[2].split('-')[0],path:m[3]};
}
// Where that place is on this Mac: every drive of that kind (two Google accounts, say).
function cloudCandidates(location,home,list){
 if(!location||!location.drive||!location.path||String(location.path).split('/').includes('..'))return [];
 if(location.drive==='iCloud')return [home+'/Library/Mobile Documents/'+location.path];
 const storage=home+'/Library/CloudStorage';
 let names=[];try{names=list(storage).map(String);}catch(_){}
 return names.filter(name=>name===location.drive||name.startsWith(location.drive+'-')).sort().map(name=>storage+'/'+name+'/'+location.path);
}
module.exports={cloudLocation,cloudCandidates,rootOf,driveOf,whereLabel,documentFolder,suggestion,menuFolders,rememberRecent,folderTitles,RECENT_MAX};
