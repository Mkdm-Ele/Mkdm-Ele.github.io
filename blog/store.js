import { validatePost } from '../src/blog/post-format.js';

export const types = {png:'image/png',jpg:'image/jpeg',webp:'image/webp',gif:'image/gif',avif:'image/avif'};
export const imagePattern = /^images\/[a-f0-9-]{36}\.(png|jpg|webp|gif|avif)$/;
export const postPath = id => 'posts/' + id + '.md';
export const summary = ({content,...metadata}) => metadata;

export function encodePost(post) {
  // JSON-quoted scalar values are valid YAML, including multilingual titles.
  const front = Object.entries(summary(post)).map(([key,value])=>key+': '+JSON.stringify(value)).join('\n');
  return '---\n'+front+'\n---\n'+post.content;
}

export function decodePost(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(source);
  if (!match) throw Error('缺少 Markdown 文件头');
  const meta = Object.fromEntries(match[1].split(/\r?\n/).map(line=>{
    const i = line.indexOf(':');
    return [line.slice(0,i), JSON.parse(line.slice(i+1))];
  }));
  const post = {...meta,content:source.slice(match[0].length)};
  check(post);
  return post;
}
export function check(post) {
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(post.id) || !['draft','published'].includes(post.status)
      || ['title','content','slug','excerpt'].some(k=>typeof post[k]!=='string')
      || !Number.isFinite(Date.parse(post.updated_at))
      || (post.status==='published' && !Number.isFinite(Date.parse(post.published_at)))) throw Error('文章元数据无效');
  const problem = validatePost(post);
  if (problem) throw Error(problem);
}
export function published(posts) {
  return posts.filter(p=>p.status==='published').sort((a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at));
}
export function referencedImages(posts) {
  const files = new Set();
  for (const post of published(posts)) {
    for (const match of post.content.matchAll(/\/blog\/(images\/[a-f0-9-]{36}\.(?:png|jpg|gif|webp|avif))\b/g))
      files.add(match[1]);
  }
  return files;
}
export function fail(message,status=400) {
  throw Object.assign(Error(message),{status});
}
export async function editorApi(request, store) {
  const {pathname,searchParams:q} = new URL(request.url);
  const method = request.method;
  if (pathname==='/api/images' && method==='POST') {
    const ext = Object.keys(types).find(k=>types[k]===request.headers.get('Content-Type'));
    if (!ext || +request.headers.get('Content-Length')>6291456) fail('图片类型或大小不符合要求');
    const data = new Uint8Array(await request.arrayBuffer());
    if (!data.length || data.length>6291456) fail('单张图片最大 6 MB');
    const path = 'images/'+crypto.randomUUID()+'.'+ext;
    await store.upload(path,data);
    return {src:'/blog/'+path};
  }
  if (pathname!=='/api/blog_posts') fail('未知操作',404);
  const state = await store.snapshot();
  const id = q.get('id');
  const old = state.posts.find(p=>p.id===id);
  if (id && !old) fail('找不到这篇文章，请刷新。',404);
  if (method==='GET') {
    if (old) return store.read(old.id,state);
    const offset = Math.max(0,Number(q.get('offset'))||0);
    return state.posts.map(summary).sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at)).slice(offset,offset+30);
  }
  if (!(id ? ['DELETE','PATCH'].includes(method) : method==='POST')) fail('无效的写作操作');
  if (old && q.get('version')!==old.updated_at) fail('文章已在其他窗口更新，请复制当前正文后重新打开。',409);
  let post = null;
  if (method!=='DELETE') {
    const {title,slug,content,excerpt,status} = await request.json();
    if (state.posts.some(p=>p.id!==id && p.slug===slug)) fail('文章链接已使用，请修改。',409);
    const now = new Date(Math.max(Date.now(),(Date.parse(old?.updated_at)||0)+1)).toISOString();
    post = {id:id||crypto.randomUUID(),title,slug,excerpt,status,content,created_at:old?.created_at||now,
      updated_at:now,published_at:status==='published'?(old?.published_at||now):null};
    try { check(post); } catch(e) { fail(e.message); }
  }
  await store.commit(state,post,old);
  const visible = old?.status==='published'||post?.status==='published';
  const result = post || {id};
  if (visible && store.deploy) {
    try { await store.deploy(); }
    catch { result.deployError = true; }
  }
  return result;
}
