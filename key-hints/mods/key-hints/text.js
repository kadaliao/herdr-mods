// The words beside the keys, in English and Chinese.
const WORDS = {
  "space.new": ["New space", "新建空间"],
  "space.close": ["Close space", "关闭空间"],
  "space.select": ["Go to this space", "切到这个空间"],
  "space.step": ["Switch spaces", "切换空间"],
  "tab.new": ["New tab", "新建标签页"],
  "tab.close": ["Close tab", "关闭标签页"],
  "tab.select": ["Go to this tab", "切到这个标签页"],
  "tab.step": ["Switch tabs", "切换标签页"],
  "agent.step": ["Switch agents", "切换 agent"],
  "pane.split:right": ["Split right", "向右分屏"],
  "pane.split:down": ["Split down", "向下分屏"],
  "pane.close": ["Close pane", "关闭分屏"],
  "pane.zoom": ["Zoom pane", "放大分屏"],
  "pane.unzoom": ["Show all panes", "显示全部分屏"],
  "pane.go": ["Move between panes", "在分屏间移动"],
  sidebar: ["Show or hide sidebar", "显示或隐藏侧栏"],
  panel: ["Show or hide panel", "显示或隐藏面板"],
  "app.settings": ["Settings", "设置"],
  paused: ["Key hints paused", "快捷键提示已暂停"],
  resumed: ["Key hints are back on", "快捷键提示已恢复"],
};
let at = 0;
export const setLanguage = (name) => { at = name === "zh" ? 1 : 0; };
export const say = (key) => WORDS[key][at];
