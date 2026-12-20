/* ETS package v1: data-only ZIP archives, no executable content. */
(function(root){
'use strict';
const LIMIT=25*1024*1024, IMAGE_LIMIT=2*1024*1024, MODES=['cards','picture_quiz','recall','complete','word_list'];
function fail(message){throw new Error(message);}
function str(v,name,max,required=false){if(v==null&&!required)return '';if(typeof v!=='string')fail(name+' must be text.');const s=v.trim();if(s.length>max||required&&!s)fail(name+' is missing or too long.');return s;}
function safeMediaName(s){return /^media\/[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}\.(?:webp|jpe?g|png)$/i.test(s);}
function mimeFor(path,bytes){
 const ext=path.split('.').pop().toLowerCase(), b=bytes;
 if(ext==='png'&&b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return 'image/png';
 if((ext==='jpg'||ext==='jpeg')&&b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
 if(ext==='webp'&&b.length>=12&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP')return 'image/webp';
 fail('Unsupported or invalid image: '+path);
}
function crc32(bytes){let crc=0xffffffff;for(let i=0;i<bytes.length;i++){crc^=bytes[i];for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
async function unzip(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<22||bytes.length>LIMIT)fail('Choose an ETS ZIP package smaller than 25 MB.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), u16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i,true);
 let e=-1;for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--)if(u32(p)===0x06054b50&&p+22+u16(p+20)===bytes.length){e=p;break;}
 if(e<0||u16(e+4)||u16(e+6)||u16(e+8)!==u16(e+10))fail('Invalid ZIP package.');
 const count=u16(e+10),cdSize=u32(e+12),cdOffset=u32(e+16);
 if(!count||count>100||cdOffset+cdSize!==e)fail('Invalid or oversized package directory.');
 const out=new Map(),decoder=new TextDecoder('utf-8',{fatal:true});let p=cdOffset,total=0;
 for(let i=0;i<count;i++){
  if(p+46>e||u32(p)!==0x02014b50)fail('Invalid ZIP entry.');
  const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),compressed=u32(p+20),size=u32(p+24),nameLen=u16(p+28),extra=u16(p+30),comment=u16(p+32),disk=u16(p+34),local=u32(p+42);
  if(p+46+nameLen+extra+comment>e||disk||flags&1||![0,8].includes(method))fail('Unsupported ZIP entry.');
  const name=decoder.decode(bytes.slice(p+46,p+46+nameLen));p+=46+nameLen+extra+comment;
  if(name.endsWith('/')&&size===0&&/^media\/$/.test(name))continue;
  if(name!=='manifest.json'&&!safeMediaName(name))fail('Unexpected package file: '+name);
  if(out.has(name))fail('Duplicate package file: '+name);
  if(size>(name==='manifest.json'?512*1024:IMAGE_LIMIT)||total+size>LIMIT)fail('Package contents are too large.');
  if(local+30>cdOffset||u32(local)!==0x04034b50)fail('Invalid local ZIP header.');
  const start=local+30+u16(local+26)+u16(local+28);
  if(start+compressed>cdOffset||start<local+30)fail('Invalid ZIP content.');
  if(decoder.decode(bytes.slice(local+30,local+30+u16(local+26)))!==name)fail('ZIP filename mismatch.');
  let data=bytes.slice(start,start+compressed);
  if(method===8){
   if(typeof DecompressionStream!=='function')fail('This browser cannot open compressed ZIP packages. Use Chrome or Edge.');
   let reader;try{reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();}catch{fail('This browser cannot open compressed ZIP packages. Use Chrome or Edge.');}
   const chunks=[];let n=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>size){await reader.cancel();fail('Invalid compressed ZIP size.');}chunks.push(value);}}finally{reader.releaseLock();}
   data=new Uint8Array(n);let off=0;for(const c of chunks){data.set(c,off);off+=c.length;}
  }
  if(data.length!==size||crc32(data)!==crc)fail('Damaged package file: '+name);
  total+=size;out.set(name,data);
 }
 if(p!==e)fail('Invalid ZIP directory.');
 return out;
}
// Optional source metadata; older v1 manifests without it remain valid.
const SOURCES=['textbook','extra','unassigned'];
function sourceMetadata(raw={}){
 const book=str(raw.textbook,'Textbook',160);
 const source=str(raw.source_type,'Source type',30)||(book?'textbook':'unassigned');
 if(!SOURCES.includes(source))fail('Choose textbook, extra or unassigned as the source type.');
 if(source==='textbook'&&!book)fail('Enter a textbook name.');
 const course=str(raw.course,'Course',80).toUpperCase();
 if(course&&!['GK','EK','ALL'].includes(course))fail('Choose GK, EK or ALL as the course.');
 return {source_type:source,textbook:source==='textbook'?book:'',edition:source==='textbook'?str(raw.edition,'Edition',160):'',
  unit:str(raw.unit,'Unit',160),section:str(raw.section,'Section',160),
  textbook_pages:source==='textbook'?str(raw.textbook_pages,'Textbook pages',100):'',
  vocabulary_pages:source==='textbook'?str(raw.vocabulary_pages,'Vocabulary pages',100):'',
  course,source_note:source==='extra'?str(raw.source_note,'Additional source',300):''};
}
function validate(raw,files){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||raw.format!=='english-teaching-studio'||raw.version!==1||raw.type!=='vocabulary')fail('This is not a supported ETS vocabulary package (version 1).');
 const title=str(raw.title,'Title',160,true),description=str(raw.description,'Description',3000),metadata=sourceMetadata(raw);
 const grade=Number(raw.grade);if(!Number.isInteger(grade)||grade<5||grade>9)fail('Choose a class between 5 and 9.');
 if(!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>80)fail('A package must contain 1–80 words.');
 const references=new Map();
 const items=raw.items.map((item,i)=>{
  if(!item||typeof item!=='object'||Array.isArray(item))fail('Invalid word '+(i+1));
  const en=str(item.en,'English word '+(i+1),120,true),de=str(item.de,'German translation '+(i+1),160,true),example=str(item.example,'Example '+(i+1),500),cloze=str(item.cloze,'Sentence '+(i+1),500);
  if(cloze&&!cloze.includes('___'))fail('A sentence gap must contain ___: word '+(i+1));
  let image=str(item.image,'Image path',140);if(image){
   if(!safeMediaName(image)||!files.has(image))fail('Missing or invalid image: '+image);
   if(!references.has(image)){const bytes=files.get(image);references.set(image,{bytes,mime:mimeFor(image,bytes)});}
  }
  let options=[];if(item.options!==undefined){if(!Array.isArray(item.options)||item.options.length>6)fail('Invalid options for word '+(i+1));options=[...new Set(item.options.map((o,j)=>str(o,'Choice '+(j+1),120,true)))].filter(o=>o!==en).slice(0,2);}
  return {en,de,example,cloze,options,image};
 });
 const activities=Array.isArray(raw.activities)?[...new Set(raw.activities.filter(m=>MODES.includes(m)))]:MODES.slice();
 const filtered=activities.filter(m=>m!=='complete'||items.some(i=>i.cloze)).filter(m=>m!=='picture_quiz'||items.some(i=>i.image));
 if(!filtered.length)fail('No supported activities in this package.');
 return {manifest:{format:raw.format,version:1,type:'vocabulary',title,description,...metadata,grade,activities:filtered,items},media:references};
}
async function readPackage(input){const bytes=input instanceof Uint8Array?input:new Uint8Array(await input.arrayBuffer());const files=await unzip(bytes);if(!files.has('manifest.json'))fail('The archive has no manifest.json.');let raw;try{raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(files.get('manifest.json')));}catch{fail('The package manifest is not valid JSON.');}return validate(raw,files);}
const api={readPackage,validate,sourceMetadata,MODES};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ETSPackage=api;
})(typeof globalThis!=='undefined'?globalThis:this);
