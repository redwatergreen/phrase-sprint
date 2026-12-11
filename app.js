import {
  KEY, START, GOAL, MODES, TRACKS, SEARCH, dateKey, offsetDate, validateCartridge,
  freshState, rollDay, importCartridge, warmup, listeningDone, bossReward, advance, streak, makeReport
} from './engine.js';

const paths = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  moon: '<path d="M20.5 14a8.8 8.8 0 0 1-10.6-10.6A9 9 0 1 0 20.5 14Z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m10 3-.7 2.5-2 .9-2.4-.9-2 3.5 2 1.6v2.8l-2 1.6 2 3.5 2.4-.9 2 .9.7 2.5h4l.7-2.5 2-.9 2.4.9 2-3.5-2-1.6v-2.8l2-1.6-2-3.5-2.4.9-2-.9L14 3Z"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z"/>',
  battery: '<rect x="2.5" y="7" width="17" height="10" rx="2"/><path d="M22 10v4M6 10v4"/>',
  shield: '<path d="M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Z"/><path d="M9 12h6m-3-3v6"/>',
  headphones: '<path d="M3 14v-3a9 9 0 0 1 18 0v3"/><rect x="3" y="12" width="5" height="8" rx="2"/><rect x="16" y="12" width="5" height="8" rx="2"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 7-7"/><circle cx="12" cy="12" r="1"/>',
  swords: '<path d="m4 4 4 .5 10 10-3.5 3.5-10-10L4 4Zm9 9 7-7 .5-3.5L17 3l-6 6m-1 7-5 5m-2-2 4 4m10-6 4 4m-2-9-7 7"/>',
  play: '<path d="m9 5 11 7-11 7Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  prev: '<path d="m15 6-6 6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
  box: '<path d="M4 8h16v12H4zM3 5h18v4H3zm9 0v15M12 5c-3 1-6 0-5-2s4-1 5 2Zm0 0c3 1 6 0 5-2s-4-1-5 2Z"/>',
  chart: '<path d="M4 18h16M5 14l5-5 4 3 5-6m-4 0h4v4"/>',
  flame: '<path d="M12 22c4 0 7-3 7-7 0-3-1-5-3-7 0 2-1 3-2 4 0-4-2-7-4-10 0 5-5 8-5 13 0 4 3 7 7 7Z"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  external: '<path d="M13 5h6v6m0-6-9 9m7-1v6H5V7h6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  screen: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2c0-3 3-5 8-5s8 2 8 5v2"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  upload: '<path d="M12 17V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
  download: '<path d="M12 4v12m-5-5 5 5 5-5M4 17v3h16v-3"/>'
};
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
const $ = selector => document.querySelector(selector);
const app = $('#app');
const sheet = $('#sheet');
const money = value => '$' + value.toLocaleString('en-US');
const padded = value => String(value).padStart(2, '0');
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

let builtIn;
let db;
let today = dateKey();
let cardIndex = 0;
let selection = '';
let previousDate = '';
let previousSource = '';
let currentSpeech;
let toastTimer;
let priorSalary;
let salaryAnimation;
let prompterIndex = 0;
let rescue = false;

function read() {
  const stored = localStorage.getItem(KEY);
  return stored ? JSON.parse(stored) : freshState();
}

function toast(message) {
  const output = sheet.open ? sheet.querySelector('.dialog-status') : $('#toast');
  const hiddenToast = $('#toast');
  if (output !== hiddenToast) hiddenToast.classList.remove('visible');
  output.textContent = message;
  output.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => output.classList.remove('visible'), 3200);
}

function refreshContext() {
  const source = db.current?.sourceId;
  if (previousDate !== today || previousSource !== source) {
    cardIndex = 0;
    selection = '';
    previousDate = today;
    previousSource = source;
  }
}

async function commit(change, { paint = true, reveal = true } = {}) {
  try {
    const execute = () => {
      const next = read();
      today = dateKey();
      const previousFinish = next.current?.finished && next.current.date === today;
      rollDay(next, builtIn, today);
      const result = change(next);
      const sameActiveSession = next.current?.date === db?.current?.date &&
        next.current?.sourceId === db?.current?.sourceId;
      localStorage.setItem(KEY, JSON.stringify(next));
      db = next;
      refreshContext();
      if (paint || !sameActiveSession) render();
      if (reveal && !previousFinish && db.current?.finished) openReward();
      return result;
    };
    return navigator.locks ? await navigator.locks.request(KEY, execute) : execute();
  } catch (error) {
    toast(error.name === 'QuotaExceededError' ? '本机存储已满，当前操作未保存。' : '保存失败，请检查浏览器的本地存储权限。');
    return null;
  }
}

