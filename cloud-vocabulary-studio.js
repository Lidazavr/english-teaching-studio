'use strict';
(()=>{
const URL_ROOT='https://ahkplnpxcjmbrmljnnmk.supabase.co', PUBLIC_KEY='sb_publishable_aM2vPfbaNvZuM-mufQWUGQ_RD2oL7LK', TEACHER_ID='34390abe-a102-4b36-9e4e-5338c5f889b4';
const BUCKET='teaching-media', TABLE='teaching_materials', TYPE='vocabulary_set';
const bookDefaults=['Orange Line 1','Orange Line 2','Orange Line 3','Orange Line 4','Orange Line 5'];
const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
const labels={cards:'Vocabulary cards',picture_quiz:'Picture quiz',recall:'Guess the word',complete:'Complete the sentences',word_list:'Word list'};
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
const btn=(label,cls,fn)=>{const b=el('button','btn '+(cls||''),label);b.type='button';b.onclick=fn;return b;};
const reason=e=>e?.message||String(e);
function assert(result){if(result.error)throw result.error;return result.data;}
let client,session=null,sets=[],pending=null,editing=null,view='loading',busy=false,localURLs=new Map(),player=null,mode='',idx=0,listPage=0,generation=0,loadGeneration=0,packageGeneration=0;
const g=new URLSearchParams(location.search).get('grade');if(['5','6','7','8','9'].includes(g))$('gradeFilter').value=g;
function status(msg='',error=false){$('status').textContent=msg;$('status').hidden=!msg;$('status').classList.toggle('error',error);}
function show(name){view=name;for(const id of ['loading','login','library','importer','player'])$(id).hidden=name!==id;document.body.classList.toggle('player-mode',name==='player');$('logout').hidden=!session||name==='player';}
function lock(flag){busy=flag;for(const id of ['loginButton','logout','refresh','importButton','cancel','packageFile','importSave','previewButton','title','setGrade','sourceType','textbook','edition','textbookPages','vocabularyPages','sourceNote','unit','section','course','description'])$(id).disabled=flag;}
function clearURLs(){for(const url of localURLs.values())URL.revokeObjectURL(url);localURLs.clear();}
function resetImport(){packageGeneration++;clearURLs();pending=null;editing=null;$('metaForm').reset();$('metaForm').hidden=true;$('packageFile').value='';$('wordPreview').replaceChildren();$('activityPreview').replaceChildren();}
function signed(path){return client.storage.from(BUCKET).createSignedUrl(path,3600).then(r=>assert(r).signedUrl);}
function authOK(s){return !!s&&s.user?.id===TEACHER_ID}
function endPlayer(){generation++;player=null;$('stage').replaceChildren();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});}
function signOutView(){loadGeneration++;resetImport();endPlayer();session=null;sets=[];$('setList').replaceChildren();show('login');}
async function setSession(s){if(!authOK(s)){signOutView();if(s)status('This account is not authorized.',true);return;}const same=session?.user.id===s.user.id;session=s;if(same&&view!=='login'&&view!=='loading')return;show('library');await loadSets();}
async function loadSets(){if(!session)return;const gen=++loadGeneration;status('Loading your vocabulary sets…');try{
 const data=assert(await client.from(TABLE).select('id,title,grade,description,content,created_at,updated_at').eq('material_type',TYPE).order('updated_at',{ascending:false}));
 if(gen!==loadGeneration||!session)return;sets=Array.isArray(data)?data:[];renderSets();status();
}catch(e){if(gen===loadGeneration)status('Could not load vocabulary sets: '+reason(e),true);}}
function sourceOf(s){const c=s.content||{},book=String(c.textbook||'').trim();return c.source_type==='extra'?'extra':book&&(c.source_type==='textbook'||!c.source_type)?'textbook':'unassigned';}
function norm(value){return String(value??'').trim().normalize('NFKC').toLocaleLowerCase();}
function sourceKey(s){const type=sourceOf(s);return type==='textbook'?'book:'+norm(s.content.textbook):type;}
function bookName(s){const type=sourceOf(s);return type==='textbook'?s.content.textbook:type==='extra'?'Extra Materials':'Unassigned';}
function sourceRank(s){return sourceOf(s)==='textbook'?0:sourceOf(s)==='extra'?1:2;}
function pageStart(value){const match=String(value||'').match(/\d+/);return match?Number(match[0]):999999;}
function matchSearch(s,query){
 const c=s.content||{},items=Array.isArray(c.items)?c.items:[],hay=norm([s.title,s.description,s.grade,'Klasse '+s.grade,bookName(s),c.textbook,c.edition,c.unit,c.section,c.textbook_pages,c.vocabulary_pages,c.source_note,c.course,...items.flatMap(i=>[i.en,i.de])].filter(Boolean).join(' '));
 return norm(query).split(/\s+/).filter(Boolean).every(token=>hay.includes(token));
}
function setOptions(select,options){
 const previous=select.value||'';select.replaceChildren();
 for(const [value,label] of options){const o=el('option','',label);o.value=value;select.append(o);}
 select.value=options.some(o=>o[0]===previous)?previous:'';
}
function updateLibraryFilters(){
 const gs=$('gradeFilter').value,base=sets.filter(s=>!gs||String(s.grade)===gs),books=new Map();
 for(const s of base)if(sourceOf(s)==='textbook')books.set(sourceKey(s),bookName(s));
 const bs=[...books].sort((a,b)=>collator.compare(a[1],b[1]));
 setOptions($('bookFilter'),[['','All materials'],...bs,['extra','Extra Materials'],['unassigned','Unassigned']]);
 const bk=$('bookFilter').value, units=new Map();
 for(const s of base.filter(s=>!bk||sourceKey(s)===bk)){const unit=String(s.content?.unit||'').trim();if(unit)units.set(norm(unit),unit);}
 setOptions($('unitFilter'),[['','All units'],...[...units].sort((a,b)=>collator.compare(a[1],b[1]))]);
}
function renderSets(){
 updateLibraryFilters();
 const root=$('setList');root.replaceChildren();
 const gs=$('gradeFilter').value,bk=$('bookFilter').value,un=$('unitFilter').value,co=$('courseFilter').value,q=$('librarySearch').value;
 const filtered=sets.filter(s=>(!gs||String(s.grade)===gs)&&(!bk||sourceKey(s)===bk)&&(!un||norm(s.content?.unit)===un)&&(!co||(co==='ALL'?!['GK','EK'].includes(s.content?.course):s.content?.course===co))&&matchSearch(s,q));
 filtered.sort((a,b)=>Number(a.grade)-Number(b.grade)||sourceRank(a)-sourceRank(b)||collator.compare(bookName(a),bookName(b))||collator.compare(a.content?.unit||'\uffff',b.content?.unit||'\uffff')||collator.compare(a.content?.section||'\uffff',b.content?.section||'\uffff')||pageStart(a.content?.textbook_pages)-pageStart(b.content?.textbook_pages)||collator.compare(a.title||'',b.title||''));
 $('filterCount').textContent=filtered.length+' '+(filtered.length===1?'set':'sets')+(filtered.length!==sets.length?' · '+sets.length+' total':'');
 if(!filtered.length){root.append(el('div','empty',sets.length?'No vocabulary sets match these filters.':'No imported vocabulary sets yet. Select Import Material to add one.'));return;}
 const groups=new Map();
 for(const s of filtered){
  const c=s.content||{},items=Array.isArray(c.items)?c.items:[],key=JSON.stringify([s.grade,sourceKey(s),norm(c.unit)]);
  let grid=groups.get(key);
  if(!grid){
   const group=el('section','book-group'),head=el('div','group-header');
   head.append(el('h2','', 'Klasse '+(s.grade||'—')+' · '+bookName(s)));
   if(c.unit)head.append(el('p','',c.unit));
   grid=el('div','list');group.append(head,grid);root.append(group);groups.set(key,grid);
  }
  const card=el('article','panel set'),first=items.find(i=>i.image_path);
  if(first){const img=el('img','set-cover');img.alt='';img.loading='lazy';img.hidden=true;card.append(img);signed(first.image_path).then(url=>{if(img.isConnected&&session){img.src=url;img.hidden=false;}}).catch(()=>{});}
  card.append(el('h3','',s.title));
  const info=el('div','source-info');
  function line(label,value){if(!value)return;const p=el('p');p.append(el('strong','',label+': '),el('span','',value));info.append(p);}
  line('Section',c.section);if(sourceOf(s)==='textbook'){line('Edition',c.edition);line('Textbook pp.',c.textbook_pages);line('Vocabulary pp.',c.vocabulary_pages);}else if(sourceOf(s)==='extra')line('Source',c.source_note);
  line('Course',c.course==='ALL'?'All courses':c.course);
  if(info.children.length)card.append(info);
  card.append(el('p','muted',items.length+' words · '+(c.activities||[]).length+' activities'));
  if(s.description)card.append(el('p','muted set-description',s.description));
  const actions=el('div','actions');actions.append(btn('Open','primary',()=>openSaved(s)),btn('Edit details','',()=>openEdit(s)),btn('Delete','danger',()=>deleteSet(s)));card.append(actions);grid.append(card);
 }
}
function refreshSuggestions(){
 const known=new Map(bookDefaults.map(b=>[norm(b),b]));
 for(const s of sets)if(sourceOf(s)==='textbook'&&!known.has(norm(bookName(s))))known.set(norm(bookName(s)),bookName(s));
 const options=[...known.values()].sort((a,b)=>collator.compare(a,b));$('bookSuggestions').replaceChildren();for(const name of options){const o=el('option');o.value=name;$('bookSuggestions').append(o);}
 const book=norm($('textbook').value),grade=$('setGrade').value,source=$('sourceType').value;
 const units=[...new Set(sets.filter(s=>String(s.grade)===grade&&(source==='textbook'?sourceOf(s)==='textbook'&&norm(bookName(s))===book:sourceOf(s)===source)).map(s=>s.content?.unit).filter(Boolean))].sort((a,b)=>collator.compare(a,b));
 $('unitSuggestions').replaceChildren();for(const unit of units){const o=el('option');o.value=unit;$('unitSuggestions').append(o);}
}
function syncSource(){const type=$('sourceType').value;$('bookFields').hidden=type!=='textbook';$('extraFields').hidden=type!=='extra';$('textbook').required=type==='textbook';refreshSuggestions();}
function resetLibraryFilters(){for(const id of ['bookFilter','unitFilter','courseFilter','librarySearch'])$(id).value='';}
function openImporter(){if(busy||!session)return;resetImport();status();$('importHeading').textContent='Import Material';$('choosePackage').hidden=false;$('importSave').textContent='Import to my library';show('importer');window.scrollTo(0,0);}
function fillMeta(m){
 $('title').value=m.title;$('setGrade').value=String(m.grade);$('unit').value=m.unit||'';$('description').value=m.description||'';
 $('sourceType').value=m.source_type|| (m.textbook?'textbook':'unassigned');$('textbook').value=m.textbook||'';$('edition').value=m.edition||'';$('section').value=m.section||'';$('textbookPages').value=m.textbook_pages||'';$('vocabularyPages').value=m.vocabulary_pages||'';$('sourceNote').value=m.source_note||'';$('course').value=['GK','EK','ALL'].includes(m.course)?m.course:'';syncSource();
 $('packageInfo').textContent=m.items.length+' words · '+m.activities.length+' activities';
 $('activityPreview').replaceChildren();for(const a of m.activities)$('activityPreview').append(el('span','ok','✓ '+labels[a]));
 $('wordPreview').replaceChildren();m.items.forEach((item,i)=>{const row=el('div','preview-row');const picture=el('span','',String(i+1));
  if(item.image&&localURLs.has(item.image)){const img=el('img');img.src=localURLs.get(item.image);img.alt='';row.append(img);}
  else if(item.image_path){const img=el('img');img.alt='';row.append(img);signed(item.image_path).then(url=>{if(img.isConnected&&session)img.src=url;}).catch(()=>{});}
  else row.append(picture);row.append(el('span','',item.en),el('span','muted',item.de));$('wordPreview').append(row);
 });$('metaForm').hidden=false;
}
async function selectPackage(){
 const file=$('packageFile').files[0];if(!file)return;
 const gen=++packageGeneration;clearURLs();pending=null;$('metaForm').hidden=true;lock(true);status('Checking the package…');
 try{if(file.size>25*1024*1024)throw new Error('Choose a package smaller than 25 MB.');const data=await window.ETSPackage.readPackage(file);if(gen!==packageGeneration||!session)return;
 pending=data;for(const [name,media] of data.media)localURLs.set(name,URL.createObjectURL(new Blob([media.bytes],{type:media.mime})));fillMeta(data.manifest);status('Package checked. Nothing has been uploaded yet.');
 }catch(e){if(gen===packageGeneration){status('Import not possible: '+reason(e),true);$('packageFile').value='';}}finally{lock(false);}
}
function openEdit(s){if(busy||!session)return;resetImport();editing=s;const c=s.content||{};if(!Array.isArray(c.items)||!Array.isArray(c.activities)){status('This set cannot be edited in this version.',true);return;}
 $('importHeading').textContent='Edit vocabulary set';$('choosePackage').hidden=true;$('importSave').textContent='Save details';fillMeta({...c,title:s.title,grade:s.grade,description:s.description});status();show('importer');window.scrollTo(0,0);}
