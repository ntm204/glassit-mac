// Read-only scan of a VS Code window, run only when a diagnostic is requested.
// Lists every element that still paints a solid background, grouped and ranked by area,
// plus canvases and webviews, which draw their own pixels.
const AUDIT = `(() => {
  const alphaOf = color => {
    if (!color || color === 'transparent') return 0;
    const m = color.match(/rgba?\\(([^)]+)\\)/) || color.match(/color\\([a-z0-9-]+ ([^)]+)\\)/);
    if (!m) return 1;
    const slash = m[1].split('/');
    if (slash.length > 1) return parseFloat(slash[1]);
    const parts = m[1].split(',');
    return parts.length === 4 ? parseFloat(parts[3]) : 1;
  };
  const label = el => {
    const cls = [...el.classList].filter(c => !/^(codicon-|monaco-mouse|focused|selected|hover|active$)/.test(c)).slice(0, 3);
    return el.tagName.toLowerCase() + (cls.length ? '.' + cls.join('.') : '');
  };
  const pathOf = el => { const out = []; for (let e = el, i = 0; e && i < 3; e = e.parentElement, i++) out.unshift(label(e)); return out.join(' > '); };
  const groups = new Map();
  const canvases = [], frames = [];
  const visit = root => {
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) visit(el.shadowRoot);
      const r = el.getBoundingClientRect();
      const area = Math.round(r.width * r.height);
      if (area < 64 || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue;
      if (el.tagName === 'CANVAS') { canvases.push({ path: pathOf(el), size: Math.round(r.width) + 'x' + Math.round(r.height) }); continue; }
      if (el.tagName === 'IFRAME' || el.tagName === 'WEBVIEW') { frames.push({ path: pathOf(el), size: Math.round(r.width) + 'x' + Math.round(r.height) }); continue; }
      const a = alphaOf(cs.backgroundColor);
      const image = cs.backgroundImage !== 'none' && !cs.backgroundImage.startsWith('url(');
      if (a < 0.35 && !image) continue;
      const key = label(el);
      const g = groups.get(key) || { key, count: 0, area: 0, color: cs.backgroundColor, sample: pathOf(el) };
      g.count++; g.area += area; groups.set(key, g);
    }
  };
  visit(document);
  const solid = [...groups.values()].sort((x, y) => y.area - x.area).slice(0, 80);
  return { viewport: innerWidth + 'x' + innerHeight, solid, canvases, frames };
})()`;

module.exports = { AUDIT };