function action(change, options) {
  const active = db.current;
  return commit(next => {
    if (!active || next.current?.date !== active.date || next.current?.sourceId !== active.sourceId) return;
    advance(next, change);
  }, options);
}

function theme() {
  document.documentElement.dataset.theme = db.theme;
  $('meta[name="theme-color"]').content = db.theme === 'dark' ? '#0B0D10' : '#F8F7F4';
  const control = $('#theme');
  control.innerHTML = icon(db.theme === 'dark' ? 'sun' : 'moon');
  control.title = db.theme === 'dark' ? '切换日间模式' : '切换夜间模式';
  control.setAttribute('aria-label', control.title);
}

function salaryProgress() {
  return Math.min(100, Math.max(0, (db.salary - START) / (GOAL - START) * 100));
}

function progressBar() {
  const percent = salaryProgress();
  return '<div class="progress" role="progressbar" aria-label="训练积分进度" aria-valuenow="' +
    Math.round(percent) + '" aria-valuetext="' + money(db.salary) + '，目标 ' + money(GOAL) +
    '"><i style="--progress:' + percent + '%"></i></div>';
}

function hud(mobile = false) {
  const days = streak(db, today);
  if (mobile) return '<div class="hud-inline"><span>模拟年薪 <b data-salary>' + money(db.salary) +
    '</b></span><span class="mobile-target">目标 ' + money(GOAL) + '</span><span class="streak-inline">' +
    icon('flame') + ' 连胜 ' + days + ' 天</span></div>' + progressBar();
  return '<section class="salary-panel panel" aria-label="虚拟训练积分"><div class="salary-top">' +
    '<span class="small-icon">' + icon('chart') + '</span><h2>虚拟训练积分</h2></div><div class="salary" data-salary>' +
    money(db.salary) + '</div><div class="salary-target"><span>目标 ' + money(GOAL) +
    '</span><span>' + Math.round(salaryProgress()) + '%</span></div>' + progressBar() +
    '<div class="streak"><span>' + icon('flame') + ' 当前连胜</span><span><b>' + days + '</b> 天</span></div></section>';
}

function rail() {
  const s = db.current;
  const cartridge = db.cartridge || builtIn;
  const oldSession = s && s.sourceId !== db.sourceId;
  const total = oldSession ? s.total : cartridge.days.length;
  const completed = oldSession ? s.lesson.day - Number(!s.finished) : db.next;
  const current = s && !s.finished ? s.lesson.day : 0;
  return '<aside class="rail" aria-label="训练概览">' + hud() +
    '<section class="course panel"><div class="rail-title">' + icon('layers') +
    '<h2>卡带进度</h2><span>' + completed + ' / ' + total + ' 天</span></div>' +
    '<div class="course-grid" aria-label="卡带关卡">' +
    Array.from({ length: total }, (_, i) => {
      const day = i + 1;
      const state = day <= completed ? 'done' : day === current ? 'current' : '';
      const label = state === 'done' ? '已通关' : state === 'current' ? '进行中' : '待解锁';
      return '<span class="' + state + '" title="Day ' + day + ' ' + label + '" aria-label="Day ' + day + ' ' + label + '">' +
        (state === 'done' ? icon('check') : padded(day)) + '</span>';
    }).join('') + '</div><p class="cartridge-name">' + esc(oldSession ? s.sourceName : cartridge.cartridge_name) + '</p></section>' +
    '<button class="library-button panel" type="button" data-action="library"><span class="small-icon">' + icon('box') +
    '</span><span><strong>黑话小抄图鉴</strong><small>已解锁 ' + db.jargon.length + ' 张</small></span>' +
    icon('next') + '</button></aside>';
}

function localDate() {
  const [year, month, day] = today.split('-').map(Number);
  return new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' })
    .format(new Date(year, month - 1, day, 12));
}

function modes() {
  return '<div class="mode-strip" role="group" aria-label="今日电量">' +
    Object.entries(MODES).map(([key, mode]) => '<button type="button" class="mode" data-action="mode" data-mode="' +
      key + '" aria-label="' + mode.name + ' ' + mode.time + '" aria-pressed="' + (db.current.mode === key) +
      '">' + icon(mode.icon) + '<span>' + mode.name + '</span><small>' + mode.time + '</small></button>').join('') + '</div>';
}

