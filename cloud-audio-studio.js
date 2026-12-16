'use strict';
(() => {
  const PROJECT_URL = 'https://ahkplnpxcjmbrmljnnmk.supabase.co';
  const PUBLIC_KEY = 'sb_publishable_aM2vPfbaNvZuM-mufQWUGQ_RD2oL7LK';
  const TEACHER_ID = '34390abe-a102-4b36-9e4e-5338c5f889b4';
  const BUCKET = 'teaching-media', TABLE = 'teaching_materials', TYPE = 'audio_story';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => {const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
  const action = (label, cls, fn) => {const b=el('button','btn '+(cls||''),label);b.type='button';b.addEventListener('click',fn);return b;};
  let client, session=null, stories=[], editing=null, busy=false, view='loading', loadGeneration=0, playerGeneration=0;
  const gradeParam = new URLSearchParams(location.search).get('grade');
  if (['5','6','7','8','9'].includes(gradeParam)) $('gradeFilter').value=gradeParam;
  function show(name) {view=name;for(const id of ['loading','login','library','editor','player']) $(id).hidden=id!==name;document.body.classList.toggle('player-mode',name==='player');$('logout').hidden=!session||name==='player';}
  function status(msg='',error=false){$('status').hidden=!msg;$('status').textContent=msg;$('status').classList.toggle('error',error);}
  function reason(e){return e?.message||String(e);}
  function assert(result){if(result.error)throw result.error;return result.data;}
  function authorized(s){return !!s && s.user?.id===TEACHER_ID;}
  function lock(flag){busy=flag;for(const e of ['saveStory','cancel','cancelBottom','create','refresh','logout','loginButton'])$(e).disabled=flag;}
  function clearPlayer(){playerGeneration++;const a=$('playerContent').querySelector('audio');if(a){a.pause();a.removeAttribute('src');a.load();}$('playerContent').replaceChildren();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});}
  function logoutView(){loadGeneration++;session=null;stories=[];editing=null;$('storyList').replaceChildren();$('storyForm').reset();$('tasks').replaceChildren();clearPlayer();show('login');}
  async function loadStories(){
    if(!session)return;const gen=++loadGeneration;status('Loading your stories…');
    try{
      const data=assert(await client.from(TABLE).select('id,title,grade,description,content,created_at,updated_at').eq('material_type',TYPE).order('updated_at',{ascending:false}));
      if(gen!==loadGeneration||!session)return;
      stories=Array.isArray(data)?data:[];renderStories();status();
    }catch(e){if(gen!==loadGeneration)return;status('Could not load cloud stories: '+reason(e),true);}
  }
  async function applySession(s){
    if(!authorized(s)){logoutView();if(s)status('This account is not authorized for the teacher library.',true);return;}
    const same=session?.user.id===s.user.id;
    session=s;
    if(same&&view!=='login'&&view!=='loading')return;
    show('library');await loadStories();
  }
  async function mediaURL(path){if(!path)return null;return assert(await client.storage.from(BUCKET).createSignedUrl(path,3600)).signedUrl;}
  function renderStories(){
    const root=$('storyList');root.replaceChildren();let filtered=stories.filter(s=>!$('gradeFilter').value||String(s.grade)===$('gradeFilter').value);
    if(!filtered.length){root.append(el('div','empty','No audio stories in this class yet. Create one to get started.'));return;}
    for(const s of filtered){
      const card=el('article','panel story');
      if(s.content?.cover_path){const i=el('img','story-cover');i.alt='';i.loading='lazy';i.hidden=true;card.append(i);mediaURL(s.content.cover_path).then(url=>{if(i.isConnected&&session){i.src=url;i.hidden=false;}}).catch(()=>{});}
      card.append(el('span','grade','Klasse '+(s.grade??'—')),el('h3','',s.title));
      if(s.description)card.append(el('p','muted',s.description));
      const buttons=el('div','actions');
      buttons.append(action('Present','primary',()=>present(s)),action('Edit','',()=>openEditor(s)),action('Delete','danger',()=>deleteStory(s)));card.append(buttons);root.append(card);
    }
  }
  function taskRow(q='',a=''){
    const row=el('div','task-edit');const head=el('div','task-rowhead');head.append(el('strong','','Question'),action('Remove','small danger',()=>row.remove()));row.append(head);
    for(const [label,cls,val,placeholder] of [['Question / task','question',q,'What animals can you hear?'],['Answer (optional)','answer-input',a,'Answer to reveal in class']]){
      const lab=el('label','field',label);const area=el('textarea',cls);area.rows=2;area.maxLength=4000;area.value=val;area.placeholder=placeholder;lab.append(area);row.append(lab);
    }
    $('tasks').append(row);
  }
  function openEditor(s=null){
    if(busy||!session)return;status();editing=s;$('storyForm').reset();$('tasks').replaceChildren();
    $('editorTitle').textContent=s?'Edit audio story':'Create an audio story';$('title').value=s?.title||'';$('storyGrade').value=String(s?.grade||$('gradeFilter').value||5);$('description').value=s?.description||'';$('instructions').value=s?.content?.instructions||'';
    $('audioExisting').textContent=s?.content?.audio_path?'Current audio: '+(s.content.audio_name||'Uploaded audio')+'. Leave empty to keep it.':'Choose an audio file (required).';
    $('coverExisting').textContent=s?.content?.cover_path?'Current cover: '+(s.content.cover_name||'Uploaded image')+'. Leave empty to keep it.':'The illustration is shown in presentation mode.';
    $('audioFile').required=!s?.content?.audio_path;$('removeCoverWrap').hidden=!s?.content?.cover_path;
    for(const t of Array.isArray(s?.content?.tasks)?s.content.tasks:[])taskRow(t.question||'',t.answer||'');
    show('editor');window.scrollTo(0,0);$('title').focus();
  }
  function toLibrary(){if(busy)return;editing=null;clearPlayer();status();show('library');renderStories();window.scrollTo(0,0);}
  function safeSuffix(name){const ext=name.split('.').pop()?.toLowerCase();return /^[a-z0-9]{1,6}$/.test(ext||'')?'.'+ext:'.bin';}
  async function upload(file,kind){
    if(file.size>50*1024*1024)throw new Error('Choose a file smaller than 50 MB.');
    if(kind==='audio'&&!/^audio\//.test(file.type)&&! /\.(mp3|m4a|wav|ogg|aac|flac|webm|opus)$/i.test(file.name))throw new Error('Choose an audio file.');
    if(kind==='cover'&&!/^image\/(jpeg|png|webp|gif)$/.test(file.type)&&! /\.(jpe?g|png|webp|gif)$/i.test(file.name))throw new Error('Choose a JPG, PNG, GIF or WebP image.');
    const path=session.user.id+'/'+kind+'-'+crypto.randomUUID()+safeSuffix(file.name);
    assert(await client.storage.from(BUCKET).upload(path,file,{upsert:false,cacheControl:'3600',contentType:file.type||undefined}));return path;
  }
  async function removePaths(paths){const clean=[...new Set(paths.filter(Boolean))];if(clean.length)assert(await client.storage.from(BUCKET).remove(clean));}
  async function save(e){
    e.preventDefault();if(busy||!session)return;
    const title=$('title').value.trim();if(!title){status('Enter a title.',true);return;}
    const original=editing?.content||{}, audio=$('audioFile').files[0], cover=$('coverFile').files[0];
    if(!audio&&!original.audio_path){status('Choose an audio file.',true);return;}
    const tasks=[...$('tasks').querySelectorAll('.task-edit')].map(r=>({question:r.querySelector('.question').value.trim(),answer:r.querySelector('.answer-input').value.trim()})).filter(t=>t.question||t.answer);
    if(tasks.some(t=>!t.question)){status('Each answer needs a question.',true);return;}
    let content={...original,instructions:$('instructions').value.trim(),tasks}, newPaths=[], committed=false, metadataAttempted=false, warning='';
    lock(true);status('Saving your story…');
    try{
      if(audio){status('Uploading audio…');content.audio_path=await upload(audio,'audio');newPaths.push(content.audio_path);content.audio_name=audio.name;}
      if(cover){status('Uploading cover…');content.cover_path=await upload(cover,'cover');newPaths.push(content.cover_path);content.cover_name=cover.name;}
      else if($('removeCover').checked){delete content.cover_path;delete content.cover_name;}
      const row={title,grade:Number($('storyGrade').value),description:$('description').value.trim(),material_type:TYPE,content,updated_at:new Date().toISOString()};
      status('Saving story details…');
      metadataAttempted=true;
      const result=editing?await client.from(TABLE).update(row).eq('id',editing.id).select('id').single():await client.from(TABLE).insert({...row,owner_id:session.user.id}).select('id').single();
      assert(result);committed=true;
      try{await removePaths([original.audio_path!==content.audio_path?original.audio_path:null,original.cover_path!==content.cover_path?original.cover_path:null]);}catch{warning=' The story was saved, but an old media file could not be removed.';}
      editing=null;show('library');await loadStories();if(!$('status').textContent||$('status').hidden)status('Story saved.'+warning,!!warning);
    }catch(err){
      let cleanup='';if(!committed&&!metadataAttempted){try{await removePaths(newPaths);}catch{cleanup=' An unused upload may remain in Storage.';}}else if(!committed&&metadataAttempted){cleanup=' Refresh the library before retrying; the save may have reached the server.';}
      status('Could not save: '+reason(err)+cleanup,true);
    }finally{lock(false);}
  }
  async function deleteStory(s){
    if(busy||!session||!confirm('Delete “'+s.title+'” and its uploaded media? This cannot be undone.'))return;
    lock(true);status('Deleting story…');
    try{
      assert(await client.from(TABLE).delete().eq('id',s.id).select('id').single());
      let warning='';try{await removePaths([s.content?.audio_path,s.content?.cover_path]);}catch{warning='Story removed, but some media could not be removed from Storage.';}
      await loadStories();if(!$('status').textContent||$('status').hidden)status(warning||'Story deleted.',!!warning);
    }catch(e){status('Could not delete: '+reason(e),true);}finally{lock(false);}
  }
  async function present(s){
    if(!session||busy)return;clearPlayer();const gen=playerGeneration;status('Opening audio…');show('player');window.scrollTo(0,0);
    const root=$('playerContent');root.append(el('h1','',s.title));const c=s.content||{};
    try{
      const audioURL=await mediaURL(c.audio_path);if(!audioURL)throw new Error('This story has no audio file.');
      if(gen!==playerGeneration||view!=='player'||!session)return;
      if(c.cover_path){const img=el('img','player-cover');img.alt='Story illustration';try{img.src=await mediaURL(c.cover_path);if(gen!==playerGeneration||view!=='player'||!session)return;root.append(img);}catch{}}
      if(c.instructions)root.append(el('div','player-text',c.instructions));
      const box=el('div','audio-block');const player=el('audio');player.controls=true;player.preload='metadata';player.src=audioURL;
      player.addEventListener('error',()=>{if(view==='player')status('The audio could not be played. Try opening the story again or use a compatible audio format.',true);});box.append(player);root.append(box);
      const tasks=Array.isArray(c.tasks)?c.tasks:[];
      if(tasks.length){const group=el('div','player-tasks');group.append(el('h2','','Listening tasks'));
        tasks.forEach((t,i)=>{const item=el('div','player-task');item.append(el('p','prompt',(i+1)+'. '+(t.question||'')));
          if(t.answer){const a=el('div','answer',t.answer);a.hidden=true;const b=action('Show answer','',()=>{a.hidden=!a.hidden;b.textContent=a.hidden?'Show answer':'Hide answer';b.setAttribute('aria-expanded',String(!a.hidden));});b.setAttribute('aria-expanded','false');item.append(b,a);}
          group.append(item);});root.append(group);}
      status();
    }catch(e){if(gen===playerGeneration&&view==='player')status('Could not open story: '+reason(e),true);}
  }
  $('gradeFilter').addEventListener('change',renderStories);$('refresh').onclick=loadStories;$('create').onclick=()=>openEditor();$('addTask').onclick=()=>taskRow();$('cancel').onclick=toLibrary;$('cancelBottom').onclick=toLibrary;$('backStories').onclick=toLibrary;$('storyForm').addEventListener('submit',save);
  $('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else status('Full screen is not supported on this device.',true);}catch(e){status('Unable to enter full screen.',true);}};
  document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Exit full screen':'Full screen';});
  $('loginForm').addEventListener('submit',async e=>{e.preventDefault();if(!client||busy)return;lock(true);status('Signing in…');try{
    const data=assert(await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value}));$('password').value='';if(!authorized(data.session)){await client.auth.signOut({scope:'local'});throw new Error('This account is not authorized.');}await applySession(data.session);
  }catch(e){status('Sign-in failed: '+reason(e),true);}finally{lock(false);}});
  $('logout').onclick=async()=>{if(!client||busy)return;lock(true);try{assert(await client.auth.signOut({scope:'local'}));logoutView();status('Signed out.');}catch(e){status('Could not sign out: '+reason(e),true);}finally{lock(false);}};
  async function start(){
    if(!window.supabase?.createClient){show('login');$('loginButton').disabled=true;status('The cloud connection library could not load. Check your internet connection and reload the page.',true);return;}
    client=window.supabase.createClient(PROJECT_URL,PUBLIC_KEY);
    try{const data=assert(await client.auth.getSession());await applySession(data.session);}
    catch(e){show('login');status('Could not check your account: '+reason(e),true);}
    client.auth.onAuthStateChange((event,s)=>{if(event==='SIGNED_OUT'){logoutView();return;}if(event==='TOKEN_REFRESHED'&&authorized(s)){session=s;return;}if(event==='SIGNED_IN'&&!busy)setTimeout(()=>applySession(s),0);});
  }
  start();
})();
