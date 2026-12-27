import { writer } from './posts.js';

const formats = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
export function validateImageFile(file) {
 if (!formats[file.type]) throw new Error('请选择 PNG、JPG、WebP、GIF 或 AVIF 图片。');
 if (!file.size || file.size > MAX_IMAGE_BYTES) throw new Error('每张图片不能超过 6 MB。');
}
export async function uploadBlogImage(file) {
 validateImageFile(file);
 const {src}=await writer('images','POST',file);
 return { src, alt: file.name.replace(/\.[^.]+$/, '') };
}
