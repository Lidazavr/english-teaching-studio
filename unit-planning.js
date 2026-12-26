'use strict';
(() => {
const $=id=>document.getElementById(id), core=window.ETS_UNIT_CORE, registry=window.ETS_MATERIAL_REGISTRY, cloud=window.ETS_TEACHER_CLOUD, catalog=window.ETS_MATERIAL_CATALOG, groupCore=window.ETS_GROUP_CORE;
const e=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
const btn=(text,fn,cls='btn')=>{const b=e('button',cls,text);b.type='button';b.disabled=busy;b.onclick=event=>{if(!busy)fn(event);};return b;};
const link=(text,url,cls='btn tiny')=>{const a=e('a',cls,text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const heading=(text)=>e('h3','',text), nice=core.nice, textlist=(arr)=>{const ul=e('ul','clean');for(const t of arr||[])ul.append(e('li','',t));return ul;};
const empt=(text)=>e('p','hint',text);
const tag=(text,color='')=>e('span','tag '+color,text);
const didacticLabels=Object.freeze({
 'vocabulary-introduction':'Vocabulary Introduction','vocabulary-practice':'Vocabulary Practice',
 'grammar-introduction':'Grammar Introduction','grammar-practice':'Grammar Practice',
 'pre-reading':'Pre-reading','while-reading':'While-reading','post-reading':'Post-reading',
 'pre-listening':'Pre-listening','while-listening':'While-listening','post-listening':'Post-listening',
 'pre-reading-listening':'Pre-reading / listening','while-reading-listening':'While-reading / listening','post-reading-listening':'Post-reading / listening',
 'pre-watching':'Pre-watching','while-watching':'While-watching','post-watching':'Post-watching','mediation':'Mediation'
});
function didacticView(item){
 if(!item.didacticMarkers?.length)return null;
 const box=e('div','didactic-markers');
 for(const m of item.didacticMarkers){
  const missing=m.status==='missing', label=didacticLabels[m.stage]||nice(m.stage);
  const marker=e('span','didactic-marker '+(missing?'missing':'provided'),label+(missing?' · Missing':''));
  marker.title=(missing?'Not sufficiently covered in the course; review or supplement.':'Provided in the course materials; review suitability.')+(m.note?' '+m.note:'');
  marker.setAttribute('aria-label',label+' — '+(missing?'Missing or insufficient in course materials':'Provided in course materials'));
  box.append(marker);
  if(m.note)box.append(e('span','didactic-note'+(missing?' gap-note':''),m.note));
 }
 return box;
}

const params=new URLSearchParams(location.search);
let grade=/^[5-8]$/.test(params.get('grade')||'')?Number(params.get('grade')):5, mode=params.get('view')==='tasks'?'tasks':'units', selected=null, rows=new Map(), draft=null, manual={},dirty=false,loaded=false,busy=false,active=false,epoch=0,status=()=>{},opens=new Set(),closed=new Set();
// The shared sequence never contains classroom data. Progress is scoped by group/unit/section.
let checkedBySection=new Map(), checkReady=false, checkLoadError='', checkErrors=new Map(), checkGeneration=0, checkPaint=null, progressPaint=null, navPaint=null;
let ownerId='', groups=[], groupsReady=false, groupLoading=false, groupError='', legacyCounts=new Map(), legacyTransfers=new Map(), transferPending=false;
let progressScope='', progressLoading=false, progressToken=0, groupToken=0;
const selectedGroups=new Map(), pendingChecks=new Set(), pendingResets=new Set(), remainingOnly=new Map(), sectionSelections=new Map(), sectionViews=new Map(), responseFilters=new Map();
const sectionKey=groupCore.sectionKey, progressKey=groupCore.progressKey;
const checkSet=k=>{if(!checkedBySection.has(k))checkedBySection.set(k,new Set());return checkedBySection.get(k);};
const checking=()=>pendingChecks.size>0||pendingResets.size>0||transferPending;
const selectedGroup=u=>{
 if(!groupsReady||!u)return null;
 if(!selectedGroups.has(u.grade))selectedGroups.set(u.grade,groupCore.readPreference(ownerId,u.grade));
 return groupCore.activeForGrade(groups,u.grade).find(g=>g.id===selectedGroups.get(u.grade))||null;
};
const progressReadyFor=(u,g)=>!!g&&groupsReady&&!groupLoading&&checkReady&&progressScope===progressKey(g.id,u.id);
function invalidateProgress(){progressToken++;progressScope='';progressLoading=false;checkReady=false;checkLoadError='';}
function paintProgress(){progressPaint?.();navPaint?.();checkPaint?.();}
const errorText=x=>x?.message||String(x);
const unit=()=>draft?.unit;
const ctx=section=>({grade:unit().grade,unit:unit().number,section});
const key=(g,n)=>'OL'+(g-4)+'-U'+String(n).padStart(2,'0');
const rowFor=id=>rows.get(id);
function mark(){dirty=true;render();}
function rememberOpens(){for(const d of $('content').querySelectorAll('details[data-key]')){if(d.open){opens.add(d.dataset.key);closed.delete(d.dataset.key);}else{opens.delete(d.dataset.key);closed.add(d.dataset.key);}}}
function detail(title,body,cls,k,defaultOpen=false){const d=e('details',cls),s=e('summary','',title);if(k){d.dataset.key=k;d.open=opens.has(k)||(defaultOpen&&!closed.has(k));}d.append(s,body);return d;}
function controlState(){const canEdit=loaded&&!busy&&!checking()&&!groupLoading&&active;$('importButton').disabled=!canEdit;$('refresh').disabled=busy||checking()||groupLoading;$('logout').disabled=checking();$('showUnits').disabled=checking();$('showTasks').disabled=checking();for(const id of ['grades','units'])for(const b of $(id).querySelectorAll('button'))b.disabled=busy||checking();$('exportButton').hidden=!draft||mode==='tasks';$('exportButton').disabled=busy;$('saveButton').hidden=!dirty;$('saveButton').disabled=!canEdit;$('dirtyLabel').hidden=!dirty;}
function discardOK(){return !dirty||confirm('Discard unsaved changes? Export your current draft first if you need a backup.');}
function loadDraft(id){selected=id;const row=rowFor(id);draft=row?core.clone(row.content):null;manual=row?core.clone(row.manual_links||{}):{};dirty=false;}
function selectUnit(id,g=grade){if(busy||checking())return;if(mode==='units'&&selected===id)return;if(!discardOK())return;grade=g;mode='units';loadDraft(id);status();render();}
function setGrade(g){if(busy||checking()||g===grade)return;if(!discardOK())return;grade=g;const list=unitList(g);loadDraft(list.find(x=>rows.has(x.id))?.id||list[0]?.id||null);render();}
function setMode(m){if(busy||checking()||m===mode)return;if(!discardOK())return;if(dirty)loadDraft(selected);mode=m;render();}
function unitList(g){
 const b=catalog.books.find(b=>b.grade===g),map=new Map((b?.units||[]).map(u=>[key(g,u.number),{id:key(g,u.number),number:u.number,title:u.title}]));
 for(const [id,r] of rows){const u=r.content.unit;if(u.grade===g)map.set(id,{id,number:u.number,title:u.title});}
 return [...map.values()].sort((a,b)=>a.number-b.number);
}
function formatRef(r){return [r.label,r.pages?'pp. '+r.pages:'',r.exercises?.length?'ex. '+r.exercises.join(', '):'',r.note].filter(Boolean).join(' · ');}
function refsText(refs){return (refs||[]).map(formatRef).filter(Boolean).join('; ')||'—';}
function refView(refs){const box=e('div','detail-content');for(const [k,l] of [['textbook','Student’s Book'],['workbook','Workbook'],['grammar','Grammar'],['vocabulary','Vocabulary']]){if(!refs?.[k]?.length)continue;const line=e('p','ref-line');line.append(e('strong','',l+': '),document.createTextNode(refsText(refs[k])));box.append(line);}if(!box.children.length)box.append(empt('No additional references.'));return box;}
function timeLabel(r){return r?String(r.minLessons)+(r.minLessons===r.maxLessons?'':'–'+r.maxLessons):'—';}
function metric(label,value){const d=e('div','metric');d.append(e('span','label',label),e('strong','',value));return d;}
function distribution(entries,total){const box=e('div','distribution');for(const [label,n] of entries){const row=e('div','distribution-row'),bar=e('div','bar'),fill=e('span');fill.style.width=(100*n/Math.max(1,total))+'%';bar.append(fill);row.append(e('span','',label),bar,e('strong','',n));box.append(row);}return box;}
function openDialog(title){$('dialogTitle').textContent=title;$('dialogBody').replaceChildren();$('dialogFooter').replaceChildren();if(!$('dialog').open)$('dialog').showModal();return {body:$('dialogBody'),foot:$('dialogFooter')};}
function closeDialog(){if($('dialog').open)$('dialog').close();}
function closePicker(){if($('picker').open)$('picker').close();}
function addRef(refs,ownerId,context,index){
 if(busy)return;
 $('pickerTitle').textContent=index===undefined?'Add material':'Replace material';
 $('pickerSearch').value='';$('pickerAll').checked=false;
 const draw=()=>{
  const results=registry.search($('pickerSearch').value,context,$('pickerAll').checked);
  const target=$('pickerChoices');target.replaceChildren(e('p','hint',results.length+' matching materials'+(results.length>100?' · narrow your search':'')));
  for(const r of results.slice(0,100)){
   const choice=btn('',()=>{const newRef={materialId:r.id,title:r.title};if(index!==undefined&&refs[index]?.purpose)newRef.purpose=refs[index].purpose;const exists=refs.findIndex((f,i)=>i!==index&&registry.resolve(f,context).resource?.id===r.id);if(exists!==-1){status('This material is already linked.','warn');closePicker();return;}
    if(index===undefined)refs.push(newRef);else refs[index]=newRef;manual[ownerId]=true;closePicker();mark();},'choice');
   const label=e('span','',r.title);label.append(e('small','',r.id+' · '+nice(r.kind)+(r.role?' · '+r.role:'')+(r.section?' · '+r.section:'')));choice.append(label,tag(r.kind==='web'?'Online':nice(r.kind)));target.append(choice);
  }
  if(!results.length)target.append(empt('No match. Change the search or include all units.'));
 };
 $('pickerSearch').oninput=draw;$('pickerAll').onchange=draw;draw();$('picker').showModal();$('pickerSearch').focus();
}
function resourceView(refs,ownerId,context,owner){
 const box=e('div','detail-content');
 if(!refs.length)box.append(empt('No linked materials.'));
 refs.forEach((ref,i)=>{
  const result=registry.resolve(ref,context),r=result.resource,d=e('div','resource'),line=e('div','resource-line'),left=e('div');
  left.append(e('div','resource-title',r?.title||ref.title));
  if(ref.purpose)left.append(e('div','note',ref.purpose));
  left.append(e('p','hint',r?r.id+' · '+nice(r.kind):result.reason));
  const controls=e('div','actions');
  if(r){controls.append(link(r.kind==='web'?'Open online ↗':'Open ↗',registry.href(r)));}else controls.append(tag(result.status==='review'?'Needs review':'Not found',result.status==='review'?'warn':'error'));
  controls.append(btn(r?'Replace':'Link',()=>addRef(refs,ownerId,context,i),'btn tiny'),btn('Remove',()=>{refs.splice(i,1);if(owner?.status==='ready'&&!refs.some(v=>registry.resolve(v,context).status==='linked'))owner.status='to-create';manual[ownerId]=true;mark();},'btn tiny quiet danger'));
  line.append(left,controls);d.append(line);
  if(r?.kind==='card'&&(r.files.length>1||r.web.length)){
   const files=e('div','resource-files');
   for(const f of r.files){const row=e('div','resource-file');row.append(e('span','',f.title),link(f.role==='key'?'Answer key ↗':'Open file ↗',registry.href(f)));files.append(row);}
   for(const w of r.web){const row=e('div','resource-file');row.append(e('span','',w.title),link('Open online ↗',registry.href(w)));files.append(row);}d.append(files);
  }
  box.append(d);
 });
 box.append(btn('+ Add material',()=>addRef(refs,ownerId,context),'btn tiny'));return box;
}
function taskView(task){
 const box=e('div','task'+(task.status==='ready'?' ready':'')),head=e('div','task-card-title'),title=e('div');
 title.append(e('h4','',task.title),e('div','note',task.lessonIds.length?'Lessons: '+task.lessonIds.map(id=>core.lessons(unit()).findIndex(l=>l.id===id)+1).join(', '):'Unit-wide'));
 head.append(title,tag(task.status==='ready'?'Ready':'To create',task.status==='ready'?'':'warn'));box.append(head);
 if(task.description)box.append(e('p','hint',task.description));
 if(task.optional)box.append(tag('Optional','neutral'));
 const links=resourceView(task.materialRefs,task.id,ctx(),task);box.append(links);
 const actions=e('div','actions');
 actions.append(btn(task.status==='ready'?'Mark to create':'Mark ready',()=>{
  if(task.status!=='ready'&&!task.materialRefs.some(r=>registry.resolve(r,ctx()).status==='linked')){status('Link a recognized catalogue material before marking the task ready.','warn');return;}
  task.status=task.status==='ready'?'to-create':'ready';mark();},'btn tiny'),btn('Edit',()=>editTask(task),'btn tiny'),btn('Remove task',()=>{if(confirm('Remove this task from the unit?')){unit().materialsToCreate=unit().materialsToCreate.filter(t=>t.id!==task.id);delete manual[task.id];mark();}},'btn tiny quiet danger'));
 box.append(actions);return box;
}
function taskGroup(tasks,lessonId){const box=e('div','detail-content');if(!tasks.length)box.append(empt('No materials to create.'));for(const t of tasks)box.append(taskView(t));box.append(btn('+ Add task',()=>editTask(null,lessonId),'btn tiny'));return box;}
function field(parent,label,input){const wrap=e('label');wrap.append(e('span','field',label),input);parent.append(wrap);return input;}
const inp=(value='',type='text')=>{const x=e('input');x.type=type;x.value=value??'';return x;};
const area=(value='',rows=3)=>{const x=e('textarea');x.rows=rows;x.value=value??'';return x;};
const select=(values,selected)=>{const x=e('select');for(const value of values){const v=Array.isArray(value)?value[0]:value,l=Array.isArray(value)?value[1]:nice(v);const o=e('option','',l);o.value=v;x.append(o);}x.value=selected;return x;};
const lines=s=>String(s||'').split('\n').map(s=>s.trim()).filter(Boolean);
const strip=s=>String(s||'').trim();
function errorIn(body,msg){let n=body.querySelector('.status.error');if(!n){n=e('div','status error');body.prepend(n);}n.textContent=msg;n.scrollIntoView({block:'nearest'});}
function editTask(task,lessonId){
 const u=unit(),d=openDialog(task?'Edit material task':'New material task');
 const title=field(d.body,'Task title',inp(task?.title)),desc=field(d.body,'Short description',area(task?.description));
 const selected=new Set(task?.lessonIds|| (lessonId?[lessonId]:[]));
 d.body.append(e('p','field','Use in lessons (leave empty for a unit-wide task)'));
 for(const [i,l] of core.lessons(u).entries()){const label=e('label','inline small'),c=inp('','checkbox');c.checked=selected.has(l.id);c.onchange=()=>c.checked?selected.add(l.id):selected.delete(l.id);label.append(c,document.createTextNode((i+1)+'. '+l.title));d.body.append(label);}
 const optional=inp('','checkbox');optional.checked=!!task?.optional;field(d.body,'Optional material',optional);
 d.foot.append(btn('Cancel',closeDialog),btn('Apply',()=>{if(!strip(title.value)){errorIn(d.body,'Enter a task title.');return;}const t={id:task?.id||core.nextTaskId(u),title:strip(title.value),lessonIds:[...selected],optional:optional.checked,status:task?.status||'to-create',materialRefs:task?.materialRefs||[]};if(strip(desc.value))t.description=strip(desc.value);if(task){delete task.description;Object.assign(task,t);}else u.materialsToCreate.push(t);closeDialog();mark();},'btn primary'));
}
function activityView(activities){
 const box=e('div','detail-content'),wrap=e('div','tablewrap'),table=e('table'),head=e('thead'),hr=e('tr');
 for(const [i,h] of ['Exercise / Activity','Type','Time'].entries())hr.append(e('th',i===2?'time':'',h));head.append(hr);table.append(head);
 const tbody=e('tbody');for(const a of activities){const row=e('tr'),main=e('td'),label=e('div','activity-name',a.title);main.append(label);
  if(a.references?.length)main.append(e('div','note',a.references.map(r=>r.book+' '+formatRef(r.reference)).join('; ')));
  if(a.comment)main.append(e('div','note',a.comment));if(a.source!=='unspecified')main.append(e('div','note',nice(a.source)+(a.sourceReference?' · '+a.sourceReference:'')));
  row.append(main,e('td','',nice(a.type)),e('td','time',a.minutes==null?'—':a.minutes+' min'));tbody.append(row);}
 table.append(tbody);wrap.append(table);box.append(wrap);const estimated=activities.filter(a=>a.minutes!=null);if(estimated.length)box.append(e('p','hint','Estimated activity time: '+estimated.reduce((sum,a)=>sum+a.minutes,0)+' min'+(estimated.length!==activities.length?' (timed activities only)':'')));return box;
}
function lessonView(l,s,number){
 const id=l.id,d=e('details','lesson');d.id='lesson-'+id;d.dataset.key=id;d.open=opens.has(id);
 const sm=e('summary'),label=e('div','lesson-label'),title=e('h3','', 'Lesson '+number+' — '+l.title),tags=e('div','tags');
 tags.append(tag(nice(l.primaryCompetence),'info'));for(const c of l.supportingCompetences)tags.append(tag(nice(c),'neutral'));
 label.append(title,tags);if(l.languageFocus.length)label.append(e('p','',l.languageFocus.join(' · ')));
 const refs=[l.references.textbook.length?'SB '+refsText(l.references.textbook):'',l.references.workbook.length?'WB '+refsText(l.references.workbook):''].filter(Boolean);if(refs.length)label.append(e('p','',refs.join(' | ')));
 sm.append(e('span','lesson-number',number),label);d.append(sm);const body=e('div','lesson-body'),actions=e('div','actions lesson-actions'),idx=s.lessons.indexOf(l);
 const move=(by)=>{const i=s.lessons.indexOf(l),j=i+by;if(j<0||j>=s.lessons.length)return;[s.lessons[i],s.lessons[j]]=[s.lessons[j],s.lessons[i]];mark();};
 const up=btn('↑',()=>move(-1),'btn tiny');up.title='Move lesson earlier';up.disabled=busy||idx===0;const down=btn('↓',()=>move(1),'btn tiny');down.title='Move lesson later';down.disabled=busy||idx===s.lessons.length-1;
 actions.append(up,down,btn('Edit lesson',()=>editLesson(l,s),'btn'));body.append(actions);
 const block=(name,content,k)=>body.append(detail(name,content,'lesson-block',id+':'+k));
 block('Textbook & Workbook references',refView(l.references),'references');
 const vocab=e('div','detail-content');for(const [k,t] of [['core','Core vocabulary'],['supporting','Supporting vocabulary'],['independentStudy','Independent study vocabulary']])if(l.vocabulary[k].length)vocab.append(e('h4','',t),textlist(l.vocabulary[k]));if(!vocab.children.length)vocab.append(empt('No vocabulary list.'));block('Vocabulary',vocab,'vocabulary');
 block('Suggested lesson plan',activityView(l.suggestedLessonPlan),'plan');
 block('Available materials'+(l.availableMaterials.length?' · '+l.availableMaterials.length:''),resourceView(l.availableMaterials,id,ctx(s.id),l),'materials');
 const tasks=unit().materialsToCreate.filter(t=>t.lessonIds.includes(id));block('Materials to create'+(tasks.length?' · '+tasks.length:''),taskGroup(tasks,id),'tasks');
 const homework=e('div','detail-content');homework.append(l.homeworkSuggestions.length?textlist(l.homeworkSuggestions):empt('No homework suggested.'));if(l.notes?.length){homework.append(e('h4','','Notes'),textlist(l.notes));}block('Homework & notes',homework,'homework');
 d.append(body);return d;
}
function optionalView(a){const b=e('div','task');b.append(e('h4','',a.title),tag(nice(a.type),'neutral'));if(a.description)b.append(e('p','hint',a.description));if(a.minutes)b.append(e('p','hint','Approx. '+a.minutes+' min'));if(a.references)b.append(refView(a.references));b.append(resourceView(a.availableMaterials,a.id,ctx(),a));return b;}
function overview(u){
 const box=e('div','panel overview'),head=e('div','overview-head'),info=e('div');info.append(e('h3','','Unit overview'));head.append(info,tag(dirty?'Unsaved changes':'Saved sequence',dirty?'warn':''));box.append(head);
 const metrics=e('div','number-grid');metrics.append(metric('Planned lessons',u.plannedLessons),metric('Recommended lessons',timeLabel(u.recommendedLessons)),metric('Student’s Book',u.references.textbook.map(r=>r.pages||r.label).filter(Boolean).join(', ')||'—'),metric('Workbook',u.references.workbook.map(r=>r.pages||r.label).filter(Boolean).join(', ')||'—'));box.append(metrics);
 if(u.recommendedLessons?.reference)box.append(e('p','hint','Lehrerband: '+u.recommendedLessons.reference));
 box.append(e('h4','','Sequence overview'),distribution(u.sections.map(s=>[s.title,s.lessons.length]),u.plannedLessons));
 const block=(name,content,k)=>box.append(detail(name,content,'overview-block',u.id+':'+k));
 const grammar=e('div','detail-content');for(const g of u.grammarOverview){grammar.append(e('h4','',g.topic),e('p','ref-line',refsText(g.references)));if(g.note)grammar.append(e('p','hint',g.note));}if(!grammar.children.length)grammar.append(empt('No grammar overview.'));if(u.references.grammar.length)grammar.append(e('p','ref-line',refsText(u.references.grammar)));block('Grammar overview',grammar,'grammar');
 const vocabulary=e('div','detail-content');vocabulary.append(e('p','ref-line',refsText(u.references.vocabulary)));block('Vocabulary references',vocabulary,'vocabulary');
 const skills=e('div','detail-content');skills.append(distribution(Object.entries(core.totals(u).competence).map(([v,n])=>[nice(v),n]),u.plannedLessons));skills.append(e('p','hint','Primary competences · one per scheduled lesson.'));block('Competence distribution',skills,'skills');
 block('Textbook & Workbook references',refView(u.references),'references');
 const needed=u.materialsToCreate.filter(t=>!t.optional),extra=u.materialsToCreate.filter(t=>t.optional);const taskbox=taskGroup(needed);if(extra.length){taskbox.append(e('h4','','Optional materials'));for(const t of extra)taskbox.append(taskView(t));}
 block('Materials to create · '+needed.filter(t=>t.status!=='ready').length,taskbox,'tasks');
 const opt=e('div','detail-content');if(!u.optionalActivities.length)opt.append(empt('No optional activities.'));else for(const a of u.optionalActivities)opt.append(optionalView(a));block('Optional activities & resources · '+u.optionalActivities.length,opt,'optional');
 return box;
}
const bookName={textbook:'SB',workbook:'WB',grammar:'Grammar',vocabulary:'Vocabulary'};
const responseNames={oral:'Oral',written:'Written',either:'Oral / Written',combined:'Oral + Written',receptive:'Receptive'};
const sourceName=t=>t.source==='lehrerband'?'Lehrerband':'Teacher proposal';
function tipView(t,cls='section-tip'){
 const line=e('div',cls),label=tag(sourceName(t),t.source==='lehrerband'?'info':'neutral');
 line.append(label,e('span','',t.text));if(t.sourceReference)line.append(e('small','tip-ref',t.sourceReference));return line;
}
function exerciseCountCard(label,count){
 const b=e('div','exercise-count');b.append(e('div','count-label',label));
 const main=e('div','count-main');main.append(e('strong','',count.planned),e('span','',' planned / '+count.total+' numbered'));b.append(main);
 b.append(e('div','count-detail',count.core+' core · '+count.flexible+' flexible · '+count.reserve+' reserve'));
 if(count.unnumberedPlanned||count.unnumberedReserve)b.append(e('div','count-detail','Unnumbered: '+count.unnumberedPlanned+' planned · '+count.unnumberedReserve+' reserve'));
 return b;
}
function openGuideLesson(u,id){
 if(busy||unit()?.id!==u.id)return;
 const target=u.sections.find(s=>s.lessons.some(l=>l.id===id));if(!target)return;
 sectionSelections.set(u.id,target.id);sectionViews.set(u.id+':'+target.id,'lessons');
 opens.add(id);closed.delete(id);render();
 const card=$('lesson-'+id);if(!card)return;
 card.querySelector('summary')?.focus({preventScroll:true});card.scrollIntoView({block:'start'});
}
function teachingGuideView(u,s){
 const o=s.sectionOverview;
 const box=e('div','guide-body');
 if(!o?.teachingGuide?.length){box.append(empt('No Teaching Guide supplied in this sequence. Import a Schema v3 sequence to add it.'));return box;}
 const steps=e('ol','guide-steps');
 for(const item of o.teachingGuide){
  const step=e('li','guide-step'),copy=e('div','guide-copy'),top=e('div','guide-step-heading');
  top.append(e('h4','',item.title),tag(sourceName(item),item.source==='lehrerband'?'info':'neutral'));
  if(item.lessonIds?.length){
   const wanted=new Set(item.lessonIds),badges=e('div','guide-lesson-links');
   // Follow the current order, never the number embedded in an ID.
   for(const section of u.sections)for(const [i,l] of section.lessons.entries())if(wanted.has(l.id)){
    const label=(section.id===s.id?'':section.title+' · ')+'Lesson '+(i+1);
    const jump=btn(label,()=>openGuideLesson(u,l.id),'btn tiny guide-lesson-link');
    jump.title=section.title+' — Lesson '+(i+1)+': '+l.title;
    jump.setAttribute('aria-label','Open '+jump.title);badges.append(jump);
   }
   if(badges.children.length)top.append(badges);
  }
  copy.append(top);const didactic=didacticView(item);if(didactic)copy.append(didactic);copy.append(e('p','guide-recommendation',item.recommendation));
  const refs=[];
  for(const [k,name] of Object.entries(bookName))if(item.references[k]?.length)refs.push(name+' '+refsText(item.references[k]));
  if(item.sourceReference)refs.push(item.sourceReference);
  if(refs.length)copy.append(e('p','guide-references',refs.join('  |  ')));
  step.append(copy);steps.append(step);
 }
 box.append(steps);return box;
}
function sectionView(u,s){
 const panel=e('section','panel section-overview'),header=e('div','section-heading'),headingBox=e('div');
 const viewKey=u.id+':'+s.id,view=sectionViews.get(viewKey)||'overview';
 headingBox.append(e('h2','',s.title));
 header.append(headingBox,e('span','section-hours',s.lessons.length+' lesson'+(s.lessons.length===1?'':'s')+(s.recommendedLessons?' · recommended '+timeLabel(s.recommendedLessons):'')));panel.append(header);
 if(s.references){
  const refs=[s.references.textbook?.length?'SB '+refsText(s.references.textbook):'',s.references.workbook?.length?'WB '+refsText(s.references.workbook):''].filter(Boolean);
  if(refs.length)panel.append(e('p','section-refs',refs.join('  |  ')));
 }
 if(s.recommendedLessons?.reference)panel.append(e('p','hint','Lehrerband: '+s.recommendedLessons.reference));
 const tabs=e('div','section-view-tabs'),tabPanel=e('div','section-view-body');
 tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Section view');
 tabPanel.id='section-view-panel';tabPanel.setAttribute('role','tabpanel');tabPanel.setAttribute('aria-labelledby','section-view-'+view);tabPanel.tabIndex=0;
 const choose=(next)=>{if(view===next)return;sectionViews.set(viewKey,next);render();$('section-view-'+next)?.focus({preventScroll:true});};
 for(const [id,title] of [['overview','Section Overview'],['lessons','Lesson Plans']]){
  const b=btn(title,()=>choose(id),'section-view-tab');b.id='section-view-'+id;b.setAttribute('role','tab');b.setAttribute('aria-controls',tabPanel.id);b.setAttribute('aria-selected',String(view===id));b.tabIndex=view===id?0:-1;
  b.onkeydown=event=>{const next=event.key==='Home'?'overview':event.key==='End'?'lessons':['ArrowLeft','ArrowRight'].includes(event.key)?(id==='overview'?'lessons':'overview'):null;if(next&&!busy){event.preventDefault();choose(next);}};
  tabs.append(b);
 }
 panel.append(tabs,tabPanel);
 if(view==='lessons'){
  const plans=e('div','section-lesson-plans'),toolbar=e('div','lesson-plans-toolbar');
  const cards=s.lessons.map((l,i)=>lessonView(l,s,i+1));
  const toggleAll=btn('',()=>{const open=!cards.some(c=>c.open);for(const c of cards){c.open=open;if(open){opens.add(c.dataset.key);closed.delete(c.dataset.key);}else{opens.delete(c.dataset.key);closed.add(c.dataset.key);}}paintToggle();},'btn tiny');
  toggleAll.id='toggleAllLessons';toggleAll.setAttribute('aria-controls','section-lesson-plans');
  const paintToggle=()=>{toggleAll.textContent=cards.some(c=>c.open)?'Collapse all':'Expand all';};
  for(const card of cards)card.addEventListener('toggle',paintToggle);
  plans.id='section-lesson-plans';plans.append(...cards);paintToggle();toolbar.append(toggleAll);
  tabPanel.append(toolbar,plans);return panel;
 }
 const o=s.sectionOverview;
 if(!o){
  tabPanel.append(empt('This sequence uses Schema v1. Open Lesson Plans to view the original lessons. Import a v2 or v3 sequence for an Exercise Checklist.'));
  if(s.references)tabPanel.append(detail('Section references',refView(s.references),'section-support',viewKey+':references'));
  return panel;
 }
 // Primary blocks are open on first visit. The guide is read from JSON only.
 tabPanel.append(detail('Teaching Guide',teachingGuideView(u,s),'section-primary',viewKey+':guide',true));
 const checklist=e('div','checklist-host');tabPanel.append(detail('Exercise Checklist',checklist,'section-primary checklist-block',viewKey+':checklist',true));
 checkPaint=()=>drawChecklist(checklist,u,s);checkPaint();
 const overviewGrid=e('div','section-facts'),goals=e('div','section-fact'),focus=e('div','section-fact');
 goals.append(e('h3','','Learning goals'),o.learningGoals.length?textlist(o.learningGoals):empt('No additional goals.'));
 focus.append(e('h3','','Texts, vocabulary & grammar'));
 if(o.texts.length){const texts=e('ul','clean compact-texts');for(const t of o.texts){const li=e('li','',t.title);li.append(e('small','note',nice(t.type)+' · '+formatRef(t.reference)));texts.append(li);}focus.append(texts);}
 for(const [label,values] of [['Vocabulary',o.vocabularyFocus],['Grammar',o.grammarFocus]]){if(values.length)focus.append(e('h4','focus-label',label),textlist(values));}
 if(!o.texts.length&&!o.vocabularyFocus.length&&!o.grammarFocus.length)focus.append(empt('No additional language focus.'));
 overviewGrid.append(goals,focus);
 tabPanel.append(detail('Learning goals, texts & language focus',overviewGrid,'section-support',viewKey+':facts'));
 const counts=e('div','exercise-counts');counts.append(exerciseCountCard('Student’s Book (SB)',o.exerciseCounts.textbook),exerciseCountCard('Workbook (WB)',o.exerciseCounts.workbook));
 tabPanel.append(detail('Exercise counts · SB '+o.exerciseCounts.textbook.planned+' planned · WB '+o.exerciseCounts.workbook.planned+' planned',counts,'section-support',viewKey+':counts'));
 if(o.teachingTips.length){const tips=e('div','section-extra');for(const tip of o.teachingTips)tips.append(tipView(tip));tabPanel.append(detail('Teaching notes',tips,'section-support',viewKey+':tips'));}
 if(o.preparation.length){const prep=e('div','section-extra');prep.append(textlist(o.preparation));tabPanel.append(detail('Preparation',prep,'section-support',viewKey+':prep'));}
 return panel;
}
function drawChecklist(host,u,s){
 const group=selectedGroup(u),ready=progressReadyFor(u,group),key=sectionKey(group?.id||'unselected',u.id,s.id),o=s.sectionOverview,done=ready?checkSet(key):new Set(),items=o.checklist,remaining=ready&&!!remainingOnly.get(key);
 const pendingKey=item=>key+'/'+item.id;
 const filterKey=u.id+':'+s.id,modeFilter=responseFilters.get(filterKey)||'all';
 const modes=Object.entries(responseNames),hasLegacy=items.some(c=>!c.responseMode),filterValue=modeFilter==='unspecified'&&!hasLegacy?'all':modeFilter;
 const matches=item=>filterValue==='all'||(filterValue==='unspecified'?!item.responseMode:item.responseMode===filterValue);
 const oldActive=document.activeElement,focusId=oldActive?.dataset?.checkItem,focusFilter=oldActive?.id==='responseModeFilter',focusRemaining=oldActive?.id==='remainingOnlyFilter';
 host.replaceChildren();
 const heading=e('div','checklist-heading'),head=e('div'),count=items.filter(c=>done.has(c.id)).length,pending=items.some(c=>pendingChecks.has(pendingKey(c)))||pendingResets.has(key)||transferPending;
 const counter=e('p','check-counter',ready?count+' completed · '+(items.length-count)+' remaining':'— / '+items.length+' checklist items');counter.setAttribute('aria-live','polite');
 head.append(counter);heading.append(head);
 const actions=e('div','check-actions'),filter=e('label','remaining-filter'),toggle=inp('','checkbox');
 toggle.id='remainingOnlyFilter';toggle.checked=remaining;toggle.disabled=!ready;toggle.onchange=()=>{remainingOnly.set(key,toggle.checked);drawChecklist(host,u,s);};filter.append(toggle,document.createTextNode('Show remaining items only'));
 const reset=btn('Reset checklist',()=>resetSectionChecks(u,s,group?.id),'btn tiny quiet danger');reset.disabled=busy||!ready||pending||count===0;actions.append(filter,reset);heading.append(actions);host.append(heading);
 const modeLabel=e('label','response-filter'),modeSelect=select([['all','All response modes'],...modes,...(hasLegacy?[['unspecified','Not specified (legacy)']]:[])],filterValue);
 modeSelect.id='responseModeFilter';modeSelect.setAttribute('aria-label','Filter exercises by response mode');modeSelect.onchange=()=>{responseFilters.set(filterKey,modeSelect.value);drawChecklist(host,u,s);};
 modeLabel.append(e('span','','Response mode'),modeSelect);host.append(modeLabel);
 const bar=e('div','bar check-progress'),fill=e('span');fill.style.width=(100*count/Math.max(1,items.length))+'%';bar.append(fill);host.append(bar);
 const state=e('p','check-state',!groupsReady?'Teaching group storage unavailable. Run UPDATE_TEACHING_GROUPS.sql and refresh.':!group?'Select a teaching group to track its checklist.':groupLoading||progressLoading?'Loading '+groupCore.label(group)+'…':!ready?'Progress could not be loaded. Select Refresh to try again.':pending?'Saving checklist…':'Checklist marks for '+groupCore.label(group)+' are saved automatically.');state.setAttribute('aria-live','polite');host.append(state);
 if(group&&!ready&&checkLoadError)host.append(e('p','note',checkLoadError));
 if(checkErrors.has(key))host.append(e('p','status error',checkErrors.get(key)));
 let focusTarget=null,shown=0;
 for(const priority of ['core','flexible','reserve']){
  const groupItems=items.filter(c=>c.priority===priority),visible=groupItems.filter(c=>matches(c)&&(!remaining||!done.has(c.id)));
  if(!visible.length)continue;
  const priorityGroup=e('div','check-group'),groupHead=e('div','check-group-head '+priority);
  groupHead.append(e('h4','',nice(priority)),e('span','',ready?groupItems.filter(c=>done.has(c.id)).length+'/'+groupItems.length+' completed':groupItems.length+' items'));priorityGroup.append(groupHead);
  for(const item of visible){
   const marked=done.has(item.id),row=e('div','check-row'+(marked?' checked':'')),check=inp('','checkbox');
   check.checked=marked;check.dataset.checkItem=item.id;check.setAttribute('aria-label','Mark '+item.title+' complete');check.disabled=busy||!ready||pendingChecks.has(pendingKey(item))||pendingResets.has(key)||transferPending;
   check.onchange=()=>changeCheck(u,s,item,check.checked,group?.id);
   if(focusId===item.id)focusTarget=check;
   const reference=e('div','check-reference'),kind=e('span','book-kind '+item.kind,bookName[item.kind]||nice(item.kind));reference.append(kind,e('span','',formatRef(item.reference)));
   const desc=e('div','check-desc'),label=e('label','check-label',item.title);const ctrlId='check-'+item.id;check.id=ctrlId;label.htmlFor=ctrlId;
   desc.append(label);
   if(item.responseMode){desc.append(e('span','response-mode '+item.responseMode,responseNames[item.responseMode]),e('span','activity-secondary',item.activityType));}
   else desc.append(e('span','activity-type',item.activityType));
   if(item.lessonIds.length){const lessonNumbers=item.lessonIds.map(id=>core.lessons(u).findIndex(l=>l.id===id)+1).filter(n=>n>0);if(lessonNumbers.length)desc.append(e('small','check-lessons','Lesson'+(lessonNumbers.length===1?' ':'s ')+lessonNumbers.join(', ')));}
   const didactic=didacticView(item);if(didactic)desc.append(didactic);
   if(item.recommendation)desc.append(tipView(item.recommendation,'check-recommendation'));
   row.append(check,reference,desc);priorityGroup.append(row);shown++;
  }host.append(priorityGroup);
 }
 if(!shown)host.append(e('p','check-empty',filterValue!=='all'?'No exercises match the current filters.':remaining?'No remaining checklist items.':'No checklist items.'));
 if(filterValue!=='all'||remaining)host.append(e('p','check-filter-count','Showing '+shown+' of '+items.length+' checklist items. Progress and reset apply to the entire section.'));
 if(focusTarget&&!focusTarget.disabled)focusTarget.focus({preventScroll:true});else if(focusFilter)modeSelect.focus({preventScroll:true});else if(focusRemaining&&!toggle.disabled)toggle.focus({preventScroll:true});
}
async function changeCheck(u,s,item,value,groupId){
 const group=selectedGroup(u);if(!active||busy||transferPending||unit()?.id!==u.id||group?.id!==groupId||!progressReadyFor(u,group))return;
 const key=sectionKey(groupId,u.id,s.id),pendingKey=key+'/'+item.id;
 if(pendingChecks.has(pendingKey)||pendingResets.has(key))return;
 const token=checkGeneration,done=checkSet(key),before=done.has(item.id);
 if(before===value)return;
 pendingChecks.add(pendingKey);checkErrors.delete(key);value?done.add(item.id):done.delete(item.id);controlState();paintProgress();
 try{await cloud.setChecklist(groupId,u.id,s.id,item.id,value);}
 catch(err){if(active&&token===checkGeneration){before?done.add(item.id):done.delete(item.id);checkErrors.set(key,'Checklist change was not confirmed. Try again. '+errorText(err));}}
 finally{if(active&&token===checkGeneration){pendingChecks.delete(pendingKey);controlState();paintProgress();}}
}
async function resetSectionChecks(u,s,groupId){
 const group=selectedGroup(u);if(!active||busy||transferPending||unit()?.id!==u.id||group?.id!==groupId||!progressReadyFor(u,group))return;
 const key=sectionKey(group.id,u.id,s.id);
 if(pendingResets.has(key)||s.sectionOverview.checklist.some(c=>pendingChecks.has(key+'/'+c.id)))return;
 if(!confirm('Reset every checklist mark for '+groupCore.label(group)+' — '+s.title+'? Other groups, lesson plans, materials and sections will not be changed.'))return;
 const token=checkGeneration;pendingResets.add(key);checkErrors.delete(key);controlState();paintProgress();
 try{await cloud.resetChecklist(group.id,u.id,s.id);if(active&&token===checkGeneration)checkSet(key).clear();}
 catch(err){if(active&&token===checkGeneration)checkErrors.set(key,'Checklist reset was not confirmed. Try again. '+errorText(err));}
 finally{if(active&&token===checkGeneration){pendingResets.delete(key);controlState();paintProgress();}}
}
async function readGroupMetadata(){
 const [all,old,transfers]=await Promise.all([cloud.listGroups(),cloud.listLegacyChecklist(),cloud.listLegacyTransfers()]);
 const counts=new Map();for(const entry of old)counts.set(entry.unit_id,(counts.get(entry.unit_id)||0)+1);
 return{all,counts,transfers:new Map(transfers.map(t=>[t.unit_id,t]))};
}
function applyGroupMetadata(data){
 groups=data.all;legacyCounts=data.counts;legacyTransfers=data.transfers;groupsReady=true;groupError='';
 for(const [g,id] of selectedGroups)if(id&&!groupCore.activeForGrade(groups,g).some(x=>x.id===id)){selectedGroups.set(g,'');groupCore.writePreference(ownerId,g,'');}
}
async function reloadGroupMetadata(){
 if(!active||busy||checking()||groupLoading||!loaded)return;
 const token=++groupToken,generation=checkGeneration;groupLoading=true;render();
 try{const data=await readGroupMetadata();if(!active||generation!==checkGeneration||token!==groupToken)return;applyGroupMetadata(data);invalidateProgress();}
 catch(err){if(active&&generation===checkGeneration&&token===groupToken){groupsReady=false;groupError=errorText(err);invalidateProgress();}}
 finally{if(active&&generation===checkGeneration&&token===groupToken){groupLoading=false;render();}}
}
function chooseGroup(u,id){
 if(!active||busy||checking()||groupLoading||!groupsReady||unit()?.id!==u.id)return;
 if(id&&!groupCore.activeForGrade(groups,u.grade).some(g=>g.id===id))return;
 selectedGroups.set(u.grade,id);groupCore.writePreference(ownerId,u.grade,id);invalidateProgress();render();
}
function ensureProgress(u,group){
 if(groupLoading||busy)return;
 if(!group||!u.sections.some(s=>s.sectionOverview)){if(progressScope)invalidateProgress();return;}
 const scope=progressKey(group.id,u.id);if(progressScope===scope)return;
 const token=++progressToken,generation=checkGeneration;progressScope=scope;progressLoading=true;checkReady=false;checkLoadError='';
 cloud.listChecklist(group.id,u.id).then(entries=>{
  if(!active||token!==progressToken||generation!==checkGeneration)return;
  for(const key of checkedBySection.keys())if(key.startsWith(scope+'/'))checkedBySection.delete(key);
  for(const entry of entries)if(entry.group_id===group.id&&entry.unit_id===u.id)checkSet(sectionKey(group.id,u.id,entry.section_id)).add(entry.item_id);
  checkReady=true;
 }).catch(err=>{if(active&&token===progressToken&&generation===checkGeneration){checkReady=false;checkLoadError=errorText(err);}}).finally(()=>{
  if(active&&token===progressToken&&generation===checkGeneration){progressLoading=false;render();}
 });
}
async function assignLegacy(u,group){
 const count=legacyCounts.get(u.id)||0;if(!active||busy||checking()||!groupsReady||!progressReadyFor(u,group)||selectedGroup(u)?.id!==group.id||!count||legacyTransfers.has(u.id))return;
 if(!confirm('Assign '+count+' old checklist marks for Unit '+u.number+' to '+groupCore.label(group)+'? They will merge with its current marks. The old marks can only be assigned to one group.'))return;
 const generation=checkGeneration;transferPending=true;controlState();paintProgress();
 try{
  const assigned=await cloud.assignLegacy(u.id,group.id);
  if(!active||generation!==checkGeneration)return;
  legacyTransfers.set(u.id,{unit_id:u.id,group_id:group.id,source_count:assigned});
  invalidateProgress();status(assigned+' previous marks assigned to '+groupCore.label(group)+'. Original records retained.');
 }catch(err){
  if(!active||generation!==checkGeneration)return;
  status('Transfer not confirmed. Refresh to check whether it completed. '+errorText(err),'error');
  try{const data=await readGroupMetadata();if(active&&generation===checkGeneration)applyGroupMetadata(data);}catch{/* explicit refresh is still available */}
  invalidateProgress();
 }finally{if(active&&generation===checkGeneration){transferPending=false;render();}}
}
function groupBar(u,group){
 const bar=e('div','group-progress-panel panel'),row=e('div','group-selector-row'),left=e('div','group-selector-input'),label=e('label','field','Teaching group'),picker=e('select','group-selector');
 picker.id='teachingGroupSelector';label.htmlFor=picker.id;
 const empty=e('option','','Choose a group');empty.value='';picker.append(empty);
 for(const g of groupCore.activeForGrade(groups,u.grade)){const option=e('option','',groupCore.label(g));option.value=g.id;picker.append(option);}
 picker.value=group?.id||'';picker.onchange=()=>chooseGroup(u,picker.value);left.append(label,picker);
 const manage=e('a','btn tiny','Manage groups');manage.href='teaching-groups.html?grade='+u.grade;const controls=e('div','actions');controls.append(manage,btn('Reload groups',reloadGroupMetadata,'btn tiny'));
 row.append(left,controls);bar.append(row);
 const summary=e('div','unit-progress-summary'),legacy=e('div','legacy-marks');
 bar.append(summary,legacy);
 progressPaint=()=>{
  picker.disabled=busy||checking()||groupLoading||!groupsReady;
  const reload=controls.querySelector('button');if(reload)reload.disabled=busy||checking()||groupLoading;
  summary.replaceChildren();legacy.replaceChildren();
  if(!groupsReady){summary.append(e('p','hint',groupLoading?'Loading teaching groups…':'Teaching groups unavailable. Run UPDATE_TEACHING_GROUPS.sql and reload.'));if(groupError)summary.append(e('small','note',groupError));}
  else if(!group){summary.append(e('p','hint',groupCore.activeForGrade(groups,u.grade).length?'Choose a group to view its progress.':'No active groups for this grade. Create one in Teaching Groups.'));}
  else if(!u.sections.some(s=>s.sectionOverview))summary.append(e('p','hint','Individual progress is available for Schema v2 and v3 checklists.'));
  else if(progressReadyFor(u,group)){
   const count=groupCore.countUnit(u,group.id,checkedBySection),top=e('div','unit-progress-line');top.append(e('strong','','Unit progress'),e('span','',count.completed+' / '+count.total+' completed · '+count.remaining+' remaining'));
   const meter=e('div','bar'),fill=e('span');fill.style.width=(100*count.completed/Math.max(1,count.total))+'%';meter.append(fill);summary.append(top,meter);
  }else summary.append(e('p','hint',progressLoading||groupLoading?'Loading group progress…':'Progress unavailable. Reload groups to try again.'));
  const count=legacyCounts.get(u.id)||0,transfer=legacyTransfers.get(u.id);
  if(count&&transfer){const g=groups.find(g=>g.id===transfer.group_id);legacy.append(e('p','hint','Previous marks assigned to '+(g?groupCore.label(g)+(g.archived_at?' (archived)':''):'the previously selected group')+'.'));}
  else if(count){
   legacy.append(e('p','',count+' previous unassigned marks in this unit. Assign them to one group when ready.'));
   const assign=btn(transferPending?'Assigning…':'Assign to selected group',()=>assignLegacy(u,group),'btn tiny');assign.disabled=!group||!progressReadyFor(u,group)||busy||checking();legacy.append(assign);
  }
  legacy.hidden=!count;
 };
 progressPaint();return bar;
}

function renderTaskOverview(){
 const content=$('content');content.append(e('h2','','Materials to Create'));
 const all=[...rows.values()].flatMap(r=>r.content.unit.materialsToCreate.filter(t=>t.status!=='ready').map(task=>({r,task}))).sort((a,b)=>a.r.unit_id.localeCompare(b.r.unit_id));
 if(!all.length){const b=e('div','empty');b.append(e('h2','','No outstanding materials'),e('p','','Import a sequence to see its preparation tasks here.'));content.append(b);return;}
 const groups=new Map();for(const x of all){if(!groups.has(x.r.unit_id))groups.set(x.r.unit_id,[]);groups.get(x.r.unit_id).push(x);}
 for(const [id,items] of groups){const u=items[0].r.content.unit,p=e('div','panel overview');p.append(e('h3','','Klasse '+u.grade+' · Unit '+u.number+' — '+u.title));for(const {task:t} of items){const row=e('div','resource-line resource'),label=e('div');label.append(e('div','resource-title',t.title),e('div','note',t.optional?'Optional':'To create'));row.append(label,btn('Open unit',()=>{selectUnit(id,u.grade);opens.add(id+':tasks');sectionSelections.set(id,'overview');render();},'btn tiny'));p.append(row);}content.append(p);}
}
function render(){
 if(!active)return;rememberOpens();checkPaint=null;progressPaint=null;navPaint=null;controlState();
 $('showUnits').setAttribute('aria-pressed',mode==='units');$('showTasks').setAttribute('aria-pressed',mode==='tasks');
 $('grades').replaceChildren(...[5,6,7,8].map(g=>{const b=btn('Klasse '+g,()=>setGrade(g),'btn tiny');b.setAttribute('aria-pressed',g===grade);b.disabled=busy||checking();return b;}));
 const list=unitList(grade);$('units').replaceChildren(...list.map(u=>{const row=rows.get(u.id),b=btn('',()=>selectUnit(u.id),'unit-button'+(mode==='units'&&selected===u.id?' active':'')+(!row?' empty-unit':''));
 b.append(e('strong','','Unit '+u.number+' — '+u.title),e('small','',row?row.content.unit.plannedLessons+' lessons':'No sequence imported'));b.disabled=busy||checking();return b;}));
 const content=$('content');content.replaceChildren();
 if(!loaded){const b=e('div','empty');b.append(e('h2','','Unit Planning'),e('p','',busy?'Loading your sequences…':'Connect the private sequence library to get started.'));content.append(b);return;}
 if(mode==='tasks'){if(progressScope)invalidateProgress();renderTaskOverview();return;}
 if(!draft){if(progressScope)invalidateProgress();const b=e('div','empty');b.append(e('h2','','No sequence imported'),e('p','',list.find(x=>x.id===selected)?.title||'Choose a unit or import a sequence.'),btn('Import JSON',()=>$('importFile').click(),'btn primary'));content.append(b);return;}
 const u=unit(),group=selectedGroup(u);ensureProgress(u,group);
 let current=sectionSelections.get(u.id);
 if(current!=='overview'&&!u.sections.some(s=>s.id===current))current=u.sections[0]?.id||'overview';
 const unitHead=e('div','unit-heading'),unitInfo=e('div');
 unitInfo.append(e('p','eyebrow','Klasse '+u.grade+' · '+u.textbook),e('h2','','Unit '+u.number+' — '+u.title),e('p','hint',u.plannedLessons+' lessons · Lehrerband: '+timeLabel(u.recommendedLessons)));
 unitHead.append(unitInfo);content.append(unitHead,groupBar(u,group));
 const nav=e('nav','section-nav');nav.setAttribute('aria-label','Unit sections');
 const navItem=(id,label,sub)=>{const b=btn('',()=>{sectionSelections.set(u.id,id);render();},'section-tab');b.setAttribute('aria-pressed',String(current===id));b.append(e('strong','',label));if(sub)b.append(e('small','',sub));return b;};
 nav.append(navItem('overview','Unit overview',''));
 const indicators=[];
 for(const s of u.sections){const b=navItem(s.id,s.title,s.lessons.length+' lesson'+(s.lessons.length===1?'':'s')),indicator=e('small','section-progress-count');b.append(indicator);indicators.push([s,indicator]);nav.append(b);}
 navPaint=()=>{for(const [s,n] of indicators){const c=groupCore.countSection(s,group?checkedBySection.get(sectionKey(group.id,u.id,s.id)):null);n.hidden=!progressReadyFor(u,group)||!s.sectionOverview;n.textContent=c.completed+'/'+c.total+' checked';}};navPaint();
 content.append(nav);
 if(current==='overview'){content.append(overview(u));return;}
 const section=u.sections.find(s=>s.id===current);
 content.append(sectionView(u,section));
}
function refsEditor(parent,source,withBook=false){
 const host=e('div'),fields=[];parent.append(host);
 const add=(item={})=>{
  const wrap=e('div','edit-row'),top=e('div','edit-row-head'),inputs={};
  if(withBook){inputs.book=select(['SB','WB','LB','Grammar','Vocabulary'],item.book||'SB');field(wrap,'Book',inputs.book);item=item.reference||{};}
  const grid=e('div','form-grid');
  inputs.pages=field(grid,'Pages',inp(item.pages));inputs.exercises=field(grid,'Exercises (comma separated)',inp((item.exercises||[]).join(', ')));inputs.label=field(grid,'Label',inp(item.label));inputs.note=field(grid,'Short note',inp(item.note));
  const entry={wrap,inputs};fields.push(entry);top.append(e('strong','small','Reference'),btn('Remove',()=>{wrap.remove();fields.splice(fields.indexOf(entry),1);},'btn tiny quiet danger'));wrap.prepend(top);wrap.append(grid);host.append(wrap);
 };
 for(const v of source||[])add(v);parent.append(btn('+ Add reference',()=>add(),'btn tiny'));
 return()=>fields.map(({inputs})=>{const r={};for(const k of ['pages','label','note'])if(strip(inputs[k].value))r[k]=strip(inputs[k].value);const ex=inputs.exercises.value.split(',').map(strip).filter(Boolean);if(ex.length)r.exercises=ex;return Object.keys(r).some(k=>k!=='note')?(withBook?{book:inputs.book.value,reference:r}:r):null;}).filter(Boolean);
}
function groupedRefsEditor(parent,refs){
 const out={};for(const [k,l] of [['textbook','Student’s Book'],['workbook','Workbook'],['grammar','Grammar'],['vocabulary','Vocabulary']]){const group=e('details','edit-group'),summary=e('summary','',l);group.append(summary);out[k]=refsEditor(group,refs[k]);parent.append(group);}return()=>Object.fromEntries(Object.entries(out).map(([k,f])=>[k,f()]));
}
function activityEditor(parent,activities){
 const host=e('div'),entries=[];parent.append(host);
 const add=(a={})=>{
  const wrap=e('div','edit-row'),top=e('div','edit-row-head'),entry={wrap};
  const move=delta=>{const i=entries.indexOf(entry),j=i+delta;if(j<0||j>=entries.length)return;[entries[i],entries[j]]=[entries[j],entries[i]];host.replaceChildren(...entries.map(n=>n.wrap));};
  const controls=e('div','actions');controls.append(btn('↑',()=>move(-1),'btn tiny'),btn('↓',()=>move(1),'btn tiny'),btn('Remove',()=>{entries.splice(entries.indexOf(entry),1);wrap.remove();},'btn tiny quiet danger'));top.append(e('strong','small','Activity'),controls);wrap.append(top);
  entry.title=field(wrap,'Activity / exercise',inp(a.title));const grid=e('div','form-grid');
  entry.type=field(grid,'Activity type',select(core.activityTypes,a.type||'other'));entry.minutes=field(grid,'Approx. minutes (optional)',inp(a.minutes??'','number'));entry.minutes.min='1';entry.minutes.max='180';
  entry.source=field(grid,'Source',select(core.sources,a.source||'teacher-proposal'));entry.sourceReference=field(grid,'Source reference',inp(a.sourceReference));wrap.append(grid);
  entry.comment=field(wrap,'Short comment',area(a.comment,2));const ds=e('details','edit-group');ds.append(e('summary','','Exercise references'));entry.references=refsEditor(ds,a.references||[],true);wrap.append(ds);entries.push(entry);host.append(wrap);
 };
 for(const a of activities)add(a);parent.append(btn('+ Add activity',()=>add(),'btn tiny'));
 return()=>entries.map(a=>{const x={title:strip(a.title.value),type:a.type.value,source:a.source.value};if(a.minutes.value!=='')x.minutes=Number(a.minutes.value);else x.minutes=null;if(strip(a.comment.value))x.comment=strip(a.comment.value);if(strip(a.sourceReference.value))x.sourceReference=strip(a.sourceReference.value);const r=a.references();if(r.length)x.references=r;return x;});
}
function editLesson(lesson,section){
 const u=unit(),d=openDialog('Edit lesson — '+lesson.title),title=field(d.body,'Lesson title',inp(lesson.title));
 const grid=e('div','form-grid'),primary=field(grid,'Primary competence',select(core.competence,lesson.primaryCompetence)),sectionSelect=field(grid,'Section',select(u.sections.map(s=>[s.id,s.title]),section.id));d.body.append(grid);
 const supports=e('div','inline'),supportSet=new Set(lesson.supportingCompetences);
 d.body.append(e('p','field','Supporting competences'));for(const c of core.competence){const l=e('label','inline small'),check=inp('','checkbox');check.checked=supportSet.has(c);check.onchange=()=>check.checked?supportSet.add(c):supportSet.delete(c);l.append(check,document.createTextNode(nice(c)));supports.append(l);}d.body.append(supports);
 const focus=field(d.body,'Language focus (one item per line)',area(lesson.languageFocus.join('\n'),2));
 const group=(name)=>{const x=e('details','edit-group');x.append(e('summary','',name));d.body.append(x);return x;};
 const refs=groupedRefsEditor(group('Textbook & Workbook references'),lesson.references);
 const vocab=group('Vocabulary'),vc={};for(const [k,l] of [['core','Core vocabulary'],['supporting','Supporting vocabulary'],['independentStudy','Independent study vocabulary']])vc[k]=field(vocab,l+' (one item per line)',area(lesson.vocabulary[k].join('\n')));
 const act=activityEditor(group('Suggested lesson plan'),lesson.suggestedLessonPlan);
 const other=group('Homework & notes'),hw=field(other,'Homework suggestions (one per line)',area(lesson.homeworkSuggestions.join('\n'))),notes=field(other,'Notes (one per line)',area((lesson.notes||[]).join('\n')));
 d.foot.append(btn('Cancel',closeDialog),btn('Apply',()=>{
  const edited={...lesson,title:strip(title.value),primaryCompetence:primary.value,supportingCompetences:[...supportSet].filter(c=>c!==primary.value),languageFocus:lines(focus.value),references:refs(),vocabulary:Object.fromEntries(Object.entries(vc).map(([k,v])=>[k,lines(v.value)])),suggestedLessonPlan:act(),homeworkSuggestions:lines(hw.value),notes:lines(notes.value)};
  const issues=core.validateShape(edited,window.ETS_SEQUENCE_SCHEMA.$defs.lesson);if(issues.length){errorIn(d.body,issues.join('\n'));return;}
  if(sectionSelect.value!==section.id){if(section.lessons.length<=1){errorIn(d.body,'A scheduled section must retain at least one lesson. To remove an entire section, import a revised sequence.');return;}const target=u.sections.find(s=>s.id===sectionSelect.value);section.lessons=section.lessons.filter(l=>l.id!==lesson.id);target.lessons.push(edited);}
  else Object.assign(lesson,edited);closeDialog();opens.add(lesson.id);mark();
 },'btn primary'));
}
function download(doc,filename){const blob=new Blob([JSON.stringify(doc,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=e('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function warnBox(warnings){const b=e('div','status warn');b.append(e('strong','',warnings.length+' review note'+(warnings.length===1?'':'s')));const list=e('ul','warning-list');for(const w of warnings)list.append(e('li','',w));b.append(list);return b;}
function applySaved(r){rows.set(r.unit_id,r);grade=r.content.unit.grade;selected=r.unit_id;mode='units';loadDraft(selected);render();}
async function refresh(force=false){
 if(!active||busy||checking()||groupLoading)return;if(!force&&!discardOK())return;const token=++epoch;busy=true;status('Loading your private sequences…');render();
 try{const data=await cloud.list();if(!active||token!==epoch)return;const next=new Map();let w=0;
  for(const r of data){if(!r?.content||r.unit_id!==r.content.unit?.id)throw Error('An existing unit has inconsistent storage metadata. Export or repair it before importing another sequence.');const check=core.assess(r.content,true);if(check.errors.length)throw Error('Could not read '+r.unit_id+': '+check.errors.join('; '));w+=check.warnings.length;next.set(r.unit_id,{...r,content:check.document});}
  // A missing group migration does not prevent reading or editing existing sequences.
  try{const data=await readGroupMetadata();if(!active||token!==epoch)return;applyGroupMetadata(data);}
  catch(err){if(!active||token!==epoch)return;groupsReady=false;groupError=errorText(err);}
  checkedBySection=new Map();checkErrors.clear();invalidateProgress();
  rows=next;loaded=true;let id=selected;const list=unitList(grade);if(!list.some(u=>u.id===id))id=list.find(u=>next.has(u.id))?.id||list[0]?.id||null;loadDraft(id);status(w?'Sequences loaded. Some materials or estimates need review.':'',w?'warn':'');
 }catch(err){if(!active||token!==epoch)return;const msg=errorText(err);loaded=false;status('Could not load Unit Planning. If this is the first launch, run SETUP_UNIT_PLANNING.sql in your existing Supabase SQL Editor, then select Refresh.\n'+msg,'error');}
 finally{if(active&&token===epoch){busy=false;render();}}
}
async function commit(document,overrides,revision,importing=false){
 const token=++epoch;busy=true;status(importing?'Saving imported sequence…':'Saving lesson changes…');render();
 try{const r=await cloud.save(document,overrides,revision);if(!active||token!==epoch)return false;applySaved(r);closeDialog();status(importing?'Sequence imported successfully.':'Changes saved.');return true;}
 catch(err){if(!active||token!==epoch)return false;status('No changes were confirmed: '+errorText(err),'error');if($('dialog').open)errorIn($('dialogBody'),'Could not save: '+errorText(err));return false;}
 finally{if(active&&token===epoch){busy=false;render();}}
}
async function saveDraft(){if(!draft||!dirty||busy||checking())return;const check=core.assess(draft,true);if(check.errors.length){status(check.errors.join('\n'),'error');return;}if(check.warnings.some(w=>w.includes('marked To create'))&&!confirm('A task marked ready has no recognized resource and will be set to To create. Continue?'))return;
 const r=rowFor(draft.unit.id);await commit(check.document,manual,r?.revision);}
async function importFile(file){
 if(!active||busy||checking()||!loaded)return;if(!file)return;if(file.size>2*1024*1024){status('Please choose one JSON unit file smaller than 2 MB.','error');return;}
 if(!discardOK())return;
 let input;try{input=JSON.parse(await file.text());}catch(err){status('Could not read JSON: '+errorText(err),'error');return;}if(!active)return;
 const checked=core.assess(input,true);if(checked.errors.length){const d=openDialog('Import could not be validated');d.body.append(e('p','hint','No data has been changed.'),e('pre','status error',checked.errors.join('\n')));d.foot.append(btn('Close',closeDialog));return;}
 const doc=checked.document,u=doc.unit,old=rowFor(u.id);
 if(old&&doc.schemaVersion<old.content.schemaVersion){status('This unit already uses Schema v'+old.content.schemaVersion+'. Import a sequence of the same or a newer schema version; the existing content and checklist have been retained.','warn');return;}
 if(old&&doc.schemaVersion===3&&old.content.schemaVersion<3){
  const oldUnit=old.content.unit,nowSections=new Set(u.sections.map(s=>s.id)),nowLessons=new Set(core.lessons(u).map(l=>l.id)),nowItems=new Set(u.sections.flatMap(s=>s.sectionOverview.checklist.map(c=>c.id)));
  const missing=[...oldUnit.sections.map(s=>s.id).filter(id=>!nowSections.has(id)),...core.lessons(oldUnit).map(l=>l.id).filter(id=>!nowLessons.has(id)),...oldUnit.sections.flatMap(s=>(s.sectionOverview?.checklist||[]).map(c=>c.id)).filter(id=>!nowItems.has(id))];
  if(missing.length){const d=openDialog('Schema upgrade requires stable IDs');d.body.append(e('p','hint','No data has been changed. Keep existing section, lesson and checklist item IDs in the v3 file.'),e('pre','status error',missing.join('\n')));d.foot.append(btn('Close',closeDialog));return;}
 }

 if(old&&core.stableStringify(old.content)===core.stableStringify(doc)){selectUnit(u.id,u.grade);status('This exact sequence is already saved. No duplicate was created.');return;}
 const d=openDialog(old?'Review sequence update':'Review new sequence');
 d.body.append(e('h3','','Klasse '+u.grade+' · '+u.textbook+' · Unit '+u.number+' — '+u.title),e('p','hint',u.plannedLessons+' lessons · '+u.sections.length+' sections · Schema v'+doc.schemaVersion+(doc.schemaVersion>=2?' · '+u.sections.reduce((n,s)=>n+s.sectionOverview.checklist.length,0)+' checklist items':'')),distribution(u.sections.map(s=>[s.title,s.lessons.length]),u.plannedLessons));
 const review=e('div');d.body.append(review);let keep=null;
 if(doc.schemaVersion>=2&&!groupsReady)d.body.append(e('p','status warn','Teaching group storage is not available. Run UPDATE_TEACHING_GROUPS.sql in Supabase and refresh before using group checklists.'));
 if(old){if(doc.schemaVersion>=2)d.body.append(e('p','hint','Individual group checklist marks are retained separately by item ID. New items begin unchecked.'));keep=inp('','checkbox');keep.checked=true;const label=e('label','inline');label.append(keep,document.createTextNode('Preserve manual material links and completed material tasks'));d.body.append(label);const prev=new Set(core.lessons(old.content.unit).map(l=>l.id)),now=new Set(core.lessons(u).map(l=>l.id));d.body.append(e('p','hint',[...prev].filter(id=>!now.has(id)).length+' removed lesson IDs · '+[...now].filter(id=>!prev.has(id)).length+' new lesson IDs. Existing lesson text and order will be replaced by the imported version.'));if(doc.schemaVersion>=2){const previousItems=new Set(old.content.unit.sections.flatMap(s=>(s.sectionOverview?.checklist||[]).map(c=>c.id))),nextItems=new Set(u.sections.flatMap(s=>s.sectionOverview.checklist.map(c=>c.id)));d.body.append(e('p','hint',[...previousItems].filter(id=>!nextItems.has(id)).length+' removed checklist IDs · '+[...nextItems].filter(id=>!previousItems.has(id)).length+' new checklist IDs. Existing marks remain attached to their stable IDs.'));}
 d.foot.append(btn('Export previous version',()=>download(old.content,u.id+'-previous.json')));}
 const preview=()=>{const merge=old&&keep?.checked?core.preserve(doc,old.content,old.manual_links):{document:doc,manual:{}};const final=core.assess(merge.document,true);return{...final,manual:merge.manual};};
 const draw=()=>{const final=preview();review.replaceChildren(e('p','hint',(final.stats?.linked||0)+' recognized material links · '+(final.stats?.unresolved||0)+' unrecognized / ambiguous'),...((checked.warnings.length||final.warnings.length)?[warnBox([...new Set([...checked.warnings,...final.warnings])])]:[]));if(final.errors.length)review.append(e('p','status error',final.errors.join('\n')));};
 if(keep)keep.onchange=draw;draw();
 d.foot.append(btn('Cancel',closeDialog),btn(old?'Update sequence':'Import sequence',async()=>{if(busy)return;const final=preview();if(final.errors.length){errorIn(d.body,final.errors.join('\n'));return;}if(old&&core.stableStringify(old.content)===core.stableStringify(final.document)){closeDialog();selectUnit(u.id,u.grade);status('No changes to save.');return;}await commit(final.document,final.manual,old?.revision,true);},'btn primary'));
}
$('dialogClose').onclick=closeDialog;$('pickerClose').onclick=closePicker;
$('showUnits').onclick=()=>setMode('units');$('showTasks').onclick=()=>setMode('tasks');
$('importButton').onclick=()=>$('importFile').click();$('importFile').onchange=()=>{const file=$('importFile').files?.[0];$('importFile').value='';if(file)importFile(file);};
$('exportButton').onclick=()=>{if(draft)download(draft,draft.unit.id+'-sequence.json');};
$('saveButton').onclick=saveDraft;$('refresh').onclick=()=>refresh();
window.addEventListener('beforeunload',event=>{if(dirty||checking()){event.preventDefault();event.returnValue='';}});
window.addEventListener('pageshow',event=>{if(event.persisted)reloadGroupMetadata();});
window.ETS_UNIT_PLANNER={start(s,id){status=s;ownerId=id||'';active=true;loaded=false;busy=false;refresh(true);},clear(){epoch++;checkGeneration++;groupToken++;invalidateProgress();groups=[];groupsReady=false;groupLoading=false;groupError='';legacyCounts.clear();legacyTransfers.clear();selectedGroups.clear();transferPending=false;ownerId='';progressPaint=null;navPaint=null;checkReady=false;checkLoadError='';checkErrors.clear();checkedBySection.clear();pendingChecks.clear();pendingResets.clear();remainingOnly.clear();sectionSelections.clear();sectionViews.clear();responseFilters.clear();checkPaint=null;active=false;loaded=false;busy=false;rows.clear();draft=null;manual={};dirty=false;selected=null;opens.clear();closed.clear();$('content').replaceChildren();$('units').replaceChildren();closeDialog();closePicker();},hasDirty:()=>dirty,hasPendingChecks:checking};
})();
