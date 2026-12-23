'use strict';
(() => {
const $=id=>document.getElementById(id), data=window.ETS_MATERIAL_CATALOG||{books:[]}, matcher=window.ETS_CATALOG_MATCHER, folderMemory=window.ETS_FOLDER_MEMORY;
const el=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;};
const button=(txt,fn,cls='btn')=>{const b=el('button',cls,txt);b.type='button';b.onclick=fn;return b;};
const sort=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
const norm=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[–—−]/g,'-').replace(/[’‘]/g,"'");
const nameOf=p=>p.split('/').pop(), folderOf=p=>p.split('/').slice(0,-1).join(' / '), displayPath=p=>p.replaceAll('/','\\');
const fileKind=f=>f.category.replace(/^\d+\. /,'');
const linksLabel=p=>p.replace(/\.html$/,'').replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase());
const safeLink=p=>/^[\w-]+\.html$/.test(p)&&p!=='material-catalog.html';
const requested=Number(new URLSearchParams(location.search).get('grade'));let grade=[5,6,7,8,9].includes(requested)?requested:5, book=null, handle=null, files=null, connectedGrade=null, noticeTimer, previewURL=null, selectedPath='', generation=0, pendingConnect=false;
let scope=null,matchPlan=null,scanPromise=null,scanVersion=0,scanInfo='';
let permissionState='none', memoryState='none', folderAction=0, restoring=true;
const categories=['01. Preps','02. Images','03. Worksheets','04. Audio and Video'];
const VIEW_KEY='ets-catalog-view-v1';
let viewMode='list';
try{if(localStorage.getItem(VIEW_KEY)==='cards')viewMode='cards';}catch{}
function setView(mode){viewMode=mode==='cards'?'cards':'list';try{localStorage.setItem(VIEW_KEY,viewMode);}catch{}render();}
function updateViewControls(){$('viewList').setAttribute('aria-pressed',String(viewMode==='list'));$('viewCards').setAttribute('aria-pressed',String(viewMode==='cards'));}

