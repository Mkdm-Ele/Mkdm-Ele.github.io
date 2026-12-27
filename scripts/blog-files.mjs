import { homedir } from 'node:os';
import { resolve,join } from 'node:path';
import { mkdir,readdir,readFile,writeFile,rename,unlink,copyFile } from 'node:fs/promises';
import { decodePost,encodePost,postPath,published,summary,referencedImages } from '../blog/store.js';

export const contentDir = resolve(process.env.BLOG_CONTENT_DIR || join(homedir(),'Mkdm-Ele-blog'));
export function localStore(dir=contentDir) {
  const read = async id=>decodePost(await readFile(join(dir,postPath(id)),'utf8'));
  return {
    read,
    async snapshot(){
      const files = await readdir(join(dir,'posts'),{withFileTypes:true}).catch(e=>{
        if(e.code==='ENOENT')return [];
        throw e;
      });
      const posts = [];
      for (const file of files.filter(f=>f.isFile()&&f.name.endsWith('.md'))) {
        const post = await read(file.name.slice(0,-3));
        if (post.id+'.md'!==file.name || posts.some(p=>p.slug===post.slug)) throw Error('Invalid filename or duplicate slug: '+file.name);
        posts.push(post);
      }
      return {posts};
    },
    async commit(state,post,old){
      const file=join(dir,postPath((old||post).id));
      if (!post) return unlink(file);
      await mkdir(join(dir,'posts'),{recursive:true});
      const temp=file+'.'+crypto.randomUUID()+'.tmp';
      await writeFile(temp,encodePost(post));
      await rename(temp,file);
    },
    async upload(path,data){
      await mkdir(join(dir,'images'),{recursive:true});
      await writeFile(join(dir,path),data,{flag:'wx'});
    }
  };
}

export async function buildBlog(dir=contentDir,out=resolve('dist/blog')) {
  const {posts}=await localStore(dir).snapshot();
  const articles=published(posts);
  await mkdir(join(out,'posts'),{recursive:true});
  await mkdir(join(out,'images'),{recursive:true});
  await writeFile(join(out,'posts.json'),JSON.stringify(articles.map(summary)));
  for (const post of articles) await writeFile(join(out,'posts',post.slug+'.json'),JSON.stringify(post));
  for (const path of referencedImages(articles)) await copyFile(join(dir,path),join(out,path));
  console.log('Static blog:',articles.length,'published');
}
