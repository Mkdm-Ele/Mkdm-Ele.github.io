import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import { defineConfig } from 'vite';
import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { contentDir,localStore } from './scripts/blog-files.mjs';
import { editorApi, imagePattern, published,summary,types } from './blog/store.js';

// The development writer only accepts same-origin calls from the loopback interface.
function localWriter(server) {
  const store=localStore();
  let pending=Promise.resolve();
  server.middlewares.use(async (req,res,next)=>{
    const host=req.headers.host;
    const url=new URL(req.url,'http://localhost');
    const path=url.pathname;
    const image=path.slice('/blog/'.length);
    if (!path.startsWith('/api/') && path!=='/blog/posts.json' && !path.startsWith('/blog/posts/') &&
        !(path.startsWith('/blog/images/') && imagePattern.test(image))) return next();
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Type','application/json');
    try {
      if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
          !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
          (req.headers.origin && req.headers.origin!=='http://'+host) ||
          (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site']!=='same-origin' && req.headers['sec-fetch-site']!=='none')) {
        res.statusCode=403; return res.end('{}');
      }
      if (path.startsWith('/api/')) {
        if(req.headers['x-writer']!=='1'){res.statusCode=403;return res.end('{}');}
        if (path==='/api/session') return res.end(JSON.stringify({id:'local',admin:true,local:true}));
        if (path==='/api/logout') return res.end('{}');
        const request=new Request(url,{headers:req.headers,method:req.method,body:req.method==='GET'?undefined:req,duplex:'half'});
        const task=pending.then(()=>editorApi(request,store));
        pending=task.catch(()=>{});
        return res.end(JSON.stringify(await task));
      }
      if (imagePattern.test(image)) {
        const data=await readFile(join(contentDir,image));
        res.setHeader('Content-Type',types[image.split('.').pop()]);
        return res.end(data);
      }
      const posts=published((await store.snapshot()).posts);
      const data=path==='/blog/posts.json'?posts.map(summary):posts.find(p=>path==='/blog/posts/'+p.slug+'.json');
      if(!data) res.statusCode=404;
      res.end(JSON.stringify(data||null));
    } catch(e) {
      res.statusCode=e.status||500;
      res.end(JSON.stringify({message:e.message}));
    }
  });
}
const modelFiles=['go2/preview.bin.gz','go2/detail.bin.gz','g1/model.json','g1/mesh.bin.gz'];
const versions=Object.fromEntries(modelFiles.map(file=>[file,
  createHash('sha256').update(readFileSync(join('public/models',file))).digest('hex').slice(0,16)
]));
export default defineConfig({define:{__MODEL_VERSIONS__:JSON.stringify(versions)},server:{host:'127.0.0.1',cors:false},plugins:[{name:'local-writer',configureServer:localWriter}]});