function meta(){const title=$('title').value.trim(),grade=Number($('setGrade').value);if(!title||!Number.isInteger(grade)||grade<5||grade>9)throw new Error('Enter a title and select a class.');
 const source=window.ETSPackage.sourceMetadata({source_type:$('sourceType').value,textbook:$('textbook').value,edition:$('edition').value,unit:$('unit').value,section:$('section').value,textbook_pages:$('textbookPages').value,vocabulary_pages:$('vocabularyPages').value,course:$('course').value,source_note:$('sourceNote').value});
 return {title,grade,description:$('description').value.trim(),...source};
}
function backLibrary(){if(busy)return;endPlayer();resetImport();status();show('library');renderSets();window.scrollTo(0,0);}
async function removePaths(paths){const clean=[...new Set(paths.filter(Boolean))];if(clean.length)assert(await client.storage.from(BUCKET).remove(clean));}
async function saveImport(e){
 e.preventDefault();if(busy||!session||(!pending&&!editing))return;
 let uploaded=[],metadataAttempted=false,committed=false,metaData;const wasEditing=!!editing;
 try{metaData=meta();}catch(e){status(reason(e),true);return;}
 if(!editing&&sets.some(s=>s.title===metaData.title&&s.grade===metaData.grade)&&!confirm('A set with this title already exists in this class. Import a second copy?'))return;
 lock(true);
 try{
  if(editing){status('Saving set details…');const content={...editing.content,...window.ETSPackage.sourceMetadata(metaData)};const row={title:metaData.title,grade:metaData.grade,description:metaData.description,content,updated_at:new Date().toISOString()};
   metadataAttempted=true;assert(await client.from(TABLE).update(row).eq('id',editing.id).select('id').single());committed=true;
  }else{
   const {manifest,media}=pending,paths=new Map();let n=0;
   for(const [name,m] of media){status('Uploading illustration '+(++n)+' of '+media.size+'…');const path=session.user.id+'/vocab-'+crypto.randomUUID()+'.'+(m.mime==='image/jpeg'?'jpg':m.mime==='image/png'?'png':'webp');
    assert(await client.storage.from(BUCKET).upload(path,new Blob([m.bytes],{type:m.mime}),{upsert:false,cacheControl:'3600',contentType:m.mime}));uploaded.push(path);paths.set(name,path);}
   const items=manifest.items.map(({image,...rest})=>({...rest,image_path:image?paths.get(image):''}));
   const content={schema_version:1,...window.ETSPackage.sourceMetadata(metaData),activities:manifest.activities,items};
   const row={title:metaData.title,grade:metaData.grade,description:metaData.description,material_type:TYPE,content,owner_id:session.user.id,updated_at:new Date().toISOString()};
   status('Saving vocabulary set…');metadataAttempted=true;assert(await client.from(TABLE).insert(row).select('id').single());committed=true;
  }
  $('gradeFilter').value=String(metaData.grade);resetLibraryFilters();resetImport();show('library');await loadSets();if($('status').hidden)status(wasEditing?'Details saved.':'Vocabulary set saved in your library.');
 }catch(e){let extra='';if(!committed&&!metadataAttempted)try{await removePaths(uploaded);}catch{extra=' Some unused illustrations may remain in Storage.';}else if(!committed&&metadataAttempted)extra=' Refresh the library before retrying; the save may have reached the server.';status('Could not save: '+reason(e)+extra,true);}finally{lock(false);}
}
async function deleteSet(s){if(busy||!session||!confirm('Delete “'+s.title+'” and its illustrations? This cannot be undone.'))return;lock(true);status('Deleting set…');try{assert(await client.from(TABLE).delete().eq('id',s.id).select('id').single());let warning='';try{await removePaths((s.content?.items||[]).map(i=>i.image_path));}catch{warning='Set removed, but some media could not be removed from Storage.';}await loadSets();if($('status').hidden)status(warning||'Set deleted.',!!warning);}catch(e){status('Could not delete: '+reason(e),true);}finally{lock(false);}}
function openSaved(s){const c=s.content||{};if(!Array.isArray(c.items)||!c.items.length)return status('The set contains no vocabulary.',true);startPlayer({title:s.title,items:c.items,activities:c.activities,preview:false,returnTo:'library'});}
function preview(){if(busy)return;let m;try{m=meta()}catch(e){return status(reason(e),true)}
 const c=editing?editing.content:pending?.manifest;if(!c)return;
 startPlayer({title:m.title,items:c.items,activities:c.activities,preview:!editing,returnTo:'importer'});
}
function validModes(p){return (Array.isArray(p.activities)?p.activities:[]).filter(m=>labels[m]&&(m!=='picture_quiz'||p.items.some(i=>i.image||i.image_path))&&(m!=='complete'||p.items.some(i=>i.cloze)));}
function startPlayer(p){player=p;mode=validModes(p)[0]||'word_list';idx=listPage=0;$('playerTitle').textContent=p.title;status();show('player');renderPlayer();window.scrollTo(0,0);}
function options(item,all,index){const wrong=[...(item.options||[]),...all.map(x=>x.en)].filter(x=>x&&x!==item.en);const unique=[...new Set(wrong)].slice(0,2);const opts=[...unique];opts.splice(index%(opts.length+1),0,item.en);return opts;}
function activeItems(){return mode==='picture_quiz'?player.items.filter(i=>i.image||i.image_path):mode==='complete'?player.items.filter(i=>i.cloze):player.items;}
function renderPlayer(){
 if(!player)return;const token=++generation;const all=activeItems(),modes=validModes(player);$('modebar').replaceChildren();for(const m of modes){const b=btn(labels[m],'',()=>{mode=m;idx=listPage=0;renderPlayer();});b.setAttribute('aria-pressed',String(m===mode));$('modebar').append(b);}
 const stage=$('stage');stage.replaceChildren();stage.classList.toggle('stage-list',mode==='word_list');
 if(mode==='word_list'){
  const pageSize=16,pages=Math.ceil(all.length/pageSize);listPage=Math.min(listPage,pages-1);const grid=el('div','word-list');
  for(const item of all.slice(listPage*pageSize,(listPage+1)*pageSize)){const row=el('div','listword');row.append(el('strong','',item.en),el('span','',item.de));grid.append(row);}
  stage.append(grid);$('counter').textContent=(listPage+1)+' / '+pages;$('prev').disabled=listPage===0;$('next').disabled=listPage>=pages-1;return;
 }
 if(!all.length){stage.append(el('p','muted','No words for this activity.'));$('counter').textContent='0';$('prev').disabled=$('next').disabled=true;return;}
 idx=Math.max(0,Math.min(idx,all.length-1));const item=all[idx],wrap=el('div','stage-content');stage.append(wrap);
 $('counter').textContent=(idx+1)+' / '+all.length;$('prev').disabled=idx===0;$('next').disabled=idx>=all.length-1;
 function picture(){
  if(!item.image&&!item.image_path)return;
  const image=el('img','picture');image.alt='';wrap.append(image);
  if(player.preview&&localURLs.has(item.image))image.src=localURLs.get(item.image);else if(item.image_path)signed(item.image_path).then(url=>{if(token===generation&&image.isConnected)image.src=url;}).catch(()=>{if(token===generation){image.remove();wrap.prepend(el('p','muted','Illustration could not load.'));}});
 }
 function reveal(text,label='Show German'){const tr=el('div','translation',text);tr.hidden=true;const b=btn(label,'reveal',()=>{tr.hidden=!tr.hidden;b.textContent=tr.hidden?label:'Hide answer';b.setAttribute('aria-expanded',String(!tr.hidden));});b.setAttribute('aria-expanded','false');wrap.append(b,tr);}
 if(mode==='cards'){picture();wrap.append(el('div','word',item.en));if(item.example)wrap.append(el('div','example',item.example));reveal(item.de);return;}
 if(mode==='recall'){picture();wrap.append(el('div','word',item.de));reveal(item.en,'Show English');return;}
 if(mode==='picture_quiz'){picture();wrap.append(el('div','example','Which word matches the picture?'));}
 else if(mode==='complete')wrap.append(el('div','word',item.cloze));
 const choices=el('div','option-list'),answer=el('div','translation',item.de);answer.hidden=true;
 const showTranslation=btn('Show German','reveal',()=>{answer.hidden=!answer.hidden;showTranslation.textContent=answer.hidden?'Show German':'Hide German';});showTranslation.hidden=true;
 for(const value of options(item,player.items,idx)){const b=btn(value,'option',()=>{if(value===item.en){for(const other of choices.children){other.disabled=true;other.classList.toggle('correct',other===b);}showTranslation.hidden=false;}else{b.classList.add('incorrect');b.disabled=true;}});choices.append(b);}
 wrap.append(choices,showTranslation,answer);
}
function advance(delta){if(!player)return;if(mode==='word_list'){listPage+=delta;}else idx+=delta;renderPlayer();}
function backPlayer(){const target=player?.returnTo||'library';endPlayer();show(target);status();if(target==='library')renderSets();window.scrollTo(0,0);}
$('importButton').onclick=openImporter;$('packageFile').onchange=selectPackage;$('cancel').onclick=backLibrary;$('previewButton').onclick=preview;$('metaForm').addEventListener('submit',saveImport);$('gradeFilter').onchange=()=>{$('bookFilter').value='';$('unitFilter').value='';renderSets();};$('bookFilter').onchange=()=>{$('unitFilter').value='';renderSets();};$('unitFilter').onchange=renderSets;$('courseFilter').onchange=renderSets;$('librarySearch').oninput=renderSets;$('clearFilters').onclick=()=>{resetLibraryFilters();renderSets();};$('sourceType').onchange=syncSource;$('textbook').oninput=refreshSuggestions;$('setGrade').onchange=refreshSuggestions;$('refresh').onclick=loadSets;$('prev').onclick=()=>advance(-1);$('next').onclick=()=>advance(1);$('backPlayer').onclick=backPlayer;
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else status('Full screen is not supported on this device.',true);}catch{status('Unable to enter full screen.',true);}};
document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Exit full screen':'Full screen';});
document.addEventListener('keydown',e=>{if(view!=='player'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;if(e.key==='ArrowRight'&&!$('next').disabled){e.preventDefault();advance(1);}else if(e.key==='ArrowLeft'&&!$('prev').disabled){e.preventDefault();advance(-1);}});
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();if(!client||busy)return;lock(true);status('Signing in…');try{const data=assert(await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value}));$('password').value='';if(!authOK(data.session)){await client.auth.signOut({scope:'local'});throw new Error('This account is not authorized.');}await setSession(data.session);}catch(err){status('Sign-in failed: '+reason(err),true);}finally{lock(false);}});
$('logout').onclick=async()=>{if(!client||busy)return;lock(true);try{assert(await client.auth.signOut({scope:'local'}));signOutView();status('Signed out.');}catch(e){status('Could not sign out: '+reason(e),true);}finally{lock(false);}};
async function start(){if(!window.supabase?.createClient||!window.ETSPackage){show('login');$('loginButton').disabled=true;status('The cloud connection library could not load. Check your internet connection and reload.',true);return;}
 client=window.supabase.createClient(URL_ROOT,PUBLIC_KEY);
 try{const data=assert(await client.auth.getSession());await setSession(data.session);}catch(e){show('login');status('Could not check your account: '+reason(e),true);}
 client.auth.onAuthStateChange((event,s)=>{if(event==='SIGNED_OUT'){signOutView();return;}if(event==='TOKEN_REFRESHED'&&authOK(s)){session=s;return;}if(event==='SIGNED_IN'&&!busy)setTimeout(()=>setSession(s),0);});
}
start();
})();
