// Glass styles for every VS Code window while GlassIt is on. One style, tuned by comparing captures
// over a real desktop. Only backgrounds change: text, icons, selections, diff and git colours keep
// the theme's exact colours.
//
// Three layers, so each part reads at a glance:
//   frame   title bar, activity bar, status bar        almost clear glass
//   planes  side bars, chat, editor, panel, terminal   sheets of glass with a light rim
//   floats  menus, hovers, palette, Settings sheet     thick frosted glass that hides what is behind
// plus controls (inputs, buttons, the open tab) as clear frosted glass with a light edge.
//
// How: the theme's background variables are made clear, so nested layers never stack into a solid
// colour, and each area is tinted exactly once. The variable lists come from scanning every VS Code
// stylesheet (src/audit.cjs).

const FRAME_TINT = 26;    // frame: % of the theme colour over the glass
const PLANE_TINT = 40;    // work planes
const STICKY_TINT = 85;   // sticky headers: thick enough to hide what scrolls under them
const FLOAT_TINT = 45;    // floating layers and modal sheets, with strong blur
const MATERIAL = 'under-window';   // macOS glass material behind the window

// Each area, tinted once with its own theme colour.
const AREAS = [
  ['.part.titlebar', 'titleBar-activeBackground', FRAME_TINT],
  ['.part.titlebar.inactive', 'titleBar-inactiveBackground', FRAME_TINT],
  ['.part.activitybar', 'activityBar-background', FRAME_TINT],
  ['.part.statusbar', 'statusBar-background', FRAME_TINT],
  ['.part.sidebar', 'sideBar-background', PLANE_TINT],
  ['.part.auxiliarybar', 'sideBar-background', PLANE_TINT],
  ['.part.editor > .content', 'editor-background', PLANE_TINT],
  ['.part.panel', 'panel-background', PLANE_TINT],
];

// Background variables that only fill an area: clear, so the area's single tint shows.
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
  // Sticky headers get their thick glass from the rules below, not from these variables.
  'editorStickyScroll-background', 'sideBarStickyScroll-background', 'terminalStickyScroll-background',
  'outputViewStickyScroll-background', 'peekViewEditorStickyScroll-background',
];
// Floating layers: frosted at FLOAT_TINT.
const FLOAT_VARS = [
  'editorWidget-background', 'editorHoverWidget-background', 'editorHoverWidget-statusBarBackground',
  'editorSuggestWidget-background', 'menu-background', 'inlineChat-background', 'notifications-background',
  'notificationCenterHeader-background', 'commandCenter-background', 'editorActionList-background',
  'peekViewTitle-background', 'peekViewResult-background', 'peekViewEditor-background', 'debugToolBar-background',
  'quickInput-background',
];
// Colours that carry meaning: kept, at a strength that still reads on glass.
const KEPT_VARS = {
  'editor-lineHighlightBackground': 50, 'textPreformat-background': 35, 'textCodeBlock-background': 35,
  'badge-background': 85, 'activityBarBadge-background': 85, 'button-background': 80, 'button-hoverBackground': 85,
  'list-inactiveSelectionBackground': 60, 'list-inactiveFocusBackground': 60,
};
// Text boxes and dropdowns: a light frost made from the theme's text colour, never a dark block.
const CONTROL_VARS = [
  'input-background', 'dropdown-background', 'inlineChatInput-background', 'agentsChatInput-background',
  'editorCommentsWidget-replyInputBackground', 'checkbox-background', 'settings-textInputBackground',
  'settings-numberInputBackground', 'settings-dropdownBackground', 'settings-checkboxBackground',
];

const SURFACES = Object.fromEntries([
  ...CLEAR_VARS.map(v => [v, 0]), ...FLOAT_VARS.map(v => [v, FLOAT_TINT]), ...Object.entries(KEPT_VARS),
]);

