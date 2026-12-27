export function explainError(error) {
  return error?.message==='Failed to fetch'?'连接失败，请检查网络后重试。':error?.message || '操作未完成。';
}
async function json(url, options) {
  const response=await fetch(url,options);
  if (response.status===404 && !options && url.startsWith('/blog/posts/')) return null;
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error(options?'在线编辑器尚未配置，请检查写作服务地址。':'文章文件无法加载，请刷新后重试。');
  const result=await response.json();
  if (!response.ok) throw Error(response.status===403?'没有写作权限或登录已失效，请先复制未保存的正文再重新登录。':result?.message||'请求失败');
  return result;
}
export async function listPublished(limit=12,offset=0){
  const posts=await json('/blog/posts.json');
  return posts.slice(offset,offset+limit);
}
export async function readPublished(slug){
  if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))return null;
  return json('/blog/posts/'+slug+'.json');
}
export function writer(path, method='GET', body) {
  return json('/api/'+path,{method,headers:{'X-Writer':'1'},body,cache:'no-store'});
}
const endpoint='blog_posts';
const revision=post=>'?'+new URLSearchParams({id:post.id,version:post.updated_at});
export const listAllPosts=(_limit,offset=0)=>writer(endpoint+'?offset='+offset);
export const readPost=id=>writer(endpoint+'?id='+encodeURIComponent(id));
export const deletePost=post=>writer(endpoint+revision(post),'DELETE');
export function savePost(post,previous) {
  const data={...post,title:post.title.trim(),slug:post.slug.trim(),excerpt:post.excerpt.trim()};
  return writer(endpoint+(previous?revision(previous):''),previous?'PATCH':'POST',JSON.stringify(data));
}
