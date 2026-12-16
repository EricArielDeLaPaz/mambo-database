/* ===== Component CSS to system variables =====
   Library component CSS ships with plain values so it works on its own. When a component is used inside a design system
   (exports and the generated reference docs), the neutral palette, the focus ring and the common corner radii are mapped to
   the system's CSS variables, each with the original value as the fallback: var(--color-text-primary, #0a0a0a).
   Platform styles (Material, iOS) and one-off colors are left as they are. */
const TM_HEX = h => { h = String(h).toLowerCase(); return /^#[0-9a-f]{3}$/.test(h) ? '#' + [...h.slice(1)].map(c => c + c).join('') : h };
const TM_TEXT = { '#0a0a0a': 'color-text-primary', '#111111': 'color-text-primary', '#525252': 'color-text-secondary', '#737373': 'color-text-muted', '#8a8a8a': 'color-text-disabled', '#b91c1c': 'color-feedback-danger-text', '#1d4ed8': 'color-text-link', '#ffffff': 'color-text-inverse' };
const TM_BG = { '#ffffff': 'color-surface-canvas', '#fafafa': 'color-surface-surface', '#f5f5f5': 'color-surface-surface', '#f0f0f0': 'color-surface-surface-sunken', '#eeeeee': 'color-surface-surface-sunken', '#e5e5e5': 'color-surface-surface-sunken', '#0a0a0a': 'color-surface-inverse', '#111111': 'color-surface-inverse', '#262626': 'color-surface-inverse', '#1d4ed8': 'color-action-primary-default', '#b91c1c': 'color-action-destructive-default' };
const TM_BORDER = { '#d4d4d4': 'color-border-subtle', '#e5e5e5': 'color-border-subtle', '#8a8a8a': 'color-border-default', '#0a0a0a': 'color-border-strong', '#1d4ed8': 'color-action-primary-default', '#b91c1c': 'color-feedback-danger-border', '#ffffff': 'color-surface-canvas' };
const TM_RADIUS = { '4px': 'radius-sm', '8px': 'radius-md', '12px': 'radius-lg', '16px': 'radius-xl', '999px': 'radius-full' };
const tmVar = (name, fb) => `var(--${name}, ${fb})`;
const tmSwap = (val, map) => val.replace(/#[0-9a-fA-F]{3,8}\b/g, h => { const k = TM_HEX(h); return map[k] ? tmVar(map[k], h) : h });
/* Rewrites one declaration block (no braces inside). */
function tokenizeBlock(body) {
  const bg = (/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]*)/.exec(body) || [])[1], bgHex = bg && (/#[0-9a-fA-F]{3,8}\b/.exec(bg) || [])[0], bgKey = bgHex && TM_HEX(bgHex);
  return body.split(';').map(d => {
    const i = d.indexOf(':'); if (i < 0) return d;
    const prop = d.slice(0, i).trim().toLowerCase(), pre = d.slice(0, i + 1), val = d.slice(i + 1);
    if (prop === 'color') {
      if (/^\s*#fff(fff)?\s*$/i.test(val)) return bgKey && !TM_BG[bgKey] ? d : pre + ' ' + tmVar(bgKey === '#1d4ed8' ? 'color-text-on-primary' : bgKey === '#b91c1c' ? 'color-action-destructive-text' : 'color-text-inverse', val.trim());
      return pre + tmSwap(val, TM_TEXT);
    }
    if (prop === 'background' || prop === 'background-color') return pre + tmSwap(val, TM_BG);
    if (prop === 'outline' || prop === 'outline-color') {
      if (/#1d4ed8/i.test(val)) return pre + val.replace(/#1d4ed8/i, m => tmVar('focus-ring-color', m)).replace(/(^|\s)2px(?=\s)/, (m, s) => s + tmVar('focus-ring-width', '2px'));
      return pre + tmSwap(val, TM_BORDER);
    }
    if (prop === 'outline-offset' && /^\s*2px\s*$/.test(val)) return pre + ' ' + tmVar('focus-ring-offset', '2px');
    if (/^border(-top|-right|-bottom|-left)?(-color)?$/.test(prop)) return pre + tmSwap(val, TM_BORDER);
    if (prop === 'border-radius' && TM_RADIUS[val.trim()]) return pre + ' ' + tmVar(TM_RADIUS[val.trim()], val.trim());
    return d;
  }).join(';');
}
/* Only innermost { } blocks are rewritten, so @media and other wrappers are kept. */
const tokenizeCss = css => String(css || '').replace(/\{([^{}]*)\}/g, (m, body) => '{' + tokenizeBlock(body) + '}');
const TOKEN_MAP_NOTE = 'Colors, the focus ring and common corner radii use the design system variables from code/tokens.css, with the original value as the fallback. Dark mode follows when data-theme="dark" is set.';
if (typeof module !== 'undefined' && module.exports) module.exports = { tokenizeCss, tokenizeBlock, TOKEN_MAP_NOTE, TM_TEXT, TM_BG, TM_BORDER, TM_RADIUS };
