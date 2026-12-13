// Builds native/encoder.swift into a universal (Apple silicon + Intel) executable at
// native/build/timelapse-encoder, only when the source is newer. build.mjs bundles it into the
// plugin; the tests run it directly.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';import path from 'node:path';
const source=path.resolve('native/encoder.swift'),dir=path.resolve('native/build'),output=path.join(dir,'timelapse-encoder');
export function buildEncoder(){
 if(fs.existsSync(output)&&fs.statSync(output).mtimeMs>=fs.statSync(source).mtimeMs)return output;
 fs.mkdirSync(dir,{recursive:true});
 const slices=['arm64','x86_64'].map(arch=>{const out=path.join(dir,'encoder-'+arch);execFileSync('swiftc',['-O','-target',arch+'-apple-macos12',source,'-o',out],{stdio:'inherit'});return out;});
 execFileSync('lipo',['-create',...slices,'-output',output]);
 for(const slice of slices)fs.rmSync(slice);
 return output;
}
if(import.meta.url===`file://${process.argv[1]}`)console.log(buildEncoder());
