// The words in the tooltips, in English and Chinese.
const WORDS = {
  net: ["Download {down}/s, upload {up}/s ({device})", "下载 {down}/s，上传 {up}/s（{device}）"],
  cpu: ["CPU {busy}% busy", "处理器占用 {busy}%"],
  split: [" (apps {user}%, system {system}%)", "（用户 {user}%，系统 {system}%）"],
  load: [", load {load} on {cores} cores", "，负载 {load}，{cores} 核"],
  mem: ["Memory {used} of {total} used", "内存已用 {used}，共 {total}"],
  pressure2: [", pressure is high", "，压力偏高"],
  pressure4: [", pressure is critical", "，压力严重"],
  charging: ["Battery {percent}%, charging", "电池 {percent}%，正在充电"],
  discharging: ["Battery {percent}%", "电池 {percent}%"],
  plugged: ["Battery {percent}%, on power", "电池 {percent}%，已接电源"],
  toFull: [", {left} until full", "，还需 {left} 充满"],
  toEmpty: [", {left} left", "，还能用 {left}"],
  click: ["Click for Activity Monitor", "点击打开活动监视器"],
};
let at = 0;
export const setLanguage = (name) => { at = name === "zh" ? 1 : 0; };
export const say = (key, values = {}) => WORDS[key][at].replace(/\{(\w+)\}/g, (_all, name) => values[name]);
