export function validatePost(post) {
  if (!post.title.trim() || post.title.trim().length > 160) return '请填写标题（最多 160 字）。';
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(post.slug) || post.slug.length > 100)
    return '文章链接使用小写英文字母、数字和连字符，最多 100 字符。';
  if (post.excerpt.length > 400) return '摘要最多 400 字。';
  if (post.content.length > 200000) return '正文过长，请控制在 200,000 字符以内。';
  if (!post.content.trim() && post.status === 'published') return '发布前请先填写正文。';
  return null;
}
