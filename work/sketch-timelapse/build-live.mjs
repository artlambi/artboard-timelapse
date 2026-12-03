import {build} from 'esbuild';
import fs from 'node:fs';import path from 'node:path';
const output=path.resolve('./LiveTest.sketchplugin/Contents/Sketch');fs.mkdirSync(output,{recursive:true});
const entries={start:'Start',toggle:'Toggle',finish:'Finish',status:'Status',retry:'Retry'};
const commands=Object.entries(entries).map(([id,name])=>({name,identifier:id,script:'commands.js',handler:id}));
fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify({name:'Artboard Time-lapse',identifier:'com.artlambi.artboard-timelapse',version:'0.1.0',disableCocoaScriptPreprocessor:true,description:'Record an artboard’s progress and export a local time-lapse.',author:'Artboard Time-lapse',compatibleVersion:'2026.3',commands,menu:{title:'Artboard Time-lapse',items:Object.keys(entries)}},null,2));
await build({entryPoints:['test/live-entry.js'],outfile:path.join(output,'commands.js'),bundle:true,format:'iife',globalName:'TimeLapse',platform:'neutral',mainFields:['main'],target:'safari15',external:['sketch','sketch/*','buffer','path','timers','util','events','stream','os','process','string_decoder'],plugins:[{name:'sketch-runtime',setup(build){build.onResolve({filter:/^fs$/},()=>({path:path.resolve('src/sketch-io.js')}));build.onResolve({filter:/^child_process$/},()=>({path:path.resolve('node_modules/@skpm/child_process/index.js')}));}}],banner:{js:"var Buffer = require('buffer').Buffer;"},footer:{js:Object.keys(entries).map(key=>`var ${key} = function(context) { return TimeLapse.${key}(context); };`).join('\n')}});
console.log(output);
