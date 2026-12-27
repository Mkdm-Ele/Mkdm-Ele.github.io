import {readFile,access} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import {localStore,contentDir} from './blog-files.mjs';
import {check,types} from '../blog/store.js';

const [source,images]=process.argv.slice(2);
if (!source) throw Error('用法 npm run blog:import -- blog_posts.json [blog-images 目录]');
const rows=JSON.parse((await readFile(source,'utf8')).replace(/^\uFEFF/,''));
if(!Array.isArray(rows)) throw Error('需要 blog_posts 导出的 JSON 数组');
const store=localStore();
const {posts}=await store.snapshot();
const pending=[],copies=new Map();
for(const row of rows) {
  const {id,title,slug,status,created_at,updated_at,published_at}=row;
  const post={id,title,slug,status,created_at,updated_at,published_at,excerpt:row.excerpt??'',content:row.content??''};
  check(post);
  if([...posts,...pending].some(p=>p.id===id||p.slug===slug))throw Error('已存在同名文章，已停止导入 '+slug);
  for (const [url,relative] of post.content.matchAll(/https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/blog-images\/([a-zA-Z0-9_./-]+)/g)){
    if(!images)throw Error('需要提供下载的 blog-images 目录');
    const path=resolve(images,relative);
    const ext=path.split('.').pop().toLowerCase();
    if(!path.startsWith(resolve(images)+sep)||!Object.hasOwn(types,ext))throw Error('图片路径或格式不支持 '+relative);
    await access(path);
    if(!copies.has(path))copies.set(path,'images/'+crypto.randomUUID()+'.'+ext);
    post.content=post.content.replaceAll(url,'/blog/'+copies.get(path));
  }
  if(post.content.includes('.supabase.co/storage/'))throw Error('有未转换的图片地址，请先检查 '+slug);
  check(post);
  pending.push(post);
}
for(const [path,file] of copies) await store.upload(file,await readFile(path));
for(const post of pending)await store.commit(null,post,null);
console.log('Imported',pending.length,'posts and',copies.size,'images into',contentDir);
