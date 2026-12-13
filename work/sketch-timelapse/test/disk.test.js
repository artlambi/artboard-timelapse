const test=require('node:test');const assert=require('node:assert/strict');
const {LOW_SPACE,formatBytes,lowSpaceMessage,videoSpaceNeeded,videoSpaceMessage}=require('../src/disk');
test('sizes read the way Finder shows them',()=>{
 assert.equal(formatBytes(640e6),'640 MB');assert.equal(formatBytes(1.234e9),'1.2 GB');assert.equal(formatBytes(12.6e9),'13 GB');assert.equal(formatBytes(0),'0 MB');
});
test('the pause threshold and the video estimate',()=>{
 assert.equal(LOW_SPACE,1e9);assert.equal(videoSpaceNeeded(100e6),350e6);
 assert.equal(lowSpaceMessage(640e6),'Your disk is almost full (640 MB left), so recording is paused. Free up some space, then Resume.');
 assert.equal(videoSpaceMessage(1.2e9,640e6),'Not enough disk space to make the video: it needs about 1.2 GB and 640 MB is free. Free up some space, then use Export Time-lapse Video.');
});
