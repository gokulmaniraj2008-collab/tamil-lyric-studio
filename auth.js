'use strict';
/* Login client — talks only to same-origin /api/auth (Vercel direct).
   Tokens stay in httpOnly cookies; this file never sees a password
   beyond sending it once over HTTPS to /api/auth, and never stores it. */
(function(global){
let user=null,checked=false,providers=null;
const listeners=[];
function emit(){listeners.forEach(fn=>{try{fn(user)}catch(e){}})}
function onChange(fn){listeners.push(fn)}
async function api(path,opts){
 let res;
 try{res=await fetch(path,{credentials:'same-origin',...opts,
  headers:{'Content-Type':'application/json',...(opts&&opts.headers||{})}})}
 catch(e){throw Object.assign(new Error('Offline or network error'),{code:'offline'})}
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw Object.assign(new Error(data.message||('Login error '+res.status)),
  {code:data.error||('http'+res.status),status:res.status});
 return data;
}
/* Google / email-confirm links return tokens in the URL fragment.
   Hand them to /api/auth (verified server-side -> httpOnly cookies),
   then scrub the fragment so tokens don't linger in history. */
async function handleCallback(){
 const hash=global.location&&global.location.hash||'';
 if(!hash.includes('access_token=')&&!hash.includes('error='))return null;
 const p=new URLSearchParams(hash.slice(1));
 const clean=()=>{try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}};
 if(p.get('error')){
  clean();
  return {error:p.get('error_description')||'Sign in was cancelled or failed'};
 }
 try{
  const data=await api('/api/auth',{method:'POST',body:JSON.stringify({
   action:'session',access_token:p.get('access_token'),
   refresh_token:p.get('refresh_token')||'',
   expires_in:parseInt(p.get('expires_in'),10)||3600})});
  clean();
  user=data.user||null;
  return {user};
 }catch(e){clean();return {error:e.message}}
}
let callbackResult=null;
async function ready(){
 if(checked)return user;
 callbackResult=await handleCallback();
 try{const data=await api('/api/auth?me=1',{method:'GET'});user=data.user||null}
 catch(e){user=null;if(e.code==='direct_not_configured')callbackResult=callbackResult||{error:'Cloud login is not set up in Vercel yet'}}
 checked=true;emit();
 return user;
}
async function signIn(email,password){
 const data=await api('/api/auth',{method:'POST',body:JSON.stringify({action:'signin',email,password})});
 user=data.user||null;checked=true;
 emit();return data;
}
async function signUp(email,password){
 const data=await api('/api/auth',{method:'POST',body:JSON.stringify({action:'signup',email,password})});
 if(data.user){user=data.user;checked=true;emit()}
 return data; /* may be {needsConfirm:true} */
}
async function signOut(){
 try{await api('/api/auth',{method:'POST',body:JSON.stringify({action:'signout'})})}catch(e){}
 user=null;emit();
}
async function getProviders(){
 if(providers)return providers;
 try{providers=await api('/api/auth?providers=1',{method:'GET'})}
 catch(e){providers={email:true,google:false}}
 return providers;
}
async function google(){
 const p=await getProviders();
 if(!p.google)throw Object.assign(new Error(
  'Google sign-in is not enabled yet — enable it in Supabase → Authentication → Providers → Google (needs a Google client ID/secret). Email sign-in works now.'),
  {code:'google_off'});
 const data=await api('/api/auth?google=1',{method:'GET'});
 global.location.href=data.url;
}
const apiObj={ready,onChange,signIn,signUp,signOut,google,getProviders,
 get user(){return user},
 get callbackError(){return callbackResult&&callbackResult.error||null}};
global.TLSAuth=apiObj;
if(typeof module!=='undefined'&&module.exports)module.exports=apiObj;
})(typeof window!=='undefined'?window:globalThis);
