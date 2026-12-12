// Glass styles added to every VS Code window while GlassIt is on.
//
// How it works: each large area of the window (title bar, activity bar, side bars, editor,
// panel, status bar) gets exactly one thin tint of its theme colour. Every theme background
// variable underneath is made clear, so nested layers never stack into a solid colour.
// Floating layers (menus, hovers, suggestions) and input boxes keep a stronger, frosted tint.
// Selections, hovers, buttons, badges, diff and git colours keep their meaning untouched.
// The variable lists come from scanning every VS Code stylesheet (see src/audit.cjs).

const TINT = 26;          // the frame (title bar, activity bar, status bar): almost clear glass
const EDITOR_TINT = 40;   // work planes (side bars, chat, editor, panel): sheets of glass with a light rim
const INPUT_TINT = 40;    // kept for buttons-adjacent controls that use theme input colours
const STICKY_TINT = 85;   // sticky headers: thick glass that fully hides what scrolls under them
const MODAL_TINT = 45;    // floating sheets such as Settings: frosted, never black
const WIDGET_TINT = 45;   // menus, hovers, suggestions: frosted, never black
const MATERIAL = 'under-window';   // macOS glass material, chosen by comparing captures over a real desktop

// Painted once, on the area itself.
const AREAS = [
  ['.part.titlebar', 'titleBar-activeBackground', TINT],
  ['.part.titlebar.inactive', 'titleBar-inactiveBackground', TINT],
  ['.part.activitybar', 'activityBar-background', TINT],
  ['.part.sidebar', 'sideBar-background', EDITOR_TINT],
  ['.part.auxiliarybar', 'sideBar-background', EDITOR_TINT],
  ['.part.editor > .content', 'editor-background', EDITOR_TINT],
  ['.part.panel', 'panel-background', EDITOR_TINT],
  ['.part.statusbar', 'statusBar-background', TINT],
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
// Text boxes and dropdowns: a light frost made from the theme's text colour, never a dark block.
const LIGHT_FROST = 'color-mix(in srgb, var(--vscode-foreground) 7%, transparent)';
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
  ...CLEAR_VARS.map(v => [v, 0]), ...STICKY_VARS.map(v => [v, 0]), ['textPreformat-background', 35], ['textCodeBlock-background', 35],
  ['editor-lineHighlightBackground', 50], ['badge-background', 85], ['activityBarBadge-background', 85], ['button-background', 80], ['button-hoverBackground', 85],

  ...WIDGET_VARS.map(v => [v, WIDGET_TINT]),
]);

const name = key => '--glassit-' + key.replace(/[^a-z0-9]+/gi, '-');
const saved = [...new Set([...Object.keys(SURFACES), ...AREAS.map(a => a[1])])];
// Keep the theme's value under a private name on the workbench, then redefine the theme
// variable just below it. A variable cannot refer to itself, so the private copy is required.
const keep = saved.map(key => `${name(key)}: var(--vscode-${key});`).join('\n  ');
const CONTROL_VARS = [...INPUT_VARS, 'checkbox-background', 'settings-textInputBackground',
  'settings-numberInputBackground', 'settings-dropdownBackground', 'settings-checkboxBackground'];
const glass = [...Object.entries(SURFACES).map(([key, percent]) => percent
  ? `--vscode-${key}: color-mix(in srgb, var(${name(key)}) ${percent}%, transparent) !important;`
  : `--vscode-${key}: transparent !important;`),
  ...CONTROL_VARS.map(key => `--vscode-${key}: ${LIGHT_FROST} !important;`)].join('\n  ');
const areas = AREAS.map(([selector, key, percent]) =>
  `.monaco-workbench ${selector} { background-color: color-mix(in srgb, var(${name(key)}) ${percent}%, transparent) !important; }`).join('\n');

const frosted = 'backdrop-filter: blur(32px) saturate(1.9); -webkit-backdrop-filter: blur(32px) saturate(1.9);';
// Sticky and floating layers: a light tint plus a little light, separated by strong blur instead of darkness.
// Sticky layers must hide what scrolls under them (lists scroll on their own layer, so blur cannot
// reach them). Their colour matches how the glass itself reads, a neutral grey lifted with the theme's
// text colour, so they look like thicker glass rather than a dark band.
const thickGlass = (key, percent) =>
  `background-color: color-mix(in srgb, color-mix(in srgb, var(--vscode-foreground) 18%, var(${name(key)})) ${percent}%, transparent) !important; backdrop-filter: blur(24px) saturate(1.7); -webkit-backdrop-filter: blur(24px) saturate(1.7);`;