// A variable cannot refer to itself, so the theme's value is kept under a private name on the
// workbench, and the theme variable is redefined just below it from that copy.
const name = key => '--glassit-' + key.replace(/[^a-z0-9]+/gi, '-');
const saved = [...new Set([...Object.keys(SURFACES), ...AREAS.map(a => a[1])])];
const keep = saved.map(key => `${name(key)}: var(--vscode-${key});`).join('\n  ');
const mix = (key, percent) => `color-mix(in srgb, var(${name(key)}) ${percent}%, transparent)`;
const lightFrost = 'color-mix(in srgb, var(--vscode-foreground) 7%, transparent)';
const glass = [
  ...Object.entries(SURFACES).map(([key, percent]) =>
    `--vscode-${key}: ${percent ? mix(key, percent) : 'transparent'} !important;`),
  ...CONTROL_VARS.map(key => `--vscode-${key}: ${lightFrost} !important;`),
].join('\n  ');
const areas = AREAS.map(([selector, key, percent]) =>
  `.monaco-workbench ${selector} { background-color: ${mix(key, percent)} !important; }`).join('\n');

const blur = px => `backdrop-filter: blur(${px}px) saturate(1.8); -webkit-backdrop-filter: blur(${px}px) saturate(1.8);`;
// A hairline of light on the edge, the way glass catches light. Follows the theme's text colour.
const edge = 'box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--vscode-foreground) 12%, transparent), inset 0 1px 0 color-mix(in srgb, var(--vscode-foreground) 8%, transparent);';
// Sticky headers: lists scroll on their own layer, out of reach of backdrop blur, so the header must
// hide them with colour. It is the grey the glass itself reads as (theme colour lifted with 18% of
// the text colour), so it looks like thicker glass rather than a dark band.
const thick = key => `background-color: color-mix(in srgb, color-mix(in srgb, var(--vscode-foreground) 18%, var(${name(key)})) ${STICKY_TINT}%, transparent) !important; ${blur(24)}`;
// Floating sheets: a light theme tint with a little light, separated by strong blur, never black.
const sheet = key => `background-color: color-mix(in srgb, var(--vscode-foreground) 4%, ${mix(key, FLOAT_TINT)}) !important;`;

