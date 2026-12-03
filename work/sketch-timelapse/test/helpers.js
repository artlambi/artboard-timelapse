const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const UPNG = require('upng-js');
exports.png = (color = [255, 0, 0, 255], w = 3, h = 3) => {
  const data = new Uint8Array(w*h*4);
  for(let i=0; i<data.length; i+=4) data.set(color, i);
  return Buffer.from(UPNG.encode([data.buffer], w, h, 0));
};
exports.root = t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sketch-timelapse-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true})); return root;
};
exports.target = {documentId:'doc',layerId:'frame',name:'Header',width:3,height:3};
