const ALLOWED_TAGS = [
  'p',
  'br',
  'div',
  'span',
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'strike',
  'h1',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'blockquote',
  'font',
];

const ALLOWED_ATTRS = ['style', 'color', 'size', 'align'];

let domPurifyPromise: Promise<typeof import('dompurify')['default']> | null = null;

function loadDOMPurify() {
  domPurifyPromise ??= import('dompurify').then((mod) => mod.default ?? mod);
  return domPurifyPromise;
}

/**
 * Sanitizes rich-text HTML using the native Sanitizer API when available,
 * falling back to code-split DOMPurify when unsupported.
 */
export async function sanitizeRichHtml(html: string): Promise<string> {
  if (!html) return '';

  if (typeof Element !== 'undefined' && 'setHTML' in Element.prototype) {
    const temp = document.createElement('div');
    (temp as unknown as Element & { setHTML: (input: string, opts?: unknown) => void }).setHTML(
      html,
      {
        sanitizer: {
          elements: ALLOWED_TAGS,
          attributes: ALLOWED_ATTRS,
        },
      }
    );
    return temp.innerHTML;
  }

  const DOMPurify = await loadDOMPurify();
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...ALLOWED_TAGS, '#text'],
    ALLOWED_ATTR: ALLOWED_ATTRS,
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: false,
  });
}

/**
 * Strips HTML tags to produce plain text for search indexing and previews.
 */
export function stripHtmlToText(html: string): string {
  if (!html) return '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
  }
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