const steps = [
  ['headphones', '听音开机', '3 分钟', '+$200'],
  ['radar', '对话词句练习', '5 分钟', '+$500'],
  ['swords', 'Boss 语音实战', '10 分钟', '']
];

function step(number, state, content = '', detail = '') {
  const [symbol, title, time, cost] = steps[number - 1];
  const timeLabel = db.current.mode === 'survival' ? '1 分钟' : time;
  const status = {
    active: '<span class="step-time">' + timeLabel + '</span>',
    done: '<span class="step-done">' + icon('check') + ' 已完成</span>',
    locked: '<span class="step-lock" aria-label="待解锁">' + icon('lock') + '</span>'
  }[state];
  const reward = cost || '+$2,000–' + money(db.current.lesson.boss.max_reward);
  return '<section class="step panel ' + state + '" aria-labelledby="step-' + number + '">' +
    '<div class="step-head"><div class="step-icon">' + icon(symbol) + '</div><div class="step-label">' +
    '<span class="step-number">任务 ' + padded(number) + '</span><h3 id="step-' + number + '">' + title +
    '</h3></div><div class="step-meta">' + (state === 'active' ? '<span class="reward-tag">' + reward + '</span>' : '') +
    status + '</div></div>' + (content ? '<div class="step-body">' + content + '</div>' : '') +
    (detail ? '<p class="step-detail">' + detail + '</p>' : '') + '</section>';
}

function voiceCard() {
  const s = db.current;
  const list = warmup(db);
  const index = Math.min(cardIndex, list.length - 1);
  const card = list[index];
  const lit = s.lit.includes(card.id);
  const count = list.filter(item => s.lit.includes(item.id)).length;
  const playing = currentSpeech?.key === card.id + ':simple';
  return '<div class="voice-card" id="voice-card"><div class="voice-top"><span class="phrase-kind">' +
    (card.ammo ? '自定义弹药' : '直球极简版') + '</span><span class="card-count">' + padded(index + 1) +
    ' / ' + padded(list.length) + '</span></div><p class="phrase" lang="en">' + esc(card.simple) + '</p>' +
    (card.cn ? '<p class="translation">' + esc(card.cn) + '</p>' : '') +
    '<div class="voice-controls"><button type="button" class="play-button" data-action="play" data-id="' +
    card.id + '" aria-label="' + (playing ? '停止播放' : '播放英文') + '" title="' +
    (playing ? '停止播放' : '播放英文') + '">' + icon(playing ? 'pause' : 'play') +
    '</button><div class="speed" role="group" aria-label="朗读语速">' +
    [0.8, 1].map(rate => '<button type="button" data-action="rate" data-rate="' + rate +
      '" aria-pressed="' + (db.rate === rate) + '">' + rate.toFixed(1) + '×</button>').join('') +
    '</div><div class="spacer"></div>' +
    (list.length > 1 ? '<div class="card-nav"><button type="button" class="icon-button" data-action="prev" aria-label="上一句"' +
      (index === 0 ? ' disabled' : '') + '>' + icon('prev') + '</button><button type="button" class="icon-button" data-action="next" aria-label="下一句"' +
      (index === list.length - 1 ? ' disabled' : '') + '>' + icon('next') + '</button></div>' : '') + '</div>' +
    (card.native && s.mode !== 'survival' ? '<details class="native"><summary>地道加分版</summary><div>' +
      '<p lang="en">' + esc(card.native) + '</p><button type="button" class="icon-button" data-action="native" aria-label="播放地道加分版">' +
      icon('play') + '</button></div></details>' : '') + '</div><div class="warm-footer">' +
    (list.length > 1 ? '<div class="phrase-dots" role="group" aria-label="选择语音卡">' +
      list.map((item, i) => '<button type="button" data-action="goto" data-index="' + i +
        '" class="' + (s.lit.includes(item.id) ? 'lit' : '') + '" aria-label="第 ' + (i + 1) +
        ' 句' + (s.lit.includes(item.id) ? '，已点亮' : '') + '" aria-current="' + (i === index) + '"><i></i></button>').join('') +
      '<span class="voice-count">已点亮 ' + count + ' / ' + list.length + '</span></div>' : '') +
    '<button class="primary" type="button" data-action="light" data-id="' + card.id + '"' +
    (lit || (s.mode === 'survival' && !s.heard) ? ' disabled' : '') + '>' + icon('check') +
    (lit ? '这一句已点亮' : s.mode === 'survival' ? '跟读完毕，保住连胜' : '跟着大声念完，点亮卡片') + '</button></div>';
}