function option(value,label){const o=el('option','',label);o.value=value;return o;}
function showMessage(msg){$('notice').textContent=msg;$('notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,3500);}
async function copyPath(path){const v=displayPath(path);try{await navigator.clipboard.writeText(v);showMessage('Path copied.');}catch{const t=el('textarea');t.value=v;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();const ok=document.execCommand('copy');t.remove();showMessage(ok?'Path copied.':'Copy unavailable. The path is displayed in the catalogue.');}}
function setOptions(select, list){const prev=select.value;select.replaceChildren(...list.map(([v,t])=>option(v,t)));if(list.some(([v])=>String(v)===prev))select.value=prev;}
async function disconnect(){folderAction++;restoring=false;invalidateScan();clearIndex();generation++;handle=null;files=null;connectedGrade=null;permissionState='none';memoryState='none';$('folderInput').value='';updateConnection();try{await folderMemory?.forget();}catch{showMessage('Disconnected, but the saved folder could not be removed from browser storage.');}}
function rootName(){return handle?.name||files?.name||'';}
function updateConnection(){
 const selected=!!(handle||files),ready=!!files||!!handle&&permissionState==='granted';
 $('connect').textContent=selected?'Change folder':'Choose folder';$('connect').disabled=restoring||pendingConnect;
 $('allowFolder').hidden=!handle||ready||restoring;$('allowFolder').disabled=pendingConnect;
 $('disconnect').hidden=!selected;$('scanFiles').hidden=!ready||!book;$('scanFiles').disabled=!!scanPromise;
 $('diskstate').classList.toggle('ready',ready);
 if(restoring&&!selected)$('diskstate').textContent='Checking for a saved folder…';
 else if(ready)$('diskstate').textContent=`Connected: ${rootName()}. ${memoryState==='saved'?'Folder remembered in this browser. ':memoryState==='unavailable'?'Folder cannot be remembered in this browser. ':''}Access is read-only.`;
 else if(handle)$('diskstate').textContent=`Saved folder: ${rootName()}. Allow read access to reconnect.`;
 else $('diskstate').textContent='No folder connected. You can still search and copy file paths.';
 $('scanStatus').textContent=selected?scanInfo:'';if(!ready||!book)$('scopePanel').hidden=true;
}
function adoptHandle(h,state,stored){
 invalidateScan();clearIndex();generation++;handle=h;files=null;connectedGrade=grade;permissionState=state;memoryState=stored;updateConnection();
}
async function rememberHandle(h,token){
 try{if(!folderMemory)throw new Error('Folder memory unavailable');await folderMemory.save(h);if(token===folderAction&&handle===h){memoryState='saved';updateConnection();}}
 catch{if(token===folderAction&&handle===h){memoryState='unavailable';updateConnection();showMessage('Folder connected, but this browser could not remember it for next time.');}}
}
async function restoreFolder(){
 const token=folderAction;
 try{
  const h=await folderMemory?.get();if(token!==folderAction)return;
  if(!h||h.kind!=='directory')return;
  const state=typeof h.queryPermission==='function'?await h.queryPermission({mode:'read'}):'prompt';
  if(token!==folderAction)return;
  adoptHandle(h,state,'saved');
 }catch{if(token===folderAction)memoryState='unavailable';}
 finally{if(token===folderAction){restoring=false;updateConnection();if(isReady()&&book)scanForGrade();}}
}
async function allowSavedFolder(){
 if(!handle||pendingConnect)return false;
 const h=handle,token=folderAction;pendingConnect=true;updateConnection();
 try{
  // Called directly from a click, while the browser still grants user activation.
  const state=typeof h.requestPermission==='function'?await h.requestPermission({mode:'read'}):'granted';
  if(token!==folderAction||handle!==h)return false;
  permissionState=state;updateConnection();
  if(state!=='granted'){showMessage('Read access was not granted. You can allow access later or change folder.');return false;}
  invalidateScan();clearIndex();connectedGrade=grade;updateConnection();if(book)await scanForGrade();return true;
 }catch(e){if(token===folderAction&&handle===h){permissionState='prompt';updateConnection();showMessage('Could not reconnect. Check the browser permission or change folder.');}return false;}
 finally{pendingConnect=false;updateConnection();}
}
function changeGrade(n){const gradeChanged=n!==grade;if(gradeChanged){invalidateScan();generation++;grade=n;connectedGrade=(handle||files)?grade:null;}book=data.books.find(b=>b.grade===grade)||null;const u=new URL(location.href);u.searchParams.set('grade',grade);if(gradeChanged)u.searchParams.delete('material');history.replaceState(null,'',u);$('home').href='index.html#'+grade;$('bookline').textContent=(book?.textbook||'Class catalogue')+' · Klasse '+grade;$('grades').replaceChildren(...[5,6,7,8,9].map(g=>{const b=button('Klasse '+g,()=>changeGrade(g),'grade');b.setAttribute('aria-pressed',String(g===grade));return b;}));$('unit').value='';$('section').value='';$('category').value='';$('search').value='';setOptions($('unit'),[['','All units'],...(book?.units||[]).map(u=>[u.number,(u.number===0?u.title:`Unit ${u.number} · ${u.title}`)])]);updateSections();updateConnection();render();if(book&&isReady())scanForGrade();}
function updateSections(){const selected=$('unit').value,all=book?.units||[];const ss=selected===''?[...new Map(all.flatMap(u=>u.sections).map(s=>[s.name,s])).values()].sort((a,b)=>sort.compare(a.name,b.name)):(all.find(u=>u.number===Number(selected))?.sections||[]);setOptions($('section'),[['','All sections'],...ss.map(s=>[s.name,s.name])]);}
function fileCategoryMatch(c,cat){return !cat||(cat==='Online'?c.links.length:c.files.some(f=>f.category===cat));}
function match(c){const unit=$('unit').value,sect=$('section').value,cat=$('category').value;const u=book.units.find(u=>u.number===c.unit);const hay=norm([book.textbook,c.title,c.description,c.textbookReference,c.section,'Unit '+c.unit,u?.title,c.number,...c.tags,...c.files.map(f=>f.path)].join(' '));const q=norm($('search').value).split(/\s+/).filter(Boolean);return (!unit||c.unit===Number(unit))&&(!sect||c.section===sect)&&fileCategoryMatch(c,cat)&&q.every(t=>hay.includes(t));}
// Keep compact mode as a projection of the same catalogue data and open handler.
function compactItems(cards){const filter=$('category').value, groups=new Map();
for(const c of cards){
 if(filter!=='Online')for(const f of c.files){if(filter&&f.category!==filter)continue;if(!groups.has(f.category))groups.set(f.category,new Map());groups.get(f.category).set(f.path,{file:f,optional:c.optional||f.optional});}
 if((!filter||filter==='Online')&&c.links?.length)for(const link of c.links.filter(safeLink)){if(!groups.has('Online'))groups.set('Online',new Map());groups.get('Online').set(link,{link});}
}
return [...groups.entries()].sort((a,b)=>{const ia=categories.indexOf(a[0]),ib=categories.indexOf(b[0]);return (ia<0?100:ia)-(ib<0?100:ib)||sort.compare(a[0],b[0]);}).map(([category,rows])=>({category,rows:[...rows.values()].sort((a,b)=>sort.compare(a.file?nameOf(a.file.path):linksLabel(a.link),b.file?nameOf(b.file.path):linksLabel(b.link)))}));}
function compactCount(groups){return groups.reduce((counts,g)=>{counts[g.category==='Online'?'online':'files']+=g.rows.length;return counts;},{files:0,online:0});}
function countLabel({files,online}){const parts=[];if(files)parts.push(files+' '+(files===1?'file':'files'));if(online)parts.push(online+' online');return parts.join(' · ')||'0 files';}
function renderCompact(groups){const wrap=el('div','listGroups');
for(const group of groups){const section=el('div','listGroup'),heading=el('h4','listGroupTitle',group.category==='Online'?'Online materials':group.category.replace(/^\d+\. /,''));heading.append(el('span','',String(group.rows.length)));const list=el('ul','compactList');
for(const item of group.rows){const row=el('li','compactRow');if(item.file){const f=item.file,full=nameOf(f.path),dot=full.lastIndexOf('.'),stem=dot>0?full.slice(0,dot):full,format=dot>0?full.slice(dot+1).toUpperCase():'FILE';const open=button('',()=>preview(f.path),'compactOpen');open.title=full;open.setAttribute('aria-label','Open '+full);const icon=el('span','compactIcon','▤');icon.setAttribute('aria-hidden','true');const title=el('span','compactName',stem);if(item.optional)title.append(el('span','listOptional','Optional'));open.append(icon,title,el('span','compactFormat',format));const copy=button('Copy',()=>copyPath(actualPath(f.path)),'compactCopy');copy.title='Copy file path';copy.setAttribute('aria-label','Copy path for '+full);row.append(open,copy);}else{const a=el('a','compactOpen compactOnline');a.href=item.link;const icon=el('span','compactIcon','↗');icon.setAttribute('aria-hidden','true');a.append(icon,el('span','compactName',linksLabel(item.link)),el('span','compactFormat','WEB'));row.append(a);}list.append(row);}
section.append(heading,list);wrap.append(section);}return wrap;}
function render(){const root=$('results');root.replaceChildren();updateViewControls();if(!book){$('resultCount').textContent=viewMode==='list'?'0 files':'0 entries';$('catalogCount').textContent='';root.append(empty('No catalogue entries yet','Materials for this class will appear when its catalogue is added.'));return;}
const list=book.cards.filter(match);let resultsCount={files:0,online:0};$('resultCount').textContent=viewMode==='cards'?list.length+' '+(list.length===1?'entry':'entries'):'0 files';$('catalogCount').textContent=`${book.worksheetCount} worksheet sets · ${book.auxiliaryCount} supporting files`;
if(!list.length){root.append(empty('No matching materials','Try a different search or clear the filters.'));return;}
for(const u of book.units){const uc=list.filter(c=>c.unit===u.number);if(!uc.length)continue;const unit=el('section','unit'),head=el('div','unitTitle'),unitCount={files:0,online:0},count=el('span');head.append(el('h2','',(u.number===0?u.title:`Unit ${u.number} · ${u.title}`)),count);unit.append(head);
for(const s of u.sections){const items=uc.filter(c=>c.section===s.name).sort((a,b)=>(a.number??1000)-(b.number??1000)||sort.compare(a.title,b.title));if(!items.length)continue;const sec=el('section','section'),sh=el('h3','sectionHead',s.name);if(s.pages)sh.append(el('small','',`SB pp. ${s.pages}`));if(viewMode==='list'){const groups=compactItems(items);if(!groups.length)continue;const totals=compactCount(groups);unitCount.files+=totals.files;unitCount.online+=totals.online;sec.append(sh,renderCompact(groups));}else{const grid=el('div','cards');for(const c of items)grid.append(renderCard(c));sec.append(sh,grid);}unit.append(sec);}
if(unit.children.length>1){count.textContent=viewMode==='list'?countLabel(unitCount):`${uc.length} ${uc.length===1?'entry':'entries'}`;resultsCount.files+=unitCount.files;resultsCount.online+=unitCount.online;root.append(unit);}}
if(viewMode==='list')$('resultCount').textContent=countLabel(resultsCount);
if(!root.children.length)root.append(empty('No matching materials','Try a different search or clear the filters.'));}
function empty(title,desc){const e=el('div','empty');e.append(el('h2','',title),el('p','',desc));return e;}
function renderCard(c){const card=el('article','entry');card.dataset.id=c.id;const top=el('div','entryTop'),wrap=el('div');const types=c.files.length?[...new Set(c.files.map(fileKind))]:['Online material'];wrap.append(el('div','type',types.join(' · ')),el('h3','',c.title));top.append(wrap);if(c.number)top.append(el('span','number',String(c.number).padStart(2,'0')));card.append(top);
if(c.description)card.append(el('p','hint',c.description));if(c.textbookReference)card.append(el('p','hint',c.textbookReference));if(c.tags.length){const tags=el('div','tags');for(const t of c.tags)tags.append(el('span','tag',t));card.append(tags);}if(c.optional)card.append(el('p','optional','Optional textbook extract · file may not be in the local folder.'));
if(c.files.length){const pri=c.files.find(f=>f.category==='03. Worksheets')||c.files[0];const path=el('p','path',folderOf(pri.path));card.append(path);const actions=el('div','entryActions');actions.append(button('Preview',()=>preview(pri.path)),button('Copy folder',()=>copyPath(actualPath(pri.path).split('/').slice(0,-1).join('/'))));card.append(actions);
const details=el('details');const sum=el('summary','',`${c.files.length} ${c.files.length===1?'file':'files'}`);details.append(sum);const fl=el('div','fileList');for(const f of c.files){const row=el('div','fileRow'),title=el('div','fileName',nameOf(f.path));title.append(el('small','',fileKind(f)+(f.role==='key'?' · Answer key':'')));const a=el('div','fileActions');a.append(button('Open',()=>preview(f.path)),button('Copy',()=>copyPath(actualPath(f.path))));row.append(title,a);fl.append(row);}details.append(fl);card.append(details);}
if(c.links?.length){const links=el('div','entryActions');for(const link of [...new Set(c.links)].filter(safeLink)){const a=el('a','btn',c.files.length?linksLabel(link)+' ↗':'Open online ↗');a.href=link;links.append(a);}card.append(links);}return card;}
async function connect(){
 if(!book){showMessage('No catalogue is available for this class yet.');return;}if(pendingConnect||restoring)return;
 pendingConnect=true;const token=++folderAction;restoring=false;updateConnection();
 try{
  if(typeof window.showDirectoryPicker==='function'){
   const opts={mode:'read',id:'ets-teaching-materials'};
   const h=await window.showDirectoryPicker(opts);if(token!==folderAction)return;
   adoptHandle(h,'granted','saving');showMessage('Folder connected. Finding class materials…');
   const saving=rememberHandle(h,token);if(book)scanForGrade();await saving;
  }else {$('folderInput').click();}
 }catch(e){if(e.name!=='AbortError'&&token===folderAction){showMessage('Folder access unavailable. Try selecting a folder using the alternative picker.');$('folderInput').click();}}
 finally{pendingConnect=false;updateConnection();}
}
$('folderInput').addEventListener('change',()=>{
 const entries=Array.from($('folderInput').files||[]);if(!entries.length)return;folderAction++;restoring=false;
 const map=new Map(),n=entries[0].webkitRelativePath.split('/')[0];
 for(const f of entries){const rel=f.webkitRelativePath.split('/').slice(1).join('/');map.set(rel,f);}
 invalidateScan();clearIndex();files={name:n,map};handle=null;connectedGrade=grade;generation++;permissionState='granted';memoryState='unavailable';
 updateConnection();folderMemory?.forget().catch(()=>showMessage('Old saved folder could not be removed.'));
 showMessage('Folder connected for this session. This folder picker cannot remember access.');if(book)scanForGrade();
});
// Resolve only inside the teacher-selected class directory. Never upload local files.
let diskIndex=null,indexPromise=null;
const normalizedName=s=>norm(s).replace(/^\s*0+(?=\d)/,'').replace(/[\p{P}\p{Z}\s_]+/gu,'');
const extOf=s=>nameOf(s).split('.').pop().toLowerCase();
const numberOf=s=>String(s).match(/^\s*0*(\d+)(?:\D|$)/)?.[1]||'';
const fileMeta=p=>book?.cards.flatMap(c=>c.files).find(f=>f.path===p);
function mappingKey(){return 'ets-catalog-links-v1:'+grade+':'+(handle?.name||files?.name||'');}
function stableMappingKey(){return 'ets-catalog-links-id-v1:'+grade+':'+rootName();}
function readStableMappings(){try{return JSON.parse(localStorage.getItem(stableMappingKey())||'{}')||{};}catch{return {};}}
function readMappings(){try{const old=JSON.parse(localStorage.getItem(mappingKey())||'{}')||{},stable=readStableMappings();for(const f of book?.cards.flatMap(c=>c.files)||[])if(f.id&&stable[f.id])old[f.path]=stable[f.id];return old;}catch{return {};}}
function remember(path,actual){const m=readMappings();m[path]=actual;try{localStorage.setItem(mappingKey(),JSON.stringify(m));const id=fileMeta(path)?.id;if(id){const stable=readStableMappings();stable[id]=actual;localStorage.setItem(stableMappingKey(),JSON.stringify(stable));}return true;}catch{return false;}}
function clearMapping(path){const m=readMappings();delete m[path];try{localStorage.setItem(mappingKey(),JSON.stringify(m));const id=fileMeta(path)?.id;if(id){const stable=readStableMappings();delete stable[id];localStorage.setItem(stableMappingKey(),JSON.stringify(stable));}}catch{}}
function actualPath(path){return matchPlan?.matches.get(path)||path;}
function clearIndex(){diskIndex=null;indexPromise=null;}
function isReady(){return connectedGrade===grade&&(!!files||!!handle&&permissionState==='granted');}
async function readFileAt(path){if(!isReady())throw new Error('Choose the class folder first.');if(files){const f=files.map.get(path);if(f)return f;throw new Error('File not found in the selected folder.');}let dir=handle;const parts=path.split('/');for(const part of parts.slice(0,-1)){dir=await dir.getDirectoryHandle(part);}return (await dir.getFileHandle(parts.at(-1))).getFile();}
async function ensurePermission(){if(!isReady())throw new Error(handle?'Allow read access to the saved folder first.':'Choose the class folder first.');const h=handle;if(h?.queryPermission){const state=await h.queryPermission({mode:'read'});if(h!==handle)throw new Error('The connected folder changed.');if(state!=='granted'){permissionState=state;clearIndex();matchPlan=null;updateConnection();throw new Error('Allow read access to the saved folder to continue.');}}}
async function getIndex(){if(diskIndex)return diskIndex;if(indexPromise)return indexPromise;const root=handle, selectedFiles=files;if(!root&&!selectedFiles)throw new Error('No folder connected.');const work=(async()=>{const result=[];if(selectedFiles){for(const [path] of selectedFiles.map)result.push(path);}else{let count=0;async function walk(dir,prefix,depth){if(depth>14)return;for await(const h of dir.values()){if(++count>30000)throw new Error('The selected folder is too large. Choose your teaching-materials folder, not the whole drive.');const p=prefix?prefix+'/'+h.name:h.name;if(h.kind==='file')result.push(p);else if(h.kind==='directory')await walk(h,p,depth+1);}}await walk(root,'',0);}if(handle!==root||files!==selectedFiles)throw new Error('The connected folder changed.');diskIndex=result;return result;})();indexPromise=work;try{return await work;}finally{if(indexPromise===work)indexPromise=null;}}
function scopeKey(){return 'ets-catalog-scope-v2:'+grade+':'+rootName();}
function getSavedScope(){try{return localStorage.getItem(scopeKey());}catch{return null;}}
function saveScope(prefix){try{localStorage.setItem(scopeKey(),prefix);}catch{}}
function previousMappings(){const result=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('ets-catalog-links-v1:'+grade+':')&&k!==mappingKey()){const m=JSON.parse(localStorage.getItem(k)||'{}');if(m&&typeof m==='object')result.push(m);}}}catch{}return result;}
function invalidateScan(){scanVersion++;scope=null;matchPlan=null;scanPromise=null;scanInfo='';$('scopePanel').hidden=true;}
function setPlan(paths){const entries=book.cards.flatMap(c=>c.files);matchPlan=matcher.buildPlan(entries,paths,book,scope,readMappings(),previousMappings());const found=matchPlan.matches.size,total=entries.length;const review=[...matchPlan.statuses.values()].filter(s=>s==='review').length;const missing=total-found-review;scanInfo=`Klasse ${grade}: ${scope||rootName()} · ${found} of ${total} files matched · ${review} need a choice · ${missing} not found.`;updateConnection();}
async function scanForGrade(force=false){if(!isReady()||!book)return;if(scanPromise&&!force)return scanPromise;const token=++scanVersion,g=grade;scope=null;matchPlan=null;scanInfo='Scanning folders and matching catalogue files…';$('scopePanel').hidden=true;updateConnection();const work=(async()=>{try{await ensurePermission();const list=await getIndex();if(token!==scanVersion||g!==grade)return;const found=matcher.scopesFor(list,book,rootName(),getSavedScope());if(!found.choices.length){scanInfo=`No matching Unit folders for Klasse ${grade} were found here. Choose a teaching-materials folder containing this class.`;return;}const select=$('scopeSelect');select.replaceChildren(option('','Choose class subfolder'),...found.choices.map(c=>option('p:'+c.prefix,c.prefix||rootName())));$('scopePanel').hidden=found.choices.length===1;select.value=found.prefix===null?'':'p:'+found.prefix;if(found.prefix===null){scanInfo=`Multiple possible folders for Klasse ${grade}. Select the correct class subfolder once.`;return;}scope=found.prefix;saveScope(scope);setPlan(list);}catch(e){if(token===scanVersion)scanInfo=e.message||'Could not scan local folders.';}finally{if(token===scanVersion){scanPromise=null;updateConnection();}}})();scanPromise=work;updateConnection();return work;}
$('scopeSelect').onchange=async()=>{const v=$('scopeSelect').value;if(!v.startsWith('p:'))return;const token=++scanVersion,g=grade;scope=v.slice(2);saveScope(scope);const paths=await getIndex();if(token!==scanVersion||g!==grade)return;setPlan(paths);};
$('scanFiles').onclick=()=>{invalidateScan();clearIndex();scanForGrade(true);};
async function resolveLocal(path){await ensurePermission();if(!matchPlan){await scanForGrade();}if(scope===null||!matchPlan)throw new Error('Choose the correct class subfolder under My local materials first.');const actual=matchPlan.matches.get(path);if(actual){try{return {file:await readFileAt(actual),actual};}catch(e){if(e.name==='NotAllowedError'||e.name==='SecurityError')throw e;invalidateScan();clearIndex();await scanForGrade(true);const retry=matchPlan?.matches.get(path);if(retry){try{return {file:await readFileAt(retry),actual:retry};}catch(e2){if(e2.name==='NotAllowedError'||e2.name==='SecurityError')throw e2;}}}}return {candidates:matchPlan?.paths||[],suggested:matchPlan?.proposals.get(path)?.map(x=>x[0])||[]};}
function chooseCandidates(path,list,token,suggested=[]){const body=$('previewBody');body.append(el('p','','No unambiguous match for this file. Select the corresponding file once; catalogue links are remembered in this browser.'));const control=el('div','candidateControls'),search=el('input');search.type='search';search.placeholder='Search local filenames…';search.setAttribute('aria-label','Search local files');const options=el('div','candidateList');const expected=matcher.folderContext(path,book);const compatible=p=>matcher.ext(p)===matcher.ext(path);const actualCtx=p=>matcher.folderContext(matcher.relative(p,scope||''),book);const same=list.filter(p=>compatible(p)&&matcher.completeContext(actualCtx(p),expected));const ranked=[...new Set([...suggested,...same])], all=list.filter(compatible).sort(sort.compare);let showAll=false;
const toggle=button('Show all compatible files',()=>{showAll=!showAll;toggle.textContent=showAll?'Show suggested files':'Show all compatible files';draw();});
function draw(){const q=norm(search.value).trim().split(/\s+/).filter(Boolean);let choices=q.length?all.filter(p=>q.every(t=>norm(p).includes(t))):showAll?all:ranked;options.replaceChildren(el('p','hint',choices.length?`${choices.length} possible files · select the correct one`:'No suggested file found. Try a filename search or show all compatible files in this class.'));for(const p of choices.slice(0,60)){const row=el('div','candidateRow'),label=el('div','candidateName',nameOf(p));label.append(el('small','',folderOf(p)));const pick=button('Link file',async()=>{pick.disabled=true;try{const file=await readFileAt(p);if(token!==generation||!$('preview').open)return;const saved=remember(path,p);const localList=await getIndex();if(token!==generation||!$('preview').open)return;setPlan(localList);showMessage(saved?'File linked. The catalogue will remember it.':'File opened, but browser storage is unavailable.');renderFile(path,file,p,token);}catch(e){pick.disabled=false;showMessage('Could not read the selected file. Reconnect the folder and try again.');}});row.append(label,pick);options.append(row);}if(choices.length>60)options.append(el('p','hint','Narrow your search to see more results.'));}
search.oninput=draw;control.append(search,toggle,options);body.append(control,button('Rescan folder',async()=>{invalidateScan();clearIndex();await scanForGrade(true);preview(path);}),button('Change folder',async()=>{$('preview').close();await connect();}));draw();}
function renderFile(path,file,actual,token){if(token!==generation||!$('preview').open)return;resetPreview();const body=$('previewBody');body.append(el('p','hint',displayPath(actual)));$('copyPreview').onclick=()=>copyPath(actual);if(actual!==path)body.append(el('p','linkedNote','Matched file · '+nameOf(actual)));const ext=extOf(file.name);const mime={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4',mp4:'video/mp4',webm:'video/webm'}[ext];previewURL=URL.createObjectURL(mime&&file.type!==mime?new Blob([file],{type:mime}):file);let e;if(ext==='pdf'){e=el('iframe');e.title='Local PDF preview';e.src=previewURL+'#page=1&toolbar=1';}else if(mime?.startsWith('image/')){e=el('img');e.alt=nameOf(actual);e.src=previewURL;}else if(mime?.startsWith('audio/')||mime?.startsWith('video/')){e=el(mime.startsWith('audio/')?'audio':'video');e.controls=true;e.src=previewURL;}else{e=el('p','','This file type cannot be previewed in the browser. Open it from the local folder, or save a copy.');}body.append(e,button('Choose a different file',()=>preview(path,true)));if(readMappings()[path])body.append(button('Forget saved link',()=>{clearMapping(path);invalidateScan();scanForGrade().then(()=>preview(path));}));const a=$('downloadPreview');a.href=previewURL;a.download=file.name;a.hidden=false;}
function resetPreview(){if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null;}$('previewBody').replaceChildren();$('downloadPreview').removeAttribute('href');$('downloadPreview').hidden=true;}
async function preview(path,forceChoose=false){selectedPath=path;const token=++generation;resetPreview();$('previewTitle').textContent=nameOf(path);$('previewBody').append(el('p','hint',displayPath(actualPath(path))));$('copyPreview').onclick=()=>copyPath(actualPath(path));if(!$('preview').open)$('preview').showModal();if(!isReady()){if(restoring){$('previewBody').append(el('p','hint','Still checking the saved folder. Close this preview and try again in a moment.'));return;}if(handle){$('previewBody').append(el('p','', 'Your folder is remembered. Allow read access to open this file.'),button('Allow access',async()=>{if(await allowSavedFolder()){await preview(path);}}));}else{$('previewBody').append(el('p','','Connect your teaching-materials folder to see the file. The catalogue itself contains no worksheet or audio files.'),button('Choose folder',async()=>{await connect();if(isReady())await preview(path);}));}return;}
const loading=el('p','hint','Finding local file…');$('previewBody').append(loading);try{if(forceChoose&&!matchPlan)await scanForGrade();const result=forceChoose?(await ensurePermission(),{candidates:matchPlan?.paths||[],suggested:matchPlan?.proposals.get(path)?.map(x=>x[0])||[]}):await resolveLocal(path);if(token!==generation||!$('preview').open)return;loading.remove();if(result.file){renderFile(path,result.file,result.actual,token);}else chooseCandidates(path,result.candidates,token,result.suggested);}catch(e){if(token!==generation||!$('preview').open)return;loading.remove();if(handle&&(e.name==='NotAllowedError'||e.name==='SecurityError')){permissionState='prompt';clearIndex();matchPlan=null;updateConnection();}$('previewBody').append(el('p','',e.message||'Could not open this file.'));if(handle&&permissionState!=='granted')$('previewBody').append(button('Allow access',async()=>{if(await allowSavedFolder()){await preview(path);}}));else $('previewBody').append(button('Change folder',async()=>{$('preview').close();await connect();}));}}
$('viewList').onclick=()=>setView('list');$('viewCards').onclick=()=>setView('cards');$('closePreview').onclick=()=>$('preview').close();$('preview').addEventListener('close',()=>{generation++;resetPreview();});$('connect').onclick=connect;$('allowFolder').onclick=allowSavedFolder;$('disconnect').onclick=disconnect;$('unit').onchange=()=>{updateSections();render();};$('section').onchange=render;$('category').onchange=render;$('search').oninput=render;$('reset').onclick=()=>{$('unit').value='';$('section').value='';$('category').value='';$('search').value='';updateSections();render();};const requestedMaterial=new URLSearchParams(location.search).get('material');const deepResource=window.ETS_MATERIAL_REGISTRY?.get(requestedMaterial);const deepFile=deepResource?.kind==='file'?deepResource:deepResource?.kind==='card'?(deepResource.files.find(f=>f.role==='worksheet')||deepResource.files[0]):null;
if(deepFile)grade=deepFile.grade;
changeGrade(grade);restoreFolder().then(()=>{if(deepFile&&grade===deepFile.grade)preview(deepFile.path);else if(requestedMaterial&&!deepFile)showMessage('This material is no longer available as a local catalogue file.');});
})();
