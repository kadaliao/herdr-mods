// The words in the notifications, in English and Chinese.
const WORDS = {
  title: ["Auto name", "自动命名"],
  asking: ["Looking at your spaces…", "正在看你的空间……"],
  nothing: ["Every name still fits.", "现有的名字都合适，没有改。"],
  changed: ["{list}", "{list}"],
  failed: ["No names this time: {why}", "这次没起成名字：{why}"],
  noModel: ["Only tabs are named: the model is off.", "模型已关闭，只给标签页起名。"],
  paused: ["Paused. Names stay as they are.", "已暂停，名字保持现状。"],
  resumed: ["Running again.", "已继续。"],
  undone: ["{n} names taken back, and paused.", "已收回 {n} 个名字，并暂停。"],
  own: ["Herdr's own name", "恢复默认名"],
};
let at = 0;
export const setLanguage = (name) => { at = name === "zh" ? 1 : 0; };
export const say = (key, values = {}) => WORDS[key][at].replace(/\{(\w+)\}/g, (_all, name) => values[name]);