function reconnaissance() {
  const recon = db.current.lesson.recon;
  const [name] = SEARCH[recon.platform];
  return '<p class="instruction">' + esc(recon.task_desc) + '</p><div class="search-link"><span><small>' +
    esc(name) + '</small><strong lang="en">' + esc(recon.query) + '</strong></span></div>' +
    '<form id="recon-form"><label for="recon-word">记下一句有用的表达</label><div class="chips">' +
    recon.preset_words.map(word => '<button class="chip" type="button" data-action="word" data-word="' + esc(word) +
      '" aria-pressed="' + (selection === word) + '">' + esc(word) + '</button>').join('') +
    '</div><input id="recon-word" name="word" maxlength="150" value="' + esc(selection) +
    '" placeholder="也可以自己输入" autocomplete="off" required><button type="submit" class="primary">保存表达 ' +
    icon('arrow') + '</button></form>';
}

function bossCard() {
  const s = db.current;
  const boss = s.lesson.boss;
  const intro = boss.prompt.split(/[。！？]/)[0].replace(/^扮演/, '');
  const note = esc(s.bossNote);
  return '<div class="boss-intro"><span class="boss-avatar">' + icon('user') + '</span><div><h4>' + esc(boss.name) +
    '</h4><p>' + esc(boss.personality || intro) + '</p></div><div class="boss-metric"><span>' +
    esc(boss.metric_name) + '</span><b>' + esc(boss.initial_metric) + '</b></div></div>' +
    '<p class="twist-note">' + icon('lock') + ' 含隐藏突发反问，提词器内可查看救命卡</p>' +
    '<div class="boss-actions"><button class="secondary" type="button" data-action="boss-copy">' + icon('copy') +
    ' 复制 Boss 指令</button><button class="secondary" type="button" data-action="prompter">' +
    icon('screen') + ' 开启提词器模式</button></div><form id="boss-form">' +
    '<div class="outcome-label"><label for="outcome">战果自评</label><output id="outcome-value" for="outcome">' +
    (s.outcome === null ? '请滑动评分' : s.outcome + '% · +' + money(bossReward(s))) +
    '</output></div><input type="range" id="outcome" min="0" max="100" step="5" value="' +
    (s.outcome ?? 50) + '" aria-describedby="score-help"><div class="range-label" id="score-help"><span>卡壳</span><span>达成目标</span></div>' +
    '<label for="boss-note">卡壳备注 <small>选填</small></label><input type="text" id="boss-note" name="note" value="' +
    note + '" maxlength="220" placeholder="例如：没听懂对方反问"><button type="submit" class="primary" id="settle"' +
    (s.outcome === null ? ' disabled' : '') + '>通关结算 ' + icon('arrow') + '</button></form>';
}

