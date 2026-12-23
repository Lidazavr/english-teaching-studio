'use strict';
(() => {
 const data=window.ETS_MATERIAL_CATALOG||{books:[]}, modules=window.ETS_TEACHING_MODULES||[];
 const cards=[],files=[],web=[],byId=new Map(),alias=new Map(),byURL=new Map();
 const safeURL=u=>/^[\w-]+\.html$/.test(u)||/^https:\/\/[\w.-]+(?:\/[^\s]*)?$/.test(u);
 const add=r=>{if(byId.has(r.id))throw Error('Duplicate material ID: '+r.id);byId.set(r.id,r);return r;};
 for(const m of modules){if(!safeURL(m.file))continue;const r=add({id:'WEB:'+m.id,kind:'web',title:m.title,grade:m.grade,unit:m.unit,url:m.file,aliases:[]});web.push(r);byURL.set(m.file,r);}
 for(const b of data.books)for(const c of b.cards){
  const r={id:c.id,kind:'card',title:c.title,grade:b.grade,unit:c.unit,section:c.section,tags:c.tags||[],description:c.description||'',files:[],web:[]};
  add(r);cards.push(r);
  for(const f of c.files){if(!f.id)continue;const fr=add({id:f.id,kind:'file',title:f.path.split('/').pop(),grade:b.grade,unit:c.unit,section:c.section,cardId:c.id,cardTitle:c.title,path:f.path,originalName:f.originalName||'',role:f.role,category:f.category});r.files.push(fr);files.push(fr);}
  for(const url of c.links||[]){const wr=byURL.get(url);if(wr){r.web.push(wr);if(!wr.contexts)wr.contexts=[];wr.contexts.push({grade:b.grade,unit:c.unit,section:c.section});}}
  if(!r.files.length&&r.web.length===1){alias.set(r.id,r.web[0].id);r.web[0].aliases.push(r.id);if(!r.web[0].contexts)r.web[0].contexts=[];}
 }
 const get=id=>typeof id==='string'?byId.get(alias.get(id)||id)||null:null;
 const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[–—−]/g,'-').replace(/\s+/g,' ').trim();
 const cleanFile=s=>norm(s).replace(/^\d+\.\s*/,'').replace(/\.[a-z0-9]{2,5}$/,'');
 const sameSection=(a,b)=>{if(!a||!b)return false;return norm(a).replace(/^\d+\.\s*/,'')===norm(b).replace(/^\d+\.\s*/,'')||(/^\d+/.test(a)&&/^s\d+$/i.test(b)&&Number(a.match(/^\d+/)[0])===Number(b.slice(1)));};
 const inUnit=(r,g,u)=>r.kind==='web'?(r.contexts||[]).some(c=>c.grade===g&&c.unit===u):r.grade===g&&r.unit===u;
 function resolve(ref,context={}){
  if(ref.materialId){const resource=get(ref.materialId);return resource?{status:'linked',resource}:{status:'unknown',reason:'Unknown material ID'};}
  const title=norm(ref.title),file=cleanFile(ref.filenameHint),candidates=[];
  for(const r of [...cards,...files,...web]){
   if(!inUnit(r,context.grade,context.unit))continue;
   if(ref.filenameHint){if(r.kind!=='file'||![r.title,r.originalName].some(n=>cleanFile(n)===file))continue;}
   else if(r.kind==='file'){if(!title||![r.title,r.originalName].some(n=>norm(n)===title||cleanFile(n)===cleanFile(title)))continue;}
   else if(norm(r.title)!==title)continue;
   const canonical=get(r.id);if(canonical&&!candidates.some(c=>c.id===canonical.id))candidates.push(canonical);
  }
  // Prefer one exact set title to its individual files, not multiple duplicate links.
  let list=candidates;
  const exactCards=list.filter(r=>r.kind==='card'&&norm(r.title)===title);
  if(!ref.filenameHint&&exactCards.length===1&&list.every(r=>r.id===exactCards[0].id||r.cardId===exactCards[0].id))list=exactCards;
  const hint=ref.sectionHint||context.section;
  if(hint&&list.length>1){const scoped=list.filter(r=>sameSection(r.section,hint)||(r.contexts||[]).some(c=>c.grade===context.grade&&c.unit===context.unit&&sameSection(c.section,hint)));if(scoped.length)list=scoped;}
  return list.length===1?{status:'linked',resource:list[0]}:list.length?{status:'review',reason:'Multiple matching materials',candidates:list}:{status:'missing',reason:'No matching catalogue material'};
 }
 const href=r=>r.kind==='web'?r.url:'material-catalog.html?grade='+encodeURIComponent(r.grade)+'&material='+encodeURIComponent(r.id);
 const search=(q,context={},all=false)=>{const words=norm(q).split(' ').filter(Boolean),out=[];for(const r of [...cards,...web,...files]){if(alias.has(r.id))continue;if(!all&&!inUnit(r,context.grade,context.unit))continue;const hay=norm([r.title,r.id,r.cardTitle,r.originalName,r.section,r.description,...(r.tags||[])].join(' '));if(words.every(w=>hay.includes(w)))out.push(r);}return out;};
 window.ETS_MATERIAL_REGISTRY={cards,files,web,get,resolve,href,search,inUnit};
})();
