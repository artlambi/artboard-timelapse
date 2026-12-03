const fs=require('@skpm/fs');
const {Buffer}=require('buffer');
const {createCheckedIO}=require('./checked-io');
let lastError;
module.exports=createCheckedIO(fs,(file,data,encoding,exclusive)=>{
 const error=MOPointer.alloc().init();
 const bytes=Buffer.from(data,encoding).toNSData();
 const written=bytes.writeToFile_options_error(file,exclusive?2:1,error);
 lastError=error.value()?String(error.value().localizedDescription()):null;
 return Boolean(written);
},()=>lastError);
