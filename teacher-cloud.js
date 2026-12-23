'use strict';
(() => {
 const config=window.ETS_TEACHER_CLOUD_CONFIG, isTeacher=s=>!!s&&s.user?.id===config.TEACHER_ID, TABLE='ets_unit_sequences', CHECKLIST='ets_unit_checklist';
 const assert=r=>{if(r.error)throw r.error;return r.data;};
 let client,session=null,listener=null;
 const notify=s=>{session=isTeacher(s)?s:null;listener?.(session,s&&!session?'This account is not authorized for Teacher Workspace.':'');};
 async function start(onSession){
  listener=onSession;
  if(!window.supabase?.createClient)throw Error('Could not load cloud authentication. Check your internet connection and reload.');
  client=window.supabase.createClient(config.PROJECT_URL,config.PUBLIC_KEY);
  const data=assert(await client.auth.getSession());notify(data.session);
  client.auth.onAuthStateChange((event,s)=>{
   // Supabase auth callbacks must return promptly; defer data loading to the next task.
   if(event==='SIGNED_OUT')setTimeout(()=>notify(null),0);
   else if(event==='SIGNED_IN'||event==='TOKEN_REFRESHED'||event==='USER_UPDATED')setTimeout(()=>notify(s),0);
  });
 }
 function authorized(){if(!isTeacher(session))throw Error('Sign in to your teacher account first.');return session.user.id;}
 async function signIn(email,password){const r=assert(await client.auth.signInWithPassword({email,password}));if(!isTeacher(r.session)){await client.auth.signOut({scope:'local'});notify(null);throw Error('This account is not authorized for Teacher Workspace.');}notify(r.session);}
 async function signOut(){await client.auth.signOut({scope:'local'}).then(assert);notify(null);}
 async function list(){const owner=authorized();return assert(await client.from(TABLE).select('unit_id,content,manual_links,revision,updated_at').eq('owner_id',owner).order('unit_id',{ascending:true}))||[];}
 async function save(document,manual,revision){
  const owner=authorized(),unit_id=document.unit.id;
  const row={content:document,manual_links:manual||{},updated_at:new Date().toISOString()};
  if(revision==null){const result=assert(await client.from(TABLE).insert({...row,owner_id:owner,unit_id,revision:1}).select('unit_id,content,manual_links,revision,updated_at').single());return result;}
  const result=assert(await client.from(TABLE).update({...row,revision:revision+1}).eq('owner_id',owner).eq('unit_id',unit_id).eq('revision',revision).select('unit_id,content,manual_links,revision,updated_at').maybeSingle());
  if(!result)throw Error('This unit was changed in another tab or device. Export this draft first, reload and review before replacing it.');
  return result;
 }
 async function listChecklist(){
  const owner=authorized(), entries=[];let offset=0;
  while(true){
   const page=assert(await client.from(CHECKLIST).select('unit_id,section_id,item_id').eq('owner_id',owner).order('unit_id',{ascending:true}).order('item_id',{ascending:true}).range(offset,offset+499))||[];
   if(!page.length)break;entries.push(...page);offset+=page.length;
  }
  return entries;
 }
 async function setChecklist(unit_id,section_id,item_id,checked){
  const owner=authorized();
  if(checked)assert(await client.from(CHECKLIST).upsert({owner_id:owner,unit_id,section_id,item_id},{onConflict:'owner_id,unit_id,item_id',ignoreDuplicates:true}));
  else assert(await client.from(CHECKLIST).delete().eq('owner_id',owner).eq('unit_id',unit_id).eq('section_id',section_id).eq('item_id',item_id));
 }
 async function resetChecklist(unit_id,section_id){
  const owner=authorized();assert(await client.from(CHECKLIST).delete().eq('owner_id',owner).eq('unit_id',unit_id).eq('section_id',section_id));
 }
 window.ETS_TEACHER_CLOUD={start,signIn,signOut,list,save,listChecklist,setChecklist,resetChecklist};
})();
