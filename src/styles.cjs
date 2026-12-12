// Glass styles added to every VS Code window while GlassIt is on.
// The whole window reads as one sheet of glass: each part keeps a thin tint of its theme colour.
// Only backgrounds change; text, icons and borders keep their full colour.

const TINT = 18;          // window parts: title bar, activity bar, side bars, tabs, panel, status bar
const EDITOR_TINT = 22;   // editor and terminal, a touch more so long reading stays comfortable
const WIDGET_TINT = 70;   // menus, command palette, hovers: frosted, they float above code

const tint = (variable, percent) =>
  `background-color: color-mix(in srgb, var(${variable}) ${percent}%, transparent) !important;`;
const frosted = 'backdrop-filter: blur(30px) saturate(1.8); -webkit-backdrop-filter: blur(30px) saturate(1.8);';

const CLEAR = [
  'html', 'body', '.monaco-workbench', '.monaco-workbench .part', '.monaco-workbench .monaco-grid-view',
  '.monaco-workbench .split-view-view', '.monaco-workbench .pane-header', '.monaco-workbench .composite.title',
  '.monaco-workbench .monaco-list', '.monaco-workbench .monaco-list-rows', '.monaco-workbench .monaco-tl-twistie',
  '.monaco-workbench .part.editor > .content', '.monaco-workbench .editor-group-container',
  '.monaco-workbench .editor-group-container > .title', '.monaco-workbench .tabs-container',
  '.monaco-workbench .tab', '.monaco-workbench .breadcrumbs-control', '.monaco-workbench .breadcrumbs-below-tabs',
  '.monaco-workbench .monaco-editor', '.monaco-workbench .monaco-editor-background',
  '.monaco-workbench .monaco-editor .margin', '.monaco-workbench .monaco-editor .minimap',
  '.monaco-workbench .integrated-terminal', '.monaco-workbench .terminal-outer-container',
  '.monaco-workbench .terminal-wrapper', '.monaco-workbench .terminal-groups-container',
  '.monaco-workbench .xterm', '.monaco-workbench .xterm-viewport', '.monaco-workbench .xterm-screen',
  '.monaco-workbench .welcomePageContainer', '.monaco-workbench .settings-editor',
];

const CSS = `
${CLEAR.join(',\n')} {
  background-color: transparent !important;
}
.monaco-workbench .part.titlebar { ${tint('--vscode-titleBar-activeBackground', TINT)} }
.monaco-workbench .part.titlebar.inactive { ${tint('--vscode-titleBar-inactiveBackground', TINT)} }
.monaco-workbench .part.activitybar { ${tint('--vscode-activityBar-background', TINT)} }
.monaco-workbench .part.sidebar, .monaco-workbench .part.auxiliarybar { ${tint('--vscode-sideBar-background', TINT)} }
.monaco-workbench .tab.active { ${tint('--vscode-tab-activeBackground', TINT + 10)} }
.monaco-workbench .editor-group-container .editor-container { ${tint('--vscode-editor-background', EDITOR_TINT)} }
.monaco-workbench .monaco-editor .sticky-widget { ${tint('--vscode-editor-background', 85)} ${frosted} }
.monaco-workbench .part.panel { ${tint('--vscode-panel-background', EDITOR_TINT)} }
.monaco-workbench .part.statusbar { ${tint('--vscode-statusBar-background', TINT)} }
.monaco-workbench .quick-input-widget, .monaco-workbench .monaco-menu-container .monaco-menu,
.monaco-workbench .context-view .monaco-menu, .monaco-workbench .monaco-hover,
.monaco-workbench .notifications-toasts .notification-toast, .monaco-workbench .notifications-center,
.monaco-workbench .suggest-widget, .monaco-workbench .monaco-editor .find-widget,
.monaco-workbench .monaco-editor .parameter-hints-widget {
  ${tint('--vscode-editorWidget-background', WIDGET_TINT)} ${frosted}
}
`;

module.exports = { CSS, TINT, EDITOR_TINT, WIDGET_TINT };