const frost = (key, percent) => `background-color: color-mix(in srgb, var(--vscode-foreground) 4%, color-mix(in srgb, var(${name(key)}) ${percent}%, transparent)) !important;`;
// A hairline of light on the edge, the way Liquid Glass catches light. Follows the theme's text colour.
const edge = 'box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--vscode-foreground) 12%, transparent), inset 0 1px 0 color-mix(in srgb, var(--vscode-foreground) 8%, transparent);';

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
/* Tabs: the strip is glass; the open tab lifts with a soft light and a glass edge. */
.monaco-workbench .editor-group-container > .title, .monaco-workbench .tabs-and-actions-container,
.monaco-workbench .tabs-container, .monaco-workbench .tab, .monaco-workbench .tab-fill,
.monaco-workbench .tab-border-bottom-container {
  background-color: transparent !important;
}
.monaco-workbench .tab.active, .monaco-workbench .tab.selected {
  background-color: color-mix(in srgb, var(--vscode-foreground) 9%, transparent) !important;
  ${edge}
}
/* The active item in the activity bar lifts like the open tab. */
.monaco-workbench .activitybar .action-item.checked .active-item-indicator {
  background-color: color-mix(in srgb, var(--vscode-foreground) 10%, transparent) !important;
  ${edge}
}
/* Modal editors (Settings and others opened as a floating sheet) and dialogs: thick frosted glass,
   so nothing behind them can be read through, with the page behind softly blurred. */
.monaco-workbench .modal-editor-part, .monaco-workbench .monaco-dialog-box {
  ${frost('editor-background', MODAL_TINT)}
  backdrop-filter: blur(40px) saturate(1.9); -webkit-backdrop-filter: blur(40px) saturate(1.9);
  ${edge}
}
.monaco-workbench .monaco-modal-editor-block, .monaco-workbench .monaco-dialog-modal-block {
  backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
}
/* Count badges carry their colour inline; keep them readable at 85%. */
.monaco-workbench .badge .badge-content, .monaco-workbench .monaco-count-badge {
  background-color: color-mix(in srgb, var(--glassit-badge-background) 85%, transparent) !important;
}
.monaco-workbench .activitybar .badge .badge-content {
  background-color: color-mix(in srgb, var(--glassit-activityBarBadge-background) 85%, transparent) !important;
}
/* Monaco redefines the current-line colour inside the editor; keep it, at half strength. */
.monaco-workbench .monaco-editor .view-overlays .current-line {
  background-color: color-mix(in srgb, var(--glassit-editor-lineHighlightBackground) 50%, transparent) !important;
}
/* Controls: frosted glass with a light edge. Text inside stays fully opaque. */
.monaco-workbench .monaco-inputbox, .monaco-workbench .monaco-select-box, .monaco-workbench select,
.monaco-workbench .chat-input-container, .monaco-workbench .suggest-input-container {
  ${frosted} ${edge}
}
.monaco-workbench .monaco-button:not(.secondary):not(.codicon) {
  ${frosted} ${edge}
}
/* Sticky headers: content scrolling under them is blurred away, with no band of colour. */
.monaco-workbench .monaco-tree-sticky-container, .monaco-workbench .monaco-tree-sticky-row,
.monaco-workbench .part.editor .monaco-tree-sticky-container, .monaco-workbench .part.editor .monaco-tree-sticky-row,
.monaco-workbench .part .monaco-list .monaco-tree-sticky-container,
.monaco-workbench .chat-sticky-progress, .monaco-workbench .monaco-editor .sticky-widget,
.monaco-workbench .settings-editor .settings-header {
  ${thickGlass('editor-background', STICKY_TINT)}
}
.monaco-workbench .part.sidebar .monaco-tree-sticky-container, .monaco-workbench .part.sidebar .monaco-tree-sticky-row,
.monaco-workbench .part.auxiliarybar .monaco-tree-sticky-container, .monaco-workbench .chat-sticky-progress {
  ${thickGlass('sideBar-background', STICKY_TINT)}
}
/* Work planes float in the frame: each sheet catches light on its rim. The rim replaces VS Code's
   dark 1px part borders (drawn as gradients), which read as seams on glass. */
.monaco-workbench .part.sidebar, .monaco-workbench .part.auxiliarybar,
.monaco-workbench .part.editor > .content, .monaco-workbench .part.panel {
  background-image: none !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--vscode-foreground) 9%, transparent),
              inset 0 1px 0 color-mix(in srgb, var(--vscode-foreground) 12%, transparent) !important;
}
.monaco-workbench .part.titlebar, .monaco-workbench .part.activitybar, .monaco-workbench .part.statusbar {
  background-image: none !important;
}
/* Webview hosts: the frame element itself stays clear; the pane under it paints the glass. */
.monaco-workbench .webview, .monaco-workbench iframe.webview, .monaco-workbench .webview-container {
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

// Inside every webview: let the pane's glass show through instead of the theme's solid page colour.
const WEBVIEW_CSS = `html, body { background-color: transparent !important; }`;

module.exports = { CSS, WEBVIEW_CSS, MATERIAL, SURFACES, AREAS, TINT, EDITOR_TINT, INPUT_TINT, STICKY_TINT, MODAL_TINT, WIDGET_TINT };
