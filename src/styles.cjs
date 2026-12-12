// Glass styles added to every VS Code window while GlassIt is on.
//
// How it works: each large area of the window (title bar, activity bar, side bars, editor,
// panel, status bar) gets exactly one thin tint of its theme colour. Every theme background
// variable underneath is made clear, so nested layers never stack into a solid colour.
// Floating layers (menus, hovers, suggestions) and input boxes keep a stronger, frosted tint.
// Selections, hovers, buttons, badges, diff and git colours keep their meaning untouched.
// The variable lists come from scanning every VS Code stylesheet (see src/audit.cjs).

const TINT = 40;          // window chrome: enough to keep text crisp, light enough to see the glass
const EDITOR_TINT = 50;   // editor and panel, for long reading
const INPUT_TINT = 70;    // text boxes: search, chat input, dropdowns
const WIDGET_TINT = 85;   // floating layers above code
const MATERIAL = 'under-window';   // macOS glass material, chosen by comparing captures over a real desktop

// Painted once, on the area itself.
const AREAS = [
  ['.part.titlebar', 'titleBar-activeBackground', TINT],
  ['.part.titlebar.inactive', 'titleBar-inactiveBackground', TINT],
  ['.part.activitybar', 'activityBar-background', TINT],
  ['.part.sidebar', 'sideBar-background', TINT],
  ['.part.auxiliarybar', 'sideBar-background', TINT],
  ['.part.editor > .content', 'editor-background', EDITOR_TINT],
  ['.part.panel', 'panel-background', EDITOR_TINT],
  ['.part.statusbar', 'statusBar-background', TINT],
  ['.tab.active', 'tab-activeBackground', EDITOR_TINT],
];

// Theme background variables that only fill an area: made clear, the area tint shows instead.
const CLEAR_VARS = [
  'editor-background', 'editorGutter-background', 'editorPane-background', 'editorGroup-emptyBackground',
  'editorGroupHeader-tabsBackground', 'editorGroupHeader-noTabsBackground', 'breadcrumb-background',
  'minimap-background', 'editorStickyScrollGutter-background', 'multiDiffEditor-background',
  'tab-activeBackground', 'tab-inactiveBackground', 'tab-unfocusedActiveBackground', 'tab-unfocusedInactiveBackground',
  'tab-selectedBackground', 'modernTab-activeBackground', 'titleBar-activeBackground', 'titleBar-inactiveBackground',
  'activityBar-background', 'activityBarTop-background', 'sideBar-background', 'sideBarSectionHeader-background',
  'sideBarTitle-background', 'auxiliaryBar-background', 'panel-background', 'panelSectionHeader-background',
  'terminal-background', 'outputView-background', 'statusBar-background', 'statusBar-noFolderBackground',
  'chat-list-background', 'chat-requestBackground', 'agentsPanel-background', 'activeSessionView-background',
  'interactive-result-editor-background-color', 'notebook-editorBackground', 'notebook-cellEditorBackground',
  'notebook-outputContainerBackgroundColor', 'welcomePage-background', 'surface-background', 'modernUI-shellBackground',
  'peekViewEditorGutter-background', 'peekViewEditorStickyScrollGutter-background',
];
// Sticky headers float over scrolling content, so they keep enough tint to stay readable.
const STICKY_VARS = [
  'editorStickyScroll-background', 'sideBarStickyScroll-background', 'terminalStickyScroll-background',
  'outputViewStickyScroll-background', 'peekViewEditorStickyScroll-background',
];
const INPUT_VARS = [
  'input-background', 'dropdown-background', 'inlineChatInput-background', 'agentsChatInput-background',
  'quickInput-background', 'editorCommentsWidget-replyInputBackground',
];
const WIDGET_VARS = [
  'editorWidget-background', 'editorHoverWidget-background', 'editorHoverWidget-statusBarBackground',
  'editorSuggestWidget-background', 'menu-background', 'inlineChat-background', 'notifications-background',
  'notificationCenterHeader-background', 'commandCenter-background', 'editorActionList-background',
  'peekViewTitle-background', 'peekViewResult-background', 'peekViewEditor-background', 'debugToolBar-background',
];

const SURFACES = Object.fromEntries([
  ...CLEAR_VARS.map(v => [v, 0]), ...STICKY_VARS.map(v => [v, 80]),
  ...INPUT_VARS.map(v => [v, INPUT_TINT]), ...WIDGET_VARS.map(v => [v, WIDGET_TINT]),
]);

const name = key => '--glassit-' + key.replace(/[^a-z0-9]+/gi, '-');
const saved = [...new Set([...Object.keys(SURFACES), ...AREAS.map(a => a[1])])];
// Keep the theme's value under a private name on the workbench, then redefine the theme
// variable just below it. A variable cannot refer to itself, so the private copy is required.
const keep = saved.map(key => `${name(key)}: var(--vscode-${key});`).join('\n  ');
const glass = Object.entries(SURFACES).map(([key, percent]) => percent
  ? `--vscode-${key}: color-mix(in srgb, var(${name(key)}) ${percent}%, transparent) !important;`
  : `--vscode-${key}: transparent !important;`).join('\n  ');
const areas = AREAS.map(([selector, key, percent]) =>
  `.monaco-workbench ${selector} { background-color: color-mix(in srgb, var(${name(key)}) ${percent}%, transparent) !important; }`).join('\n');

const frosted = 'backdrop-filter: blur(30px) saturate(1.8); -webkit-backdrop-filter: blur(30px) saturate(1.8);';

const CSS = `
.monaco-workbench {
  ${keep}
}
.monaco-workbench > * {
  ${glass}
}
/* Layers that paint a fixed colour, not a theme variable. */
html, body, .monaco-workbench, .monaco-workbench .part, .monaco-workbench .monaco-grid-view,
.monaco-workbench .split-view-view, .monaco-workbench .editor-group-container,
.monaco-workbench .editor-container, .monaco-workbench .monaco-editor, .monaco-workbench .monaco-editor-background,
.monaco-workbench .monaco-editor .margin, .monaco-workbench .monaco-editor .minimap,
.monaco-workbench .monaco-editor .overflow-guard,
.monaco-workbench .xterm, .monaco-workbench .xterm-viewport, .monaco-workbench .xterm-screen,
.monaco-workbench .xterm-scrollable-element, .monaco-workbench .integrated-terminal,
.monaco-workbench .terminal-wrapper, .monaco-workbench .terminal-outer-container,
.monaco-workbench .terminal-groups-container {
  background-color: transparent !important;
}
/* Panel and side bar title bars are filled with a gradient rather than a colour. */
.monaco-workbench .part > .composite.title { background-image: none !important; }
${areas}
.monaco-workbench .quick-input-widget, .monaco-workbench .monaco-menu-container .monaco-menu,
.monaco-workbench .context-view .monaco-menu, .monaco-workbench .monaco-hover, .monaco-workbench .action-widget,
.monaco-workbench .notifications-toasts .notification-toast, .monaco-workbench .notifications-center,
.monaco-workbench .suggest-widget, .monaco-workbench .monaco-editor .find-widget,
.monaco-workbench .monaco-editor .parameter-hints-widget, .monaco-workbench .chat-input-container {
  ${frosted}
}
`;

module.exports = { CSS, MATERIAL, SURFACES, AREAS, TINT, EDITOR_TINT, INPUT_TINT, WIDGET_TINT };
