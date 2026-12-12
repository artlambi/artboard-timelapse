const sketch=require('sketch'),settings=require('sketch/settings');
const commands=require('../src/commands');
const {selectedTarget}=require('../src/target');
exports.start=()=>commands.startRecording(selectedTarget(sketch.getSelectedDocument()),'/Users/artlambi/Documents/Codex/2026-10-08/i-m-looking-for-a-way/work/sketch-timelapse/live-captures');
exports.toggle=commands.toggle;
exports.finish=commands.finish;
exports.status=()=>console.log(JSON.stringify(Object.values(settings.sessionVariable('recordingsV2')||{}).pop()));
exports.retry=()=>commands.exportFolder(settings.settingForKey('lastSession'));
