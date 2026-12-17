import {build} from 'esbuild';
import fs from 'node:fs';import path from 'node:path';import {buildEncoder} from './build-encoder.mjs';
const version=JSON.parse(fs.readFileSync('package.json','utf8')).version,script=`commands-v${version}.js`;
const output=path.resolve('../../outputs/Artboard Time-lapse.sketchplugin/Contents/Sketch');fs.mkdirSync(output,{recursive:true});
for(const old of fs.readdirSync(output))if(/^commands-v.*\.js$/.test(old))fs.rmSync(path.join(output,old));
// Menu order with '-' separators: recording, then status and videos, then Settings at the bottom.
const entries={start:'Start Recording…',startNew:'New Recording…',toggle:'Pause or Resume',finish:'Finish Recording',status:'Show Recordings',exportSaved:'Export Time-lapse Video…',preferences:'Settings…'};
const menuItems=['start','startNew','-','toggle','finish','-','status','exportSaved','-','preferences'];
const commands=Object.entries(entries).map(([id,name])=>({name,identifier:id,script,handler:id}));
commands.push({identifier:'follow-edits',script,handlers:{onDocumentChanged:'onDocumentChanged',actions:{OpenDocument:'onOpenDocument','CloseDocument.finish':'onCloseDocument'}}});
fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify({name:'Artboard Time-lapse',identifier:'com.artlambi.artboard-timelapse',version,disableCocoaScriptPreprocessor:true,description:'Record an artboard’s progress and export a local time-lapse.',author:'@artlambi',homepage:'https://github.com/artlambi/artboard-timelapse',appcast:'https://raw.githubusercontent.com/artlambi/artboard-timelapse/main/.appcast.xml',compatibleVersion:'2026.3',commands,menu:{title:'Artboard Time-lapse',items:menuItems}},null,2));
await build({entryPoints:['src/commands.js'],outfile:path.join(output,script),bundle:true,format:'iife',globalName:'TimeLapse',platform:'neutral',mainFields:['main'],target:'safari15',external:['sketch','sketch/*','buffer','path','timers','util','events','stream','os','process','string_decoder'],plugins:[{name:'sketch-runtime',setup(build){build.onResolve({filter:/^fs$/},()=>({path:path.resolve('src/sketch-io.js')}));build.onResolve({filter:/^child_process$/},()=>({path:path.resolve('node_modules/@skpm/child_process/index.js')}));}}],banner:{js:"var Buffer = require('buffer').Buffer;"},footer:{js:[...Object.keys(entries),'onDocumentChanged','onOpenDocument','onCloseDocument'].map(key=>`var ${key} = function(context) { return TimeLapse.${key}(context); };`).join('\n')}});
console.log(output);
const resources=path.resolve(output,'../Resources');fs.mkdirSync(resources,{recursive:true});
// The video encoder (native/encoder.swift), so no FFmpeg is needed.
fs.copyFileSync(buildEncoder(),path.join(resources,'timelapse-encoder'));fs.chmodSync(path.join(resources,'timelapse-encoder'),0o755);
const notices=['@skpm/fs','@skpm/child_process'].map(name=>name+'\n\n'+fs.readFileSync(path.join('node_modules',name,'LICENSE'),'utf8')).join('\n\n----------------\n\n');
fs.writeFileSync(path.join(resources,'THIRD-PARTY-NOTICES.txt'),notices);
