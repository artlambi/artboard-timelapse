function createCheckedIO(base,write,errorMessage) {
 return {...base,writeFileSync(file,data,options){
  const exclusive=options && options.flag==='wx';
  if(exclusive && base.existsSync(file))throw Error('File already exists: '+file);
  const encoding=typeof options==='string'?options:(options && options.encoding);
  if(!write(file,data,encoding,exclusive))throw Error('Unable to save '+file+': '+(errorMessage()||'filesystem write failed'));
 }};
}
module.exports={createCheckedIO};
