import {build} from 'esbuild';
import fs from 'node:fs';import path from 'node:path';
// Unshipped live QA harness: separate identifier, disposable document only.
const output=path.resolve('QA04.sketchplugin/Contents/Sketch');fs.rmSync(path.resolve('QA04.sketchplugin'),{recursive:true,force:true});fs.mkdirSync(output,{recursive:true});

const script='qa-'+Date.now()+'.js';
const entries=['front','setup','start','edit','select','jank','inspect','resize','toggle','finish','close','views','glassinfo','preview','unpreview','probe','formats','set','tree','settingspreview','unsettings','flags','legacy','stopclick'];
const commands=entries.map(id=>({name:id,identifier:id,script:script,handler:id}));
commands.push({identifier:'qa-events',script:script,handlers:{onDocumentChanged:'onDocumentChanged',actions:{'CloseDocument.finish':'onCloseDocument'}}});
fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify({name:'Time-lapse 0.4 QA',identifier:'com.artlambi.timelapse-qa-v04',version:'0.4.0',disableCocoaScriptPreprocessor:true,compatibleVersion:'2026.3',commands,menu:{title:'Time-lapse 0.4 QA',items:entries}},null,2));
await build({entryPoints:['test/qa-04-entry.js'],outfile:path.join(output,script),bundle:true,format:'iife',globalName:'TimeLapse',platform:'neutral',mainFields:['main'],target:'safari15',external:['sketch','sketch/*','buffer','path','timers','util','events','stream','os','process','string_decoder'],plugins:[{name:'sketch-runtime',setup(build){build.onResolve({filter:/^fs$/},()=>({path:path.resolve('src/sketch-io.js')}));build.onResolve({filter:/^child_process$/},()=>({path:path.resolve('node_modules/@skpm/child_process/index.js')}));}}],banner:{js:"var Buffer = require('buffer').Buffer;"},footer:{js:[...entries,'onDocumentChanged','onCloseDocument'].map(key=>`var ${key} = function(context) { return TimeLapse.${key}(context); };`).join('\n')}});
console.log(output);