function showSalary() {
  cancelAnimationFrame(salaryAnimation);
  const start = priorSalary ?? db.salary;
  const end = db.salary;
  priorSalary = end;
  if (start === end || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const displays = document.querySelectorAll('[data-salary]');
  const now = performance.now();
  function frame(time) {
    const t = Math.min(1, Math.max(0, (time - now) / 650));
    const amount = Math.round(start + (end - start) * (1 - (1 - t) ** 3));
    displays.forEach(display => { display.textContent = money(amount); });
    if (t < 1) salaryAnimation = requestAnimationFrame(frame);
  }
  frame(now);
}

function render() {
  const focused = document.activeElement;
  const focusAction = app.contains(focused) && focused.dataset.action;
  const focusMode = focusAction && focused.dataset.mode;
  const s = db.current;
  theme();
  $('#mobile-hud').innerHTML = hud(true);
  let mission;
  if (s?.finished) {
    const source = db.cartridge || builtIn;
    const follow = source.days[db.next];
    mission = '<section class="completion panel"><span class="complete-icon">' + icon('check') +
      '</span><h2>今日主线已通关</h2><p>本日年薪增幅 <strong>+' + money(s.reward) + '</strong></p><p>' +
      (follow ? '明日解锁 Day ' + padded(follow.day) + '「' + esc(follow.title) + '」。' : '这套卡带已通关，可随时装填下一套。') +
      '</p><button class="secondary" type="button" data-action="reward">' + icon('box') + ' 查看今日掉落</button></section>';
  } else if (s) {
    const ready = listeningDone(db);
    mission = modes() + '<div class="steps">' + step(1, ready ? 'done' : 'active', ready ? '' : voiceCard()) +
      (s.mode === 'survival' ? '' : step(2, s.recon ? 'done' : ready ? 'active' : 'locked',
        ready && !s.recon ? reconnaissance() : '', s.recon ? '已记录 <b lang="en">' + esc(s.recon) + '</b>' : '')) +
      (s.mode === 'full' ? step(3, ready && s.recon ? 'active' : 'locked', ready && s.recon ? bossCard() : '') : '') + '</div>';
  } else {
    mission = '<section class="completion panel"><span class="complete-icon">' + icon('check') +
      '</span><h2>卡带已通关</h2><p>装填下一套课，继续累积模拟年薪和黑话小抄。</p>' +
      '<button class="primary" type="button" data-action="import">' + icon('upload') + ' 装填新卡带</button></section>';
  }
  app.innerHTML = '<div class="dashboard"><div class="training"><div class="intro"><div class="context">' +
    '<span>' + (s ? 'Day ' + padded(s.lesson.day) + ' / ' + padded(s.total) : '本期结业') + '</span>' +
    '<time datetime="' + today + '">' + localDate() + '</time></div><h1>今日主线</h1>' +
    (s ? '<div class="scenario"><span>' + TRACKS[s.lesson.track] + '</span><p>' + esc(s.lesson.title) + '</p></div>' : '') +
    '</div>' + mission + '</div>' + rail() + '</div>';
  app.setAttribute('aria-busy', 'false');
  $('#ammo').hidden = false;
  if (focusAction) {
    const controls = app.querySelectorAll('[data-action="' + focusAction + '"]');
    const control = Array.from(controls).find(item => !item.disabled && (!focusMode || item.dataset.mode === focusMode));
    control?.focus({ preventScroll: true });
  }
  showSalary();
}

function stopVoice() {
  if (!currentSpeech) return;
  currentSpeech = null;
  window.speechSynthesis?.cancel();
  syncVoice();
}

function syncVoice() {
  const play = $('[data-action="play"]');
  if (!play) return;
  const active = currentSpeech?.key === play.dataset.id + ':simple';
  play.innerHTML = icon(active ? 'pause' : 'play');
  play.title = active ? '停止播放' : '播放英文';
  play.setAttribute('aria-label', play.title);
}

function speak(text, key) {
  if (currentSpeech?.key === key) {
    stopVoice();
    return;
  }
  stopVoice();
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    toast('当前浏览器无法朗读，可看着英文自行跟读。');
    return;
  }
  const speech = new SpeechSynthesisUtterance(text);
  const voices = speechSynthesis.getVoices();
  const voice = voices.find(item => item.lang.toLowerCase() === 'en-us' && item.localService) ||
    voices.find(item => item.lang.toLowerCase() === 'en-us') ||
    voices.find(item => item.lang.toLowerCase().startsWith('en'));
  if (voice) speech.voice = voice;
  speech.lang = voice?.lang || 'en-US';
  speech.rate = db.rate;
  currentSpeech = { key, speech };
  function done(error) {
    if (currentSpeech?.speech !== speech) return;
    currentSpeech = null;
    syncVoice();
    if (error) toast('设备语音暂不可用，可看着英文自行跟读。');
  }
  speech.onend = () => done(false);
  speech.onerror = event => done(event.error !== 'interrupted' && event.error !== 'canceled');
  try {
    speechSynthesis.speak(speech);
    syncVoice();
  } catch {
    done(true);
  }
}

function moveCard(index) {
  const list = warmup(db);
  cardIndex = Math.max(0, Math.min(index, list.length - 1));
  stopVoice();
  render();
}

function openSheet(title, body, className = '', preserve = false) {
  sheet.className = className;
  sheet.innerHTML = '<header class="dialog-head"><h2 id="dialog-title">' + title + '</h2>' +
    '<button type="button" class="icon-button" data-action="close" aria-label="关闭">' +
    icon('close') + '</button></header><p class="dialog-status" role="status"></p>' + body;
  if (!sheet.open) sheet.showModal();
  else if (!preserve) sheet.querySelector('[data-action="close"]')?.focus();
}

