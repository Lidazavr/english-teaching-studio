'use strict';
(() => {
const schemas=window.ETS_SEQUENCE_SCHEMAS, schema=window.ETS_SEQUENCE_SCHEMA, registry=window.ETS_MATERIAL_REGISTRY;
const clone=x=>JSON.parse(JSON.stringify(x));
const nice=s=>String(s||'').replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());
const blankRefs=()=>({textbook:[],workbook:[],grammar:[],vocabulary:[]});
const competence=schema.$defs.competence.enum, activityTypes=schema.$defs.activity.properties.type.enum, sources=schema.$defs.source.enum;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function validateShape(input,sub, root=schemas?.[input?.schemaVersion]||schema){
 sub=sub||root;
 const errors=[];
 function check(v,s,p,out){
  if(out.length>=40)return;
  if(s.$ref){const def=root.$defs[s.$ref.split('/').pop()];if(!def){out.push(p+': unknown schema definition');return;}check(v,def,p,out);return;}
  if(own(s,'const')&&v!==s.const){out.push(p+': expected '+JSON.stringify(s.const));return;}
  if(s.enum&&!s.enum.includes(v)){out.push(p+': invalid value');return;}
  if(s.oneOf||s.anyOf){const alt=s.oneOf||s.anyOf,passes=alt.map(a=>{const e=[];check(v,a,p,e);return e;});const count=passes.filter(e=>!e.length).length;if(s.oneOf?count!==1:!count){const best=passes.sort((a,b)=>a.length-b.length)[0];out.push(...(best?.length?best:[p+': invalid alternative']));return;}}
  const type=v===null?'null':Array.isArray(v)?'array':typeof v==='number'&&Number.isInteger(v)?'integer':typeof v;
  if(s.type&&type!==s.type&&!(s.type==='number'&&type==='integer')){out.push(p+': expected '+s.type);return;}
  if(typeof v==='string'){
   if(s.minLength!==undefined&&v.length<s.minLength)out.push(p+': cannot be empty');
   if(s.pattern&&!new RegExp(s.pattern).test(v))out.push(p+': invalid identifier');
   if(v.length>40000)out.push(p+': text is too long');
  }
  if(typeof v==='number'){if(s.minimum!==undefined&&v<s.minimum||s.maximum!==undefined&&v>s.maximum)out.push(p+': number out of range');}
  if(Array.isArray(v)){
   if(s.minItems!==undefined&&v.length<s.minItems)out.push(p+': too few items');
   if(v.length>1000)out.push(p+': too many items');
   if(s.uniqueItems&&new Set(v.map(x=>JSON.stringify(x))).size!==v.length)out.push(p+': duplicate values');
   if(s.items)for(let i=0;i<Math.min(v.length,1001);i++)check(v[i],s.items,p+'['+i+']',out);
  }else if(v!==null&&typeof v==='object'){
   const props=s.properties||{};
   for(const k of s.required||[])if(!own(v,k))out.push(p+'.'+k+': required');
   for(const k of Object.keys(v)){
    if(own(props,k))check(v[k],props[k],p+'.'+k,out);
    else if(s.additionalProperties===false)out.push(p+'.'+k+': unknown field');
   }
  }
  for(const a of s.allOf||[])check(v,a,p,out);
  if(s.if){const e=[];check(v,s.if,p,e);if(!e.length&&s.then)check(v,s.then,p,out);}
 }
 check(input,sub,'$',errors);return errors.slice(0,40);
}
function visitRefs(unit,fn){
 for(const section of unit.sections)for(const lesson of section.lessons)fn(lesson.availableMaterials,{grade:unit.grade,unit:unit.number,section:section.id},lesson.id,lesson.title,lesson);
 for(const task of unit.materialsToCreate)fn(task.materialRefs,{grade:unit.grade,unit:unit.number},task.id,task.title,task);
 for(const optional of unit.optionalActivities)fn(optional.availableMaterials,{grade:unit.grade,unit:unit.number},optional.id,optional.title,optional);
}
const lessons=u=>u.sections.flatMap(s=>s.lessons);
const totals=u=>({lessons:lessons(u).length,sections:u.sections.length,competence:lessons(u).reduce((a,l)=>(a[l.primaryCompetence]=(a[l.primaryCompetence]||0)+1,a),{}),tasks:u.materialsToCreate.filter(t=>!t.optional&&t.status!=='ready').length});
function assess(input,normalize=false){
 let errors=validateShape(input),warnings=[];
 if(![1,2,3].includes(input?.schemaVersion))errors.unshift("Unsupported schema version. Use JSON Schema v1, v2 or v3.");
 if(errors.length)return{errors,warnings,document:null};
 const doc=clone(input),u=doc.unit;
 const key=u.textbookId+'-U'+String(u.number).padStart(2,'0');
 if(u.id!==key||u.textbookId!=='OL'+(u.grade-4)||u.textbook!=='Orange Line '+(u.grade-4))errors.push('Unit ID, grade and textbook must match (e.g. OL1-U02 / Grade 5 / Orange Line 1).');
 const sectionIds=new Set(),lesIds=new Set(),allIds=new Set();
 const unique=(set,id,label)=>{if(set.has(id))errors.push('Duplicate '+label+' ID: '+id);set.add(id);};
 const prefix=(id,kind)=>{if(!id.startsWith(u.id+'-'+kind))errors.push(id+' does not belong to '+u.id);};
 const checkRecommendation=(r,label)=>{if(r&&r.minLessons>r.maxLessons)errors.push(label+': recommended minimum exceeds maximum.');};
 checkRecommendation(u.recommendedLessons,u.title);
 for(const s of u.sections){
  unique(sectionIds,s.id,'section');checkRecommendation(s.recommendedLessons,s.title);
  if(s.recommendedLessons&&(s.lessons.length<s.recommendedLessons.minLessons||s.lessons.length>s.recommendedLessons.maxLessons))warnings.push(s.title+': planned hours differ from the recommended range.');
  for(const l of s.lessons){unique(lesIds,l.id,'lesson');unique(allIds,l.id,'item');prefix(l.id,'L');const minutes=l.suggestedLessonPlan.reduce((n,a)=>n+(a.minutes||0),0);if(minutes>u.lessonDurationMinutes)warnings.push(l.title+': activity estimates add up to '+minutes+' minutes.');}
 }
 if(lesIds.size!==u.plannedLessons||lessons(u).length!==u.plannedLessons)errors.push('Planned lessons must equal actual scheduled lessons ('+lessons(u).length+').');
 if(u.recommendedLessons&&(u.plannedLessons<u.recommendedLessons.minLessons||u.plannedLessons>u.recommendedLessons.maxLessons))warnings.push('Planned lesson count differs from the Lehrerband range.');
 if(doc.schemaVersion>=2){
  const checklistIds=new Set();
  for(const s of u.sections){
   const o=s.sectionOverview;
   for(const step of o.teachingGuide||[])for(const id of step.lessonIds||[])if(!lesIds.has(id))errors.push(s.title+' — '+step.title+': unknown Teaching Guide lesson ID '+id);
   for(const c of o.checklist){
    unique(checklistIds,c.id,'checklist item');prefix(c.id,s.id+'-C');
    for(const id of c.lessonIds)if(!lesIds.has(id))errors.push(c.id+': unknown lesson ID '+id);
   }
   for(const kind of ['textbook','workbook']){
    const count=o.exerciseCounts[kind];
    if(count.planned!==count.core+count.flexible||count.total!==count.planned+count.reserve)errors.push(s.title+': inconsistent '+kind+' exercise totals.');
   }
  }
 }
 for(const t of u.materialsToCreate){unique(allIds,t.id,'task');prefix(t.id,'T');for(const id of t.lessonIds)if(!lesIds.has(id))errors.push(t.title+': unknown lesson ID '+id);}
 for(const a of u.optionalActivities){unique(allIds,a.id,'optional activity');prefix(a.id,'O');}
 const stats={linked:0,unresolved:0};
 visitRefs(u,(refs,ctx,id,title,owner)=>{
  const seen=new Set(),out=[];
  for(const r of refs){
   const match=registry.resolve(r,ctx);
   if(match.status==='linked'){const resolved=match.resource.id;if(seen.has(resolved)){warnings.push(title+': duplicate material link removed: '+resolved);if(!normalize)out.push(r);continue;}seen.add(resolved);stats.linked++;out.push(normalize?{...r,materialId:resolved}:r);}
   else{stats.unresolved++;warnings.push(title+': '+r.title+' — '+match.reason);out.push(r);}
  }
  if(normalize)refs.splice(0,refs.length,...out);
  if(owner.status==='ready'&&!refs.some(r=>registry.resolve(r,ctx).status==='linked')){
   if(normalize){owner.status='to-create';warnings.push(title+': marked To create because no valid material is linked.');}
   else errors.push(title+': a ready task needs a valid catalogue material.');
  }
 });
 return{errors,warnings,document:errors.length?null:doc,stats};
}
function preserve(incoming,old,manual={}){
 const next=clone(incoming),oldBy=new Map(),oldReady=new Map(),kept={};
 visitRefs(old.unit,(refs,ctx,id,title,owner)=>{oldBy.set(id,{refs,owner});if(owner.status==='ready')oldReady.set(id,owner);});
 visitRefs(next.unit,(refs,ctx,id,title,owner)=>{
  if(manual[id]&&oldBy.has(id)){refs.splice(0,refs.length,...clone(oldBy.get(id).refs));kept[id]=true;}
  if(owner.status!==undefined&&oldReady.has(id)){
   const t=oldReady.get(id);const combined=[...refs,...clone(t.materialRefs)];const ids=new Set();refs.splice(0,refs.length,...combined.filter(r=>{const key=registry.resolve(r,ctx).resource?.id||r.materialId||r.title;if(ids.has(key))return false;ids.add(key);return true;}));
   if(refs.some(r=>registry.resolve(r,ctx).status==='linked'))owner.status='ready';
  }
 });return{document:next,manual:kept};
}
function nextTaskId(u){const existing=new Set(u.materialsToCreate.map(t=>t.id));for(let i=1;i<10000;i++){const id=u.id+'-T'+String(i).padStart(3,'0');if(!existing.has(id))return id;}throw Error('Too many tasks.');}
function stableStringify(value){return JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);}
window.ETS_UNIT_CORE={clone,nice,blankRefs,competence,activityTypes,sources,validateShape,assess,visitRefs,lessons,totals,preserve,nextTaskId,stableStringify};
})();
