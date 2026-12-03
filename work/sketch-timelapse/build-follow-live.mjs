import {build} from 'esbuild';
import fs from 'node:fs';import path from 'node:path';
const output=path.resolve('./FollowTest.sketchplugin/Contents/Sketch');fs.mkdirSync(output,{recursive:true});
const entries={start:'Start',toggle:'Toggle',finish:'Finish',status:'Status',followThird:'Follow third'};
const commands=Object.entries(entries).map(([id,name])=>({name,identifier:id,script:'commands-v0.2.js',handler:id}));
commands.push({identifier:'follow-edits',script:'commands-v0.2.js',handlers:{onDocumentChanged:'onDocumentChanged'}});
fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify({name:'Artboard Time-lapse',identifier:'com.artlambi.timelapse-follow-qa',version:'0.2.0',disableCocoaScriptPreprocessor:true,description:'Record an artboard’s progress and export a local time-lapse.',author:'Artboard Time-lapse',compatibleVersion:'2026.3',commands,menu:{title:'Artboard Time-lapse',items:Object.keys(entries)}},null,2));
await build({entryPoints:['test/follow-live-entry.js'],outfile:path.join(output,'commands-v0.2.js'),bundle:true,format:'iife',globalName:'TimeLapse',platform:'neutral',mainFields:['main'],target:'safari15',external:['sketch','sketch/*','buffer','path','timers','util','events','stream','os','process','string_decoder'],plugins:[{name:'sketch-runtime',setup(build){build.onResolve({filter:/^fs$/},()=>({path:path.resolve('src/sketch-io.js')}));build.onResolve({filter:/^child_process$/},()=>({path:path.resolve('node_modules/@skpm/child_process/index.js')}));}}],banner:{js:"var Buffer = require('buffer').Buffer;"},footer:{js:[...Object.keys(entries),'onDocumentChanged'].map(key=>`var ${key} = function(context) { return TimeLapse.${key}(context); };`).join('\n')}});
console.log(output);
