const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const UPNG = require('upng-js');
exports.png = (color = [255, 0, 0, 255], w = 3, h = 3) => {
  const data = new Uint8Array(w*h*4);
  for(let i=0; i<data.length; i+=4) data.set(color, i);
  return Buffer.from(UPNG.encode([data.buffer], w, h, 0));
};
// A minimal JPEG: SOI, a baseline start-of-frame with the size, filler that varies with
// the shade (so different shades give different bytes), EOI.
exports.jpeg = (shade = 0, w = 3, h = 3) => Buffer.from([0xFF,0xD8,0xFF,0xC0,0x00,0x11,0x08,h>>8,h&255,w>>8,w&255,0x03,1,0x11,0,2,0x11,1,3,0x11,shade&255,0xFF,0xD9]);
exports.root = t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sketch-timelapse-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true})); return root;
};
exports.target = {documentId:'doc',layerId:'frame',name:'Header',width:3,height:3};
