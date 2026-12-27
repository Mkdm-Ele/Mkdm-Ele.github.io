import {editorApi, imagePattern,types} from '../blog/store.js';
import {githubStore} from './github.js';

const encoder=new TextEncoder();
const cookie=(name,value,seconds)=>'__Host-'+name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+seconds;
const redirect=(to,headers={})=>new Response(null,{status:302,headers:{Location:to,'Cache-Control':'no-store',...headers}});
const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{'Cache-Control':'private,no-store',...headers}});
function getCookie(request,name) {
  return (request.headers.get('Cookie')||'').split('; ').find(s=>s.startsWith('__Host-'+name+'='))?.split('=')[1];
}
async function sessionKey(env){
  if(!env.SESSION_SECRET || env.SESSION_SECRET.length<32)throw Error('Session configuration missing');
  return crypto.subtle.importKey('raw',encoder.encode(env.SESSION_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
async function session(request,env){
  const [id,expires,sig]=getCookie(request,'writer')?.split('.')||[];
  if(!/^\d+$/.test(id)||!(Number(expires)>Date.now())||!/^[a-f0-9]{64}$/.test(sig))return null;
  const bytes=Uint8Array.from(sig.match(/../g),v=>parseInt(v,16));
  if(!await crypto.subtle.verify('HMAC',await sessionKey(env),bytes,encoder.encode(id+'.'+expires)))return null;
  return {id,admin:id===env.OWNER_ID};
}
async function oauth(request,url,env) {
  const callback=url.origin+'/api/callback';
  if(url.pathname==='/api/login'){
    const state=crypto.randomUUID();
    const params=new URLSearchParams({client_id:env.CLIENT_ID,redirect_uri:callback,state});
    return redirect('https://github.com/login/oauth/authorize?'+params,{'Set-Cookie':cookie('state',state,600)});
  }
  const state=getCookie(request,'state');
  if(!state || state!==url.searchParams.get('state') || !url.searchParams.get('code'))return json({message:'登录已取消或失效，请返回重试。'},403);
  const token=await fetch('https://github.com/login/oauth/access_token',{
    method:'POST',headers:{Accept:'application/json'},
    body:new URLSearchParams({client_id:env.CLIENT_ID,client_secret:env.CLIENT_SECRET,
      code:url.searchParams.get('code'),redirect_uri:callback})
  }).then(r=>r.json());
  if(!token.access_token)return json({message:'GitHub 登录失败'},403);
  const profile=await fetch('https://api.github.com/user',{headers:{
    'User-Agent':'Mkdm-Ele-Writer',Authorization:'Bearer '+token.access_token
  }}).then(r=>r.json());
  if(!Number.isSafeInteger(profile.id))return json({message:'无法确认 GitHub 身份'},403);
  const data=profile.id+'.'+(Date.now()+8*3600000);
  const sig=await crypto.subtle.sign('HMAC',await sessionKey(env),encoder.encode(data));
  const hex=Array.from(new Uint8Array(sig),n=>n.toString(16).padStart(2,'0')).join('');
  const response=redirect('/admin/',{'Set-Cookie':cookie('writer',data+'.'+hex,28800)});
  response.headers.append('Set-Cookie',cookie('state','',0));
  return response;
}

export default {
  async fetch(request,env){
    try {
      const url=new URL(request.url);
      const path=url.pathname;
      if (request.method==='GET' && ['/api/login','/api/callback'].includes(path)) return await oauth(request,url,env);
      // Serve the editor and bundled assets on the cookie's own origin.
      if (['/admin','/admin/'].includes(path)||/^\/(assets|vendor)\//.test(path)){
        const upstream=await fetch(env.SITE_ORIGIN+(path==='/admin'?'/admin/':path));
        const response=new Response(upstream.body,upstream);
        response.headers.set('X-Frame-Options','DENY');
        response.headers.set('Referrer-Policy','no-referrer');
        return response;
      }
      const image=path.slice('/blog/'.length);
      const isImage=path.startsWith('/blog/images/') && imagePattern.test(image);
      if(!path.startsWith('/api/')&&!isImage)return redirect(env.SITE_ORIGIN+path+url.search);
      if(!isImage && (request.headers.get('X-Writer')!=='1' ||
        (request.method!=='GET' && request.headers.get('Origin')!==url.origin)))return json({},403);
      if(path==='/api/logout')return json({},200,{'Set-Cookie':cookie('writer','',0)});
      const user=await session(request,env);
      if(path==='/api/session')return json(user||{});
      if(!user?.admin)return json({},403);
      const store=githubStore(env);
      if(isImage){
        const response=await store.image(image);
        return new Response(response.body,{headers:{'Content-Type':types[image.split('.').pop()],
          'X-Content-Type-Options':'nosniff','Cache-Control':'private,no-store','Cross-Origin-Resource-Policy':'same-origin'}});
      }
      return json(await editorApi(request,store));
    }catch(e){
      return json({message:e.status?e.message:'写作服务暂不可用，请检查配置或重试。'},e.status||500);
    }
  }
};
