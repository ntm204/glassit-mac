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
      const g = groups.get(key) || { key, count: 0, area: 0, color: cs.backgroundColor, image: image ? cs.backgroundImage.slice(0, 60) : null, imageSize: image ? cs.backgroundSize.slice(0, 80) : null, sample: pathOf(el) };
      g.count++; g.area += area; groups.set(key, g);
    }
  };
  visit(document);
  const solid = [...groups.values()].sort((x, y) => y.area - x.area).slice(0, 80);
  // Every theme variable that any stylesheet uses as a background, visible or not.
  const vars = new Map();
  const scan = rules => { for (const rule of rules) {
    if (rule.cssRules) scan(rule.cssRules);
    const st = rule.style; if (!st) continue;
    for (const prop of ['background-color', 'background', 'background-image']) {
      const v = st.getPropertyValue(prop); if (!v) continue;
      for (const m of v.matchAll(/var\\((--vscode-[\\w-]+)/g)) {
        const e = vars.get(m[1]) || { name: m[1], count: 0, sample: rule.selectorText?.slice(0, 90) };
        e.count++; vars.set(m[1], e);
      }
    }
  } };
  for (const sheet of document.styleSheets) { try { scan(sheet.cssRules); } catch {} }
  const root = getComputedStyle(document.querySelector('.monaco-workbench'));
  const backgroundVars = [...vars.values()].sort((x, y) => y.count - x.count)
    .map(v => ({ ...v, value: root.getPropertyValue(v.name).trim() }));
  // Controls and sticky headers, whatever their opacity, to tune how glass looks on them.
  const controls = new Map();
  for (const el of document.querySelectorAll('input, select, textarea, .monaco-inputbox, .monaco-select-box, .monaco-button, .tab, .monaco-custom-toggle, [class*="sticky"], [class*="modal"], [class*="overlay"], [class*="dialog"]')) {
    const r = el.getBoundingClientRect(); if (r.width * r.height < 40) continue;
    const cs = getComputedStyle(el); const key = label(el);
    if (!controls.has(key)) controls.set(key, { key, color: cs.backgroundColor, position: cs.position, sample: pathOf(el), n: 0 });
    controls.get(key).n++;
  }
  return { viewport: innerWidth + 'x' + innerHeight, solid, canvases, frames, backgroundVars, controls: [...controls.values()] };
})()`;

module.exports = { AUDIT };
