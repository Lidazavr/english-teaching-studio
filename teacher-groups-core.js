'use strict';
(() => {
 const label=g=>g.name+' · '+g.school_year;
 const activeForGrade=(groups,grade)=>groups.filter(g=>g.grade===Number(grade)&&!g.archived_at).sort((a,b)=>b.school_year.localeCompare(a.school_year)||a.name.localeCompare(b.name,undefined,{numeric:true}));
 function normalizeYear(value){
  const m=String(value||'').trim().match(/^(\d{4})\s*[-/]\s*(\d{2}|\d{4})$/);
  if(!m)return '';const start=Number(m[1]),end=m[2].length===2?Math.floor(start/100)*100+Number(m[2]):Number(m[2]);
  const next=m[2].length===2&&end<start?end+100:end;
  return next===start+1?String(start).padStart(4,'0')+'/'+String(next).padStart(4,'0'):'';
 }
 function defaultYear(date=new Date()){
  const start=date.getFullYear()-(date.getMonth()<7?1:0);return start+'/'+(start+1);
 }
 function validateGroup({name,grade,school_year}){
  name=String(name||'').trim();grade=Number(grade);school_year=normalizeYear(school_year);
  if(!name||name.length>40)throw Error('Enter a group name (1–40 characters).');
  if(!Number.isInteger(grade)||grade<5||grade>8)throw Error('Choose a grade from 5 to 8.');
  if(!school_year)throw Error('Enter a consecutive school year, e.g. 2026/2027.');
  return{name,grade,school_year};
 }
 const preferenceKey=(owner,grade)=>'ets-teaching-group-v1:'+owner+':'+grade;
 function readPreference(owner,grade){try{return localStorage.getItem(preferenceKey(owner,grade))||'';}catch{return '';}}
 function writePreference(owner,grade,id){try{if(id)localStorage.setItem(preferenceKey(owner,grade),id);else localStorage.removeItem(preferenceKey(owner,grade));}catch{/* session remains usable */}}
 const progressKey=(gid,uid)=>gid+'/'+uid;
 const sectionKey=(gid,uid,sid)=>progressKey(gid,uid)+'/'+sid;
 const countSection=(section,done)=>{
  const items=section.sectionOverview?.checklist||[];
  const completed=items.filter(c=>done?.has(c.id)).length;return{completed,total:items.length,remaining:items.length-completed};
 };
 const countUnit=(unit,gid,marks)=>unit.sections.reduce((acc,s)=>{const a=countSection(s,marks.get(sectionKey(gid,unit.id,s.id)));return{completed:acc.completed+a.completed,total:acc.total+a.total,remaining:acc.remaining+a.remaining};},{completed:0,total:0,remaining:0});
 window.ETS_GROUP_CORE={label,activeForGrade,normalizeYear,defaultYear,validateGroup,readPreference,writePreference,progressKey,sectionKey,countSection,countUnit};
})();