function openReward() {
  const s = db.current;
  if (!s?.drop) return;
  stopVoice();
  const card = s.drop;
  openSheet('今日通关', '<div class="reward-box"><div class="reward-animation" aria-hidden="true">' +
    icon('box') + '</div><p class="gold reward-amount">+' + money(s.reward) + '</p><p>' +
    (s.duplicateDrop ? '今日黑话掉落 · 已收录在图鉴' : '已解锁一张黑话小抄') + '</p></div>' +
    jargonCard(card) + '<button type="button" class="primary" data-action="close">收下 ' + icon('check') + '</button>', 'reward-sheet');
}

function jargonCard(card) {
  return '<article class="jargon-card"><span class="rarity ' + card.rarity.toLowerCase() + '">' +
    card.rarity + '</span><h3 lang="en">' + esc(card.en) + '</h3><p>' + esc(card.literal) +
    '</p><p>' + esc(card.real_meaning) + '</p></article>';
}

function openLibrary() {
  openSheet('黑话小抄图鉴', db.jargon.length ? '<div class="library-grid">' +
    [...db.jargon].reverse().map(jargonCard).join('') + '</div>' :
    '<p class="empty-state">完成今日主线后，就能解锁第一张小抄。</p><button type="button" class="primary" data-action="close">返回今日主线</button>');
}

function openSettings() {
  openSheet('设置', '<div class="settings-list">' +
    '<button class="secondary" type="button" data-action="report">' + icon('download') + ' 导出战报 ' + icon('next') + '</button>' +
    '<button class="secondary" type="button" data-action="import">' + icon('upload') + ' 装填新卡带 ' + icon('next') + '</button>' +
    '</div><p class="hint">训练记录和卡带保存在当前设备的浏览器中。</p>');
}

function openImport() {
  openSheet('装填新卡带', '<form id="import-form"><label for="cartridge-json">粘贴 JSON 卡带</label>' +
    '<p class="hint">新卡带从 Day 1 开始。已经开始的今日任务照常进行，历史战报、年薪、连胜和图鉴继续保留。</p>' +
    '<textarea id="cartridge-json" name="json" rows="9" placeholder="{ &quot;cartridge_name&quot;: … }" required spellcheck="false"></textarea>' +
    '<p class="form-error" role="alert"></p><button type="submit" class="primary">' + icon('upload') + ' 校验并装填</button></form>');
}

function openAmmo() {
  openSheet('白天装弹', '<form id="ammo-form"><label for="ammo-en">英文短句</label>' +
    '<input id="ammo-en" name="en" lang="en" placeholder="例如：Let me get back to you." maxlength="300" required>' +
    '<label for="ammo-cn">中文备注 <small>选填</small></label>' +
    '<input id="ammo-cn" name="cn" placeholder="例如：我确认一下再回复你。" maxlength="220">' +
    '<p class="hint">从明天起加入听音开机。保命模式仍只练第一句核心黑话。</p>' +
    '<p class="form-error" role="alert"></p><button type="submit" class="primary">＋ 存入弹药</button></form>');
}

function openPrompter(reset) {
  if (reset) {
    prompterIndex = 0;
    rescue = false;
  }
  const boss = db.current?.lesson.boss;
  if (!boss) return;
  const line = rescue ? boss.twist.rescue_line : boss.teleprompter[prompterIndex];
  openSheet('Boss 提词器', '<div class="prompter-content"><span class="prompter-count">' +
    (rescue ? '突发反问 · 救命卡' : '提词 ' + padded(prompterIndex + 1) + ' / ' + padded(boss.teleprompter.length)) +
    '</span>' + (rescue ? '<p class="rescue-trigger">' + esc(boss.twist.trigger) + '</p>' : '') +
    '<p class="prompter-line" lang="en">' + esc(line) + '</p></div><div class="prompter-actions">' +
    '<button type="button" class="secondary" data-action="prompt-prev" aria-label="上一张提词"' +
    (rescue || prompterIndex === 0 ? ' disabled' : '') + '>' + icon('prev') + '</button>' +
    '<button type="button" class="secondary" data-action="rescue">' + (rescue ? '返回提词' : '查看救命卡') + '</button>' +
    '<button type="button" class="secondary" data-action="prompt-next" aria-label="下一张提词"' +
    (rescue || prompterIndex === boss.teleprompter.length - 1 ? ' disabled' : '') + '>' +
    icon('next') + '</button></div>', 'prompter-sheet', true);
}

function showCopyFallback(title, text) {
  openSheet(title, '<p class="hint">自动复制不可用，可从下方直接选中复制。</p>' +
    '<label class="sr-only" for="copy-text">待复制文本</label><textarea id="copy-text" rows="10" readonly>' +
    esc(text) + '</textarea>');
  const field = $('#copy-text');
  field.focus();
  field.select();
}

