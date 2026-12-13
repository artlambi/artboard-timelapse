const fs=require('@skpm/fs');
const {Buffer}=require('buffer');
const {createCheckedIO}=require('./checked-io');
let lastError;
module.exports=createCheckedIO(fs,(file,data,encoding,exclusive)=>{
 const error=MOPointer.alloc().init();
 // Text (session.json) goes straight through NSString: converting it to a Buffer and then NSData in
 // JavaScript grew with the recording, to ~100 ms per write at 1,500 frames.
 const written=typeof data==='string'&&!exclusive&&(!encoding||/^utf-?8$/i.test(encoding))
  ?NSString.stringWithString(data).writeToFile_atomically_encoding_error(file,false,4,error)
  :Buffer.from(data,encoding).toNSData().writeToFile_options_error(file,exclusive?2:1,error);
 lastError=error.value()?String(error.value().localizedDescription()):null;
 return Boolean(written);
},()=>lastError);
