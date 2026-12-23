'use strict';
(() => {
 const $=id=>document.getElementById(id), cloud=window.ETS_TEACHER_CLOUD, core=window.ETS_GROUP_CORE;
 const e=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
 const button=(label,fn,cls='btn')=>{const b=e('button',cls,label);b.type='button';b.disabled=busy;b.onclick=()=>{if(!busy)return fn();};return b;};
 const initialGrade=Number(new URLSearchParams(location.search).get('grade'))||5;
 let owner='',status=()=>{},groups=[],view='active',editing=null,active=false,busy=false,ready=false,epoch=0;
 const errText=err=>err?.code==='23505'?'A group with this name, grade and school year already exists.':err?.message||String(err);
 function lock(value){busy=value;$('newGroup').disabled=busy||!ready;$('reloadGroups').disabled=busy;$('saveGroup').disabled=busy;$('cancelGroup').disabled=busy;$('groupName').disabled=busy;$('groupGrade').disabled=busy||!!editing;$('groupYear').disabled=busy;$('logout').disabled=busy;$('activeGroups').disabled=busy;$('archivedGroups').disabled=busy;}
 function formError(msg=''){$('groupFormError').hidden=!msg;$('groupFormError').textContent=msg;}
 function showForm(group=null){
  if(busy||!ready)return;editing=group;
  $('groupEditorTitle').textContent=group?'Edit teaching group':'New teaching group';
  $('groupName').value=group?.name||'';$('groupGrade').value=String(group?.grade||([5,6,7,8].includes(initialGrade)?initialGrade:5));$('groupYear').value=group?.school_year||core.defaultYear();
  formError();$('groupEditor').hidden=false;lock(false);$('groupName').focus();
 }
 function hideForm(){editing=null;$('groupEditor').hidden=true;$('groupName').value='';formError();}
 function render(){
  if(!active)return;lock(busy);$('activeGroups').setAttribute('aria-pressed',String(view==='active'));$('archivedGroups').setAttribute('aria-pressed',String(view==='archived'));
  const box=$('groupsList');box.replaceChildren();
  if(!ready){box.append(e('p','hint',busy?'Loading teaching groups…':'Teaching group storage is not available. Run UPDATE_TEACHING_GROUPS.sql and refresh.'));return;}
  const list=groups.filter(g=>view==='archived'?!!g.archived_at:!g.archived_at).sort((a,b)=>a.grade-b.grade||b.school_year.localeCompare(a.school_year)||a.name.localeCompare(b.name,undefined,{numeric:true}));
  if(!list.length){const empty=e('div','groups-empty');empty.append(e('h3','',view==='archived'?'No archived groups':'No teaching groups yet'),e('p','hint',view==='archived'?'Archived groups will appear here.':'Create your first group, for example 5/1.'));if(view==='active')empty.append(button('Create group',()=>showForm(),'btn primary'));box.append(empty);return;}
  let currentGrade=null;
  for(const g of list){
   if(g.grade!==currentGrade){currentGrade=g.grade;box.append(e('h3','group-grade-heading','Klasse '+g.grade));}
   const row=e('article','group-row'),info=e('div','group-row-info'),name=e('h4','',g.name);
   info.append(name,e('p','hint',g.school_year+(g.archived_at?' · Archived':'')));
   const actions=e('div','actions');
   if(!g.archived_at){const planning=e('a','btn','Open planning');planning.href='unit-planning.html?grade='+g.grade;planning.onclick=()=>core.writePreference(owner,g.grade,g.id);if(busy){planning.removeAttribute('href');planning.setAttribute('aria-disabled','true');}actions.append(planning,button('Edit',()=>showForm(g)),button('Archive',()=>archive(g,true),'btn quiet danger'));}
   else actions.append(button('Restore',()=>archive(g,false),'btn'),button('Edit',()=>showForm(g),'btn'));
   row.append(info,actions);box.append(row);
  }
 }
 async function refresh(){
  if(!active||busy)return;const token=++epoch;lock(true);render();status('Loading teaching groups…');
  try{const data=await cloud.listGroups();if(!active||token!==epoch)return;groups=data;ready=true;status();}
  catch(err){if(!active||token!==epoch)return;ready=false;status('Could not load teaching groups. '+errText(err),'error');}
  finally{if(active&&token===epoch){lock(false);render();}}
 }
 async function save(event){
  event.preventDefault();if(!active||busy||!ready)return;let group;
  try{group=core.validateGroup({name:$('groupName').value,grade:editing?.grade||$('groupGrade').value,school_year:$('groupYear').value});}catch(err){formError(errText(err));return;}
  const target=editing,token=++epoch;formError();lock(true);render();
  try{
   const saved=target?await cloud.updateGroup(target.id,{name:group.name,school_year:group.school_year}):await cloud.createGroup(group);
   if(!active||token!==epoch)return;
   groups=groups.filter(g=>g.id!==saved.id).concat(saved);view=saved.archived_at?'archived':'active';hideForm();status(target?'Group updated.':'Teaching group created.');
  }catch(err){if(active&&token===epoch)formError(errText(err));}
  finally{if(active&&token===epoch){lock(false);render();}}
 }
 async function archive(group,archiving){
  if(busy||!ready)return;
  if(archiving&&!confirm('Archive '+core.label(group)+'? Its checklist history will be kept and can be restored.'))return;
  const token=++epoch;lock(true);render();
  try{
   const saved=await cloud.updateGroup(group.id,{archived_at:archiving?new Date().toISOString():null});
   if(!active||token!==epoch)return;groups=groups.filter(g=>g.id!==saved.id).concat(saved);
   if(editing?.id===group.id)hideForm();
   status(archiving?'Group archived. Checklist history retained.':'Group restored. Checklist history retained.');
  }catch(err){if(active&&token===epoch)status(errText(err),'error');}
  finally{if(active&&token===epoch){lock(false);render();}}
 }
 $('newGroup').onclick=()=>showForm();$('cancelGroup').onclick=()=>{if(!busy)hideForm();};$('groupForm').onsubmit=save;
 $('activeGroups').onclick=()=>{view='active';render();};$('archivedGroups').onclick=()=>{view='archived';render();};$('reloadGroups').onclick=refresh;
 window.addEventListener('beforeunload',event=>{if(busy){event.preventDefault();event.returnValue='';}});
 window.ETS_GROUP_MANAGER={start(s,id){status=s;owner=id;active=true;busy=false;ready=false;groups=[];view='active';hideForm();refresh();},clear(){epoch++;active=false;busy=false;ready=false;owner='';groups=[];hideForm();$('groupsList').replaceChildren();},hasDirty:()=>!$('groupEditor').hidden,hasPendingChecks:()=>busy};
})();