const CSS = `
.monaco-workbench {
  ${keep}
}
.monaco-workbench > * {
  ${glass}
}

/* Layers that paint a fixed colour instead of a theme variable. */
html, body, .monaco-workbench, .monaco-workbench .part, .monaco-workbench .monaco-grid-view,
.monaco-workbench .split-view-view, .monaco-workbench .editor-group-container,
.monaco-workbench .editor-container, .monaco-workbench .monaco-editor, .monaco-workbench .monaco-editor-background,
.monaco-workbench .monaco-editor .margin, .monaco-workbench .monaco-editor .minimap,
.monaco-workbench .monaco-editor .overflow-guard,
.monaco-workbench .xterm, .monaco-workbench .xterm-viewport, .monaco-workbench .xterm-screen,
.monaco-workbench .xterm-scrollable-element, .monaco-workbench .integrated-terminal,
.monaco-workbench .terminal-wrapper, .monaco-workbench .terminal-outer-container,
.monaco-workbench .terminal-groups-container,
.monaco-workbench .webview, .monaco-workbench iframe.webview, .monaco-workbench .webview-container {
  background-color: transparent !important;
}

/* Frame and planes. VS Code draws part borders and title bars as gradients; on glass they read as
   dark seams, so planes get a light rim instead. */
${areas}
.monaco-workbench .part, .monaco-workbench .part > .composite.title { background-image: none !important; }
.monaco-workbench .part.sidebar, .monaco-workbench .part.auxiliarybar,
.monaco-workbench .part.editor > .content, .monaco-workbench .part.panel {
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--vscode-foreground) 9%, transparent),
              inset 0 1px 0 color-mix(in srgb, var(--vscode-foreground) 12%, transparent) !important;
}

/* Tabs: the strip is glass; the open tab and the active activity bar item lift with a soft light. */
.monaco-workbench .editor-group-container > .title, .monaco-workbench .tabs-and-actions-container,
.monaco-workbench .tabs-container, .monaco-workbench .tab, .monaco-workbench .tab-fill,
.monaco-workbench .tab-border-bottom-container {
  background-color: transparent !important;
}
.monaco-workbench .tab.active, .monaco-workbench .tab.selected {
  background-color: color-mix(in srgb, var(--vscode-foreground) 9%, transparent) !important;
  ${edge}
}
.monaco-workbench .activitybar .action-item.checked .active-item-indicator {
  background-color: color-mix(in srgb, var(--vscode-foreground) 10%, transparent) !important;
  ${edge}
}

/* Controls: clear frosted glass with a light edge. */
.monaco-workbench .monaco-inputbox, .monaco-workbench .monaco-select-box, .monaco-workbench select,
.monaco-workbench .chat-input-container, .monaco-workbench .suggest-input-container,
.monaco-workbench .monaco-button:not(.secondary):not(.codicon) {
  ${blur(32)} ${edge}
}

/* Colours with meaning, set inline or inside the editor, kept at reduced strength. */
.monaco-workbench .monaco-editor .view-overlays .current-line {
  background-color: ${mix('editor-lineHighlightBackground', 50)} !important;
}
.monaco-workbench .badge .badge-content, .monaco-workbench .monaco-count-badge {
  background-color: ${mix('badge-background', 85)} !important;
}
.monaco-workbench .activitybar .badge .badge-content {
  background-color: ${mix('activityBarBadge-background', 85)} !important;
}

/* Sticky headers: thick glass, never text over text. */
.monaco-workbench .monaco-tree-sticky-container, .monaco-workbench .monaco-tree-sticky-row,
.monaco-workbench .part .monaco-list .monaco-tree-sticky-container,
.monaco-workbench .part.editor .monaco-tree-sticky-container, .monaco-workbench .part.editor .monaco-tree-sticky-row,
.monaco-workbench .monaco-editor .sticky-widget, .monaco-workbench .settings-editor .settings-header {
  ${thick('editor-background')}
}
.monaco-workbench .part.sidebar .monaco-tree-sticky-container, .monaco-workbench .part.sidebar .monaco-tree-sticky-row,
.monaco-workbench .part.auxiliarybar .monaco-tree-sticky-container,
.monaco-workbench .chat-sticky-progress:not(.hidden):not(:empty) {
  ${thick('sideBar-background')}
}

/* Floating layers: frosted glass with a light edge. */
.monaco-workbench .quick-input-widget, .monaco-workbench .monaco-menu-container .monaco-menu,
.monaco-workbench .context-view .monaco-menu, .monaco-workbench .monaco-hover, .monaco-workbench .action-widget,
.monaco-workbench .notifications-toasts .notification-toast, .monaco-workbench .notifications-center,
.monaco-workbench .suggest-widget, .monaco-workbench .monaco-editor .find-widget,
.monaco-workbench .monaco-editor .parameter-hints-widget {
  ${blur(32)} ${edge}
}
/* Small toolbars that float over other content, such as the chat tip's previous/next bar. */
.monaco-workbench .chat-tip-widget .chat-tip-toolbar > .monaco-toolbar {
  ${sheet('editorWidget-background')}
  ${blur(32)} ${edge}
}

/* Settings and other modal sheets, and dialogs: frosted so nothing behind reads through; the window
   behind is softly blurred. */
.monaco-workbench .modal-editor-part, .monaco-workbench .monaco-dialog-box {
  ${sheet('editor-background')}
  ${blur(40)} ${edge}
}
.monaco-workbench .monaco-modal-editor-block, .monaco-workbench .monaco-dialog-modal-block {
  ${blur(6)}
}
`;

// Inside every webview: let the pane's glass show through instead of the theme's solid page colour.
const WEBVIEW_CSS = 'html, body { background-color: transparent !important; }';

module.exports = { CSS, WEBVIEW_CSS, MATERIAL, SURFACES, AREAS, FRAME_TINT, PLANE_TINT, STICKY_TINT, FLOAT_TINT };