function copy(text, title, success) {
  try {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(success), () => showCopyFallback(title, text));
      return;
    }
    const temporary = document.createElement('textarea');
    temporary.value = text;
    temporary.className = 'sr-only';
    (sheet.open ? sheet : document.body).append(temporary);
    temporary.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } finally {
      temporary.remove();
    }
    if (copied) toast(success);
    else showCopyFallback(title, text);
  } catch {
    showCopyFallback(title, text);
  }
}

function copyPrompt() {
  const boss = db.current.lesson.boss;
  const prompt = boss.prompt + '\n\n角色初始状态：' + boss.metric_name + ' ' + boss.initial_metric +
    '。用英语进行语音对话，每次只问一个问题并等待我回答。' +
    '\n突发剧情触发规则：在第 2–3 次学员回答后，结合上下文突然抛出下方反问，且只触发一次。' +
    '把反问用简单英文问出来，不给答案或提示。\n' + boss.twist.trigger +
    '\n收尾规则：在我说 “Let’s wrap up” 时结束角色扮演，用中文点评一句做得好的表达和一句可改进的表达。现在请用角色口吻开始。';
  copy(prompt, 'Boss 指令', 'Boss 指令已复制');
}

function selectedCard() {
  const cards = warmup(db);
  return cards[Math.min(cardIndex, cards.length - 1)];
}

async function markCard(id) {
  const before = cardIndex;
  const activeDate = db.current.date;
  const activeSource = db.current.sourceId;
  stopVoice();
  await commit(next => {
    if (next.current?.date !== activeDate || next.current?.sourceId !== activeSource) return;
    advance(next, { type: 'light', id });
    if (!next.current.finished && !listeningDone(next)) {
      const cards = warmup(next);
      const nextIndex = cards.findIndex((card, i) => i > before && !next.current.lit.includes(card.id));
      cardIndex = nextIndex < 0 ? cards.findIndex(card => !next.current.lit.includes(card.id)) : nextIndex;
    }
  });
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-action]');
  if (!button || !db) return;
  const { action: type, id } = button.dataset;
  switch (type) {
    case 'mode':
      stopVoice();
      cardIndex = 0;
      await action({ type, mode: button.dataset.mode });
      break;
    case 'prev': moveCard(cardIndex - 1); break;
    case 'next': moveCard(cardIndex + 1); break;
    case 'goto': moveCard(Number(button.dataset.index)); break;
    case 'play': {
      const card = selectedCard();
      speak(card.simple, card.id + ':simple');
      if (db.current.mode === 'survival' && !db.current.heard) {
        await action({ type: 'heard' }, { paint: false });
        const confirm = $('[data-action="light"]');
        if (confirm && db.current.heard) confirm.disabled = false;
      }
      break;
    }
    case 'native': {
      const card = selectedCard();
      speak(card.native, card.id + ':native');
      break;
    }
    case 'rate':
      stopVoice();
      await commit(next => { next.rate = Number(button.dataset.rate); }, { paint: false });
      document.querySelectorAll('[data-action="rate"]').forEach(item => {
        item.setAttribute('aria-pressed', String(Number(item.dataset.rate) === db.rate));
      });
      break;
    case 'light': await markCard(id); break;
    case 'word':
      selection = button.dataset.word;
      $('#recon-word').value = selection;
      updateChips();
      break;
    case 'boss-copy':
      copyPrompt();
      await action({ type: 'boss-open' }, { paint: false });
      break;
    case 'prompter':
      stopVoice();
      openPrompter(true);
      await action({ type: 'boss-open' }, { paint: false });
      break;
    case 'prompt-prev':
    case 'prompt-next':
    case 'rescue': {
      if (type === 'rescue') rescue = !rescue;
      else prompterIndex += type === 'prompt-prev' ? -1 : 1;
      openPrompter(false);
      const replacement = sheet.querySelector('[data-action="' + type + '"]');
      (replacement.disabled ? sheet.querySelector('[data-action="rescue"]') : replacement).focus();
      break;
    }
    case 'close': sheet.close(); break;
    case 'reward': openReward(); break;
    case 'library': openLibrary(); break;
    case 'import': openImport(); break;
    case 'report': copy(makeReport(db, today), '训练战报', '最近 30 天的战报已复制'); break;
  }
});

function updateChips() {
  document.querySelectorAll('[data-action="word"]').forEach(item => {
    item.setAttribute('aria-pressed', String(item.dataset.word === selection));
  });
}

