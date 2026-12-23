'use strict';
(() => {
 const $=id=>document.getElementById(id), cloud=window.ETS_TEACHER_CLOUD;
 const reason=e=>e?.message||String(e);
 function status(msg='',kind=''){const e=$('status');e.textContent=msg;e.hidden=!msg;e.className='status'+(kind?' '+kind:'');}
 function show(id){for(const i of ['loading','login','workspace'])$(i).hidden=i!==id;$('logout').hidden=id!=='workspace';}
 let current=null;
 const planner=window.ETS_UNIT_PLANNER||window.ETS_GROUP_MANAGER;
 function sessionChanged(session,error){
  if(session){
   const same=current===session.user.id;current=session.user.id;show('workspace');if(!same){status();planner?.start(status,session.user.id);}
  }else{
   current=null;planner?.clear();show('login');$('password').value='';status(error||'',error?'error':'');
  }
 }
 if($('planningLink')){const grade=new URLSearchParams(location.search).get('grade');if(/^[5-8]$/.test(grade||''))$('planningLink').href='unit-planning.html?grade='+grade;}
 $('loginForm').onsubmit=async e=>{e.preventDefault();$('loginButton').disabled=true;status('Signing in…');try{await cloud.signIn($('email').value.trim(),$('password').value);$('password').value='';}catch(err){status(reason(err),'error');}finally{$('loginButton').disabled=false;}};
 $('logout').onclick=async()=>{if(planner?.hasPendingChecks?.())return;if(planner?.hasDirty()&&!confirm('Discard unsaved changes and sign out?'))return;$('logout').disabled=true;try{await cloud.signOut();}catch(e){status(reason(e),'error');}finally{$('logout').disabled=false;}};
 cloud.start(sessionChanged).catch(e=>{show('login');status(reason(e),'error');});
})();
