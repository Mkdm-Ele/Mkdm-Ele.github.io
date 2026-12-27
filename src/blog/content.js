import { createMathMarkdown } from './math-content.js';
import DOMPurify from 'dompurify';
import { decorateImageRows } from './image-content.js';

export const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g,
  character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

export function renderMarkdown(source = '') {
  const { html, renderMath } = createMathMarkdown(source);
  const fragment = DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'iframe', 'video', 'audio'],
    FORBID_ATTR: ['style', 'id', 'name', 'srcset', 'autofocus'],
    ALLOW_DATA_ATTR: false,
  });
  renderMath(fragment);
  decorateImageRows(fragment);
  const wrapper = fragment.ownerDocument.createElement('div');
  wrapper.append(fragment);
  return wrapper.innerHTML;
}

export function formatDate(date) {
  return date ? new Intl.DateTimeFormat('en', {
    year: 'numeric', month: 'short', day: 'numeric',
  }).format(new Date(date)) : 'Draft';
}

export function slugFromTitle(title) {
  return title.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100).replace(/-$/, '');
}

export { validatePost } from './post-format.js';
