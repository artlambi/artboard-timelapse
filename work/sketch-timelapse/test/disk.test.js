const test=require('node:test');const assert=require('node:assert/strict');
const {LOW_SPACE,formatBytes,lowSpaceMessage,videoSpaceNeeded,videoSpaceError}=require('../src/disk');
test('sizes read the way Finder shows them',()=>{
 assert.equal(formatBytes(640e6),'640 MB');assert.equal(formatBytes(1.234e9),'1.2 GB');assert.equal(formatBytes(12.6e9),'13 GB');assert.equal(formatBytes(0),'0 MB');
});
test('the pause threshold and the video estimate',()=>{
 assert.equal(LOW_SPACE,1e9);
 // From the encoder's bitrate and the videos' length, not the snapshots' file size: 1180×1536 is
 // 7.25 Mbit/s; 300 snapshots make a 32 s video and a 30 s one.
 assert.equal(Math.round(videoSpaceNeeded({width:1180,height:1536,seconds:62})/1e6),270);
 assert.equal(videoSpaceNeeded({width:4,height:4,seconds:8}),4e6/8*8*1.25+200e6,'small artboards use the 4 Mbit/s floor');
 assert.equal(lowSpaceMessage(640e6),'Your disk is almost full (640 MB left), so recording is paused. Free up some space, then Resume.');
 const e=videoSpaceError(1.2e9,640e6);assert.equal(e.lowSpace,true);
 assert.equal(e.message,'Not enough disk space to make the video: it needs about 1.2 GB and 640 MB is free. Free up some space, then use Export Time-lapse Video.');
});
