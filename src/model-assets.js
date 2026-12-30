const pending=new Map();
const versions=__MODEL_VERSIONS__;
const selection=new URLSearchParams(location.search);
export const initialModel=selection.get('robot')==='go2'?'go2':'g1';
export const defaultRun=!selection.has('robot')&&!selection.has('motion');
export const initialMotion=defaultRun?'run':selection.get('motion');

async function download(path){
 const url='/models/'+path+'?v='+versions[path];
 let cache;
 if(import.meta.env.PROD){
  try{
   cache=await caches.open('portfolio-robot-v1');
   const hit=await cache.match(url);
   if(hit)return await hit.arrayBuffer();
  }catch{ /* Storage can be disabled in private browsing. */ }
 }
 const response=await fetch(url,{signal:AbortSignal.timeout(45000)});
 if(!response.ok)throw Error('Missing model asset '+path);
 const bytes=await response.arrayBuffer();
 if(cache){
  cache.put(url,new Response(bytes)).then(async()=>{
   for(const key of await cache.keys(url,{ignoreSearch:true})){
    if(key.url!==new URL(url,location.href).href)await cache.delete(key);
   }
  }).catch(()=>{});
 }
 return bytes;
}

export function modelBytes(path){
 if(!pending.has(path))pending.set(path,download(path).catch(error=>{
  pending.delete(path);
  throw error;
 }));
 return pending.get(path);
}

export async function unpack(path){
 const bytes=await modelBytes(path);
 if(new Uint8Array(bytes)[0]!==31)return bytes;
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Response(stream).arrayBuffer();
}

export function warmModel(){
 const paths=initialModel==='g1'?['g1/model.json','g1/mesh.bin.gz']:['go2/preview.bin.gz'];
 for(const path of paths)modelBytes(path).catch(()=>{});
}
