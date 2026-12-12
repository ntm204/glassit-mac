// Glass styles added to every VS Code window while GlassIt is on.
// Instead of chasing each element, GlassIt makes the theme's own background colours translucent,
// so every part that paints with them turns to glass however deeply it is nested.
// Only background colours change; text, icons and borders keep their full colour.

const TINT = 16;          // window chrome: title bar, activity bar, side bars, chat, tabs, status bar
const EDITOR_TINT = 22;   // editor and panel, a touch more so long reading stays comfortable
const WIDGET_TINT = 72;
const MATERIAL = 'hud';     // macOS glass material behind the window: hud lets the desktop show through clearly   // menus, command palette, hovers: frosted, they float above code

// Theme background colour -> how much of it stays (0 = fully clear, the glass shows as is).
const SURFACES = {
  'titleBar-activeBackground': TINT, 'titleBar-inactiveBackground': TINT,
  'activityBar-background': TINT, 'activityBarTop-background': 0,
  'sideBar-background': TINT, 'sideBarSectionHeader-background': 0, 'sideBarTitle-background': 0,
  'sideBarStickyScroll-background': 60, 'auxiliaryBar-background': TINT,
  'editorGroupHeader-tabsBackground': TINT, 'editorGroupHeader-noTabsBackground': TINT,
  'tab-activeBackground': TINT + 10, 'tab-unfocusedActiveBackground': TINT + 6,
  'tab-inactiveBackground': 0, 'tab-unfocusedInactiveBackground': 0,
  'editor-background': EDITOR_TINT, 'editorGutter-background': 0, 'editorPane-background': 0,
  'breadcrumb-background': 0, 'minimap-background': 0, 'editorStickyScroll-background': 85,
  'panel-background': EDITOR_TINT, 'panelSectionHeader-background': 0, 'terminal-background': 0,
  'statusBar-background': TINT, 'statusBar-noFolderBackground': TINT,
  'welcomePage-background': 0, 'chat-requestBackground': 0,
};

const name = key => '--glassit-' + key.replace(/[^a-z0-9]+/gi, '-');
// Keep the theme's value under a private name on the workbench, then redefine the theme
// variable just below it. A variable cannot refer to itself, so the private copy is required.
const keep = Object.keys(SURFACES).map(key => `${name(key)}: var(--vscode-${key});`).join('\n  ');
const glass = Object.entries(SURFACES).map(([key, percent]) => percent
  ? `--vscode-${key}: color-mix(in srgb, var(${name(key)}) ${percent}%, transparent) !important;`
  : `--vscode-${key}: transparent !important;`).join('\n  ');

const frosted = 'backdrop-filter: blur(30px) saturate(1.8); -webkit-backdrop-filter: blur(30px) saturate(1.8);';

const CSS = `
.monaco-workbench {
  ${keep}
}
.monaco-workbench > * {
  ${glass}
}
html, body, .monaco-workbench, .monaco-workbench .part,
.monaco-workbench .xterm, .monaco-workbench .xterm-viewport, .monaco-workbench .xterm-screen,
.monaco-workbench .integrated-terminal, .monaco-workbench .terminal-wrapper,
.monaco-workbench .terminal-outer-container, .monaco-workbench .terminal-groups-container {
  background-color: transparent !important;
}
/* Monaco redefines its own colour variables inside the editor, so clear its layers directly. */
.monaco-workbench .monaco-grid-view, .monaco-workbench .split-view-view,
.monaco-workbench .editor-group-container, .monaco-workbench .editor-container,
.monaco-workbench .monaco-editor, .monaco-workbench .monaco-editor-background,
.monaco-workbench .monaco-editor .margin, .monaco-workbench .monaco-editor .minimap,
.monaco-workbench .monaco-editor .overflow-guard {
  background-color: transparent !important;
}
.monaco-workbench .part.editor > .content { background-color: color-mix(in srgb, var(--glassit-editor-background) ${EDITOR_TINT}%, transparent) !important; }
.monaco-workbench .part.titlebar { background-color: var(--vscode-titleBar-activeBackground) !important; }
.monaco-workbench .part.titlebar.inactive { background-color: var(--vscode-titleBar-inactiveBackground) !important; }
.monaco-workbench .part.activitybar { background-color: var(--vscode-activityBar-background) !important; }
.monaco-workbench .part.statusbar { background-color: var(--vscode-statusBar-background) !important; }
.monaco-workbench .part.panel { background-color: var(--vscode-panel-background) !important; }
.monaco-workbench .quick-input-widget, .monaco-workbench .monaco-menu-container .monaco-menu,
.monaco-workbench .context-view .monaco-menu, .monaco-workbench .monaco-hover,
.monaco-workbench .notifications-toasts .notification-toast, .monaco-workbench .notifications-center,
.monaco-workbench .suggest-widget, .monaco-workbench .monaco-editor .find-widget,
.monaco-workbench .monaco-editor .parameter-hints-widget {
  background-color: color-mix(in srgb, var(--vscode-editorWidget-background) ${WIDGET_TINT}%, transparent) !important;
  ${frosted}
}
`;

module.exports = { CSS, MATERIAL, SURFACES, TINT, EDITOR_TINT, WIDGET_TINT };