document.addEventListener('input', event => {
  const control = event.target;
  if (control.id === 'recon-word') {
    selection = control.value;
    updateChips();
  }
  if (control.id === 'outcome') {
    const outcome = Number(control.value);
    const reward = bossReward({ ...db.current, outcome });
    $('#outcome-value').textContent = outcome + '% · +' + money(reward);
    control.setAttribute('aria-valuetext', outcome + '%，奖励 ' + money(reward));
    $('#settle').disabled = false;
    action({ type: 'outcome', value: outcome }, { paint: false });
  }
  if (control.id === 'boss-note') {
    action({ type: 'boss-note', note: control.value }, { paint: false });
  }
});

document.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  const fields = new FormData(form);
  const error = form.querySelector('.form-error');
  switch (form.id) {
    case 'recon-form':
      if (fields.get('word').trim()) await action({ type: 'recon', word: fields.get('word') });
      else $('#recon-word').focus();
      break;
    case 'boss-form':
      await action({ type: 'boss-note', note: fields.get('note') }, { paint: false });
      await action({ type: 'settle' });
      break;
    case 'ammo-form': {
      const en = fields.get('en').trim();
      if (!en) {
        error.textContent = '请输入英文短句。';
        return;
      }
      const saved = await commit(next => {
        next.ammo.push({ id: 'ammo-' + uniqueId(), en, cn: fields.get('cn').trim(), date: today, due: offsetDate(today, 1) });
        return true;
      });
      if (saved) {
        sheet.close();
        toast('装弹成功，明天加入听音开机');
      }
      break;
    }
    case 'import-form': {
      let data;
      try {
        data = JSON.parse(fields.get('json'));
      } catch {
        error.textContent = 'JSON 格式有误。请检查引号、末尾逗号及注释。';
        return;
      }
      try {
        validateCartridge(data);
      } catch (problem) {
        error.textContent = problem.message;
        return;
      }
      const result = await commit(next => importCartridge(next, data, today, uniqueId()) ? 'now' : 'later');
      if (result) {
        sheet.close();
        toast(result === 'now' ? '新卡带装填完成，已切换到 Day 1' : '新卡带已保存，将于下一训练日启用');
      }
      break;
    }
  }
});

function uniqueId() {
  return window.crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
}

$('#theme').addEventListener('click', () => commit(next => {
  next.theme = next.theme === 'dark' ? 'light' : 'dark';
}, { paint: false }).then(() => { if (db) theme(); }));
$('#settings').innerHTML = icon('settings');
$('#settings').addEventListener('click', () => { if (db) openSettings(); });
$('#ammo').addEventListener('click', openAmmo);

let swipe;
app.addEventListener('touchstart', event => {
  if (!event.target.closest('#voice-card') || !db.current || db.current.mode === 'survival') return;
  const point = event.touches[0];
  swipe = { x: point.clientX, y: point.clientY };
}, { passive: true });
app.addEventListener('touchend', event => {
  if (!swipe) return;
  const point = event.changedTouches[0];
  const dx = point.clientX - swipe.x;
  const dy = point.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) moveCard(cardIndex + (dx < 0 ? 1 : -1));
});
app.addEventListener('touchcancel', () => { swipe = null; });

function refreshDate() {
  if (!db || dateKey() === today) return;
  stopVoice();
  if (sheet.open) sheet.close();
  commit(() => {}, { reveal: false });
}

document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDate(); });
setInterval(refreshDate, 15000);
window.addEventListener('storage', event => {
  if (event.key !== KEY) return;
  try {
    db = read();
    if (db.current?.date && db.current.date !== previousDate && sheet.open) sheet.close();
    refreshContext();
    render();
  } catch {
    toast('无法读取另一个窗口保存的进度。');
  }
});

async function init() {
  try {
    const response = await fetch('./cartridge.json');
    if (!response.ok) throw new Error('卡带读取失败');
    builtIn = validateCartridge(await response.json());
    const loaded = await commit(() => true, { reveal: false });
    if (!loaded) throw new Error('存储读取失败');
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  } catch {
    app.setAttribute('aria-busy', 'false');
    app.innerHTML = '<section class="completion panel"><h1>训练终端暂未启动</h1>' +
      '<p>请通过本地静态服务器或 HTTPS 打开，并确认浏览器允许站点使用本地存储。</p>' +
      '<a class="primary" href="./">重新载入</a></section>';
  }
}

init();
