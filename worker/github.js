import { decodePost,encodePost,postPath,summary,fail } from '../blog/store.js';

const headers = token=>({
  'User-Agent':'Mkdm-Ele-Writer', Authorization:'Bearer '+token,
  'Content-Type':'application/json', Accept:'application/vnd.github+json'
});

export function githubStore(env) {
  const root = 'https://api.github.com/repos/'+env.CONTENT_REPO;
  async function api(path,body,method,raw=false) {
    const response=await fetch(root+path,{
      method:method || (body?'POST':'GET'), body:body?JSON.stringify(body):undefined,
      headers:{...headers(env.CONTENT_TOKEN),...(raw?{Accept:'application/vnd.github.raw+json'}:{})}
    });
    if ([409,422].includes(response.status)) fail('仓库已更新，请复制正文后重新载入。',409);
    if (!response.ok) fail('GitHub 无法读取或写入原稿，请检查私有仓库和令牌权限。',502);
    return raw ? response : response.json();
  }
  async function assertPrivate(){
    const repo=await api('');
    if (!repo.private || repo.default_branch!=='main') fail('原稿必须使用默认分支为 main 的私有仓库。',403);
  }
  const readBlob=sha=>api('/git/blobs/'+sha,null,'GET',true);
  async function read(id,state){
    const blob=await readBlob(state.files.get(postPath(id)));
    const post=decodePost(await blob.text());
    if (post.id!==id) fail('文章 ID 与文件名不符。');
    return post;
  }
  async function snapshot(){
    await assertPrivate();
    const head=await api('/git/commits/'+(await api('/git/ref/heads/main')).object.sha);
    const {tree,truncated}=await api('/git/trees/'+head.tree.sha+'?recursive=1');
    if (truncated) fail('仓库索引过大，已停止写入。');
    const files=new Map(tree.filter(f=>f.type==='blob').map(f=>[f.path,f.sha]));
    const state={files,head,posts:[]};
    // A cached entry is valid only while its Markdown blob is unchanged.
    const cache=files.has('index.json') ? await (await readBlob(files.get('index.json'))).json() : [];
    for (const [path,sha] of files) {
      const id=/^posts\/([a-zA-Z0-9_-]+)\.md$/.exec(path)?.[1];
      if(!id)continue;
      const cached=cache.find(item=>item.sha===sha&&item.post.id===id);
      state.posts.push(cached?.post || summary(await read(id,state)));
    }
    return state;
  }
  async function commit({files,head,posts},post,old) {
    const id=(old||post).id;
    const sha=post?(await api('/git/blobs',{content:encodePost(post),encoding:'utf-8'})).sha:null;
    const index=posts.filter(p=>p.id!==id).map(p=>({sha:files.get(postPath(p.id)),post:p}));
    if(post)index.push({sha,post:summary(post)});
    const tree=await api('/git/trees',{base_tree:head.tree.sha,tree:[
      {path:postPath(id),mode:'100644',type:'blob',sha},
      {path:'index.json',mode:'100644',type:'blob',content:JSON.stringify(index)}
    ]});
    const next=await api('/git/commits',{message:(post?'Save ':'Delete ')+id,tree:tree.sha,parents:[head.sha]});
    await api('/git/refs/heads/main',{sha:next.sha,force:false},'PATCH');
  }
  async function upload(path,data) {
    await assertPrivate();
    let binary='';
    for(let i=0;i<data.length;i+=16384)binary+=String.fromCharCode(...data.subarray(i,i+16384));
    await api('/contents/'+path,{message:'Upload '+path,content:btoa(binary)},'PUT');
  }
  async function deploy() {
    const r=await fetch('https://api.github.com/repos/'+env.SITE_REPO+'/actions/workflows/deploy-homepage.yml/dispatches',{
      method:'POST',headers:headers(env.DEPLOY_TOKEN),body:JSON.stringify({ref:'main'})
    });
    if(!r.ok)throw Error('Dispatch failed');
  }
  return {snapshot,commit,upload,read,deploy,image:path=>api('/contents/'+path+'?ref=main',null,'GET',true)};
}
