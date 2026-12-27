import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {editorApi,postPath} from '../blog/store.js';
import {localStore,buildBlog} from '../scripts/blog-files.mjs';
import worker from '../worker/index.js';
import {githubStore} from '../worker/github.js';

test('Markdown editing, stale writes, private drafts, image filtering and withdrawal',async t=>{
  const root=await mkdtemp(join(tmpdir(),'mkdm-posts-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const store=localStore(root);
  const call=(method,path,body,headers)=>editorApi(new Request('https://example.org/api/'+path,{method,body,headers}),store);
  const upload=()=>call('POST','images',new Uint8Array([1,2,3]),{'Content-Type':'image/png'});
  const picture=await upload(),privatePicture=await upload();
  const draft={title:'中文 "标题"',slug:'sample',excerpt:'Testing',content:'## Header\n\n$x^2$\n\n![img]('+picture.src+')',status:'draft'};
  const a=await call('POST','blog_posts',JSON.stringify(draft));
  await call('POST','blog_posts',JSON.stringify({...draft,slug:'hidden',content:privatePicture.src}));
  assert.ok((await readFile(join(root,postPath(a.id)),'utf8')).endsWith(draft.content));
  const edit=p=>'blog_posts?'+new URLSearchParams({id:p.id,version:p.updated_at});
  const pub=await call('PATCH',edit(a),JSON.stringify({...draft,status:'published'}));
  await assert.rejects(call('DELETE',edit(a)),{status:409});
  await assert.rejects(call('POST','blog_posts',JSON.stringify(draft)),{status:409});
  const out=join(root,'output');
  await buildBlog(root,out);
  assert.deepEqual(await readdir(join(out,'posts')),['sample.json']);
  assert.deepEqual(await readdir(join(out,'images')),[picture.src.split('/').pop()]);
  assert.deepEqual(JSON.parse(await readFile(join(out,'posts/sample.json'),'utf8')),pub);
  const back=await call('PATCH',edit(pub),JSON.stringify(draft));
  await buildBlog(root,join(root,'withdrawn'));
  assert.deepEqual(await readdir(join(root,'withdrawn/posts')),[]);
  await call('DELETE',edit(back));
  assert.equal((await store.snapshot()).posts.length,1);
});

test('worker protects private routes and rejects a mismatched OAuth callback',async()=>{
  for(const path of ['/api/blog_posts','/blog/images/'+crypto.randomUUID()+'.png','/api/callback?code=fake']){
    const response=await worker.fetch(new Request('https://writer.test'+path,{headers:{'X-Writer':'1'}}),{});
    assert.equal(response.status,403);
  }
});
test('GitHub store requires a private repo and commits post and index in a single fast-forward',async t=>{
  const store=githubStore({CONTENT_REPO:'owner/private'});
  let privateRepo=false;
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const path=new URL(url).pathname.slice('/repos/owner/private'.length);
    const body=init.body?JSON.parse(init.body):null;
    calls.push({path,body});
    const data={
      '':{private:privateRepo,default_branch:'main'},
      '/git/ref/heads/main':{object:{sha:'old'}},
      '/git/commits/old':{sha:'old',tree:{sha:'oldtree'}},
      '/git/trees/oldtree':{tree:[]},
      '/git/blobs':{sha:'blob'},
      '/git/trees':{sha:'tree'},
      '/git/commits':{sha:'new'},
      '/git/refs/heads/main':{}
    };
    assert.ok(path in data);
    return Response.json(data[path]);
  });
  await assert.rejects(store.snapshot(),{status:403});
  privateRepo=true;
  const state=await store.snapshot();
  await store.commit(state,{id:'post',content:'private body',status:'draft'});
  const changes=calls.find(c=>c.path==='/git/trees').body;
  assert.deepEqual(changes.tree.map(f=>f.path),['posts/post.md','index.json']);
  assert.ok(!changes.tree[1].content.includes('private body'));
  assert.deepEqual(calls.at(-1).body,{sha:'new',force:false});
});
