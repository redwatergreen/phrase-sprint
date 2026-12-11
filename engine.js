export const KEY = 'phrase-sprint-demo.v1';
export const START = 60000;
export const GOAL = 150000;
export const MODES = {
  full: { name: '满血模式', short: '满血', time: '15 min', icon: 'bolt' },
  low: { name: '残血模式', short: '残血', time: '5 min', icon: 'battery' },
  survival: { name: '阵亡保命', short: '保命', time: '1 min', icon: 'shield' }
};
export const TRACKS = {
  team_sync: '团队协作', tech: '技术沟通', planning: '日程规划',
  feedback: '反馈与改进', weekend: '周末实战'
};
export const SEARCH = {
  demo: ['虚构对话 · Fictional dialogue']
};
const RARITY_WEIGHT = { R: 60, SR: 30, SSR: 10 };

export function dateKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-');
}

export function offsetDate(key, days) {
  const [year, month, day] = key.split('-').map(Number);
  return dateKey(new Date(year, month - 1, day + days, 12));
}

const nonempty = value => typeof value === 'string' && Boolean(value.trim());
const dict = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
const has = (object, key) => Object.hasOwn(object, key);
const strings = (object, keys) => dict(object) && keys.every(key => nonempty(object[key]));
const listOfText = (list, min, max) => Array.isArray(list) && list.length >= min &&
  list.length <= max && list.every(nonempty);

export function validateCartridge(data) {
  function require(condition, message) {
    if (!condition) throw new Error(message);
  }
  require(strings(data, ['cartridge_name', 'version']), '请填写 cartridge_name 和 version。');
  require(Array.isArray(data.days) && data.days.length > 0, 'days 至少需要包含 1 天。');
  data.days.forEach((day, i) => {
    const label = 'Day ' + (i + 1) + '：';
    require(dict(day) && day.day === i + 1 && nonempty(day.title) && has(TRACKS, day.track),
      label + 'day 必须从 1 起连续编号，并提供有效的 track 和 title。');
    require(Array.isArray(day.cards) && day.cards.length === 3 &&
      day.cards.every(card => strings(card, ['simple', 'native', 'cn'])),
      label + 'cards 需要 3 张卡，每张包含 simple、native 和 cn。');
    const recon = day.recon;
    require(strings(recon, ['query', 'task_desc']) && has(SEARCH, recon.platform) &&
      listOfText(recon.preset_words, 3, 3), label + 'recon 需要有效的练习来源、示例对话、任务和 3 个短语。');
    const boss = day.boss;
    require(strings(boss, ['name', 'metric_name', 'initial_metric', 'prompt']) &&
      listOfText(boss.teleprompter, 3, 4) && strings(boss.twist, ['trigger', 'rescue_line']) &&
      Number.isInteger(boss.max_reward) && boss.max_reward >= 2000 && boss.max_reward <= 5000,
      label + 'boss 需要角色、指标及初始值、指令、3–4 条提词、突发剧情和 2000–5000 的整数奖励。');
  });
  require(Array.isArray(data.jargon_pool) && data.jargon_pool.length > 0 &&
    data.jargon_pool.every(item => strings(item, ['en', 'literal', 'real_meaning']) && has(RARITY_WEIGHT, item.rarity)),
    'jargon_pool 至少需要 1 张黑话卡，稀有度为 R、SR 或 SSR。');
  const keys = data.jargon_pool.map(jargonKey);
  require(new Set(keys).size === keys.length, 'jargon_pool 中有重复的英文卡片。');
  return data;
}

export function freshState() {
  return {
    salary: START, theme: 'dark', rate: 1, mode: 'full', cartridge: null,
    sourceId: 'builtin', next: 0, current: null, history: [], attempts: [], jargon: [], ammo: []
  };
}

function getDefault(db, cartridge) {
  return db.cartridge || cartridge;
}

function newSession(db, cartridge, date) {
  const source = getDefault(db, cartridge);
  const lesson = source.days[db.next];
  if (!lesson) return null;
  return {
    date, lesson, sourceId: db.sourceId, sourceName: source.cartridge_name, pool: source.jargon_pool,
    total: source.days.length, lit: [], heard: false, recon: '', listeningPaid: false,
    bossOpened: false, outcome: null, bossNote: '', finished: false,
    reward: 0, drop: null, duplicateDrop: false, mode: db.mode
  };
}

export function rollDay(db, cartridge, date) {
  if (db.current?.date === date) return false;
  const previous = db.current;
  if (previous && !previous.finished && (hasActivity(previous) || previous.mode !== 'full')) {
    db.attempts.push({
      date: previous.date, title: previous.lesson.title, mode: previous.mode,
      boss: previous.bossOpened ? '开始练习，未结算' : previous.recon ? '未开始' : '',
      outcome: previous.outcome, note: previous.bossNote
    });
  }
  db.current = newSession(db, cartridge, date);
  return true;
}

function hasActivity(session) {
  return session.lit.length > 0 || session.heard || Boolean(session.recon) || session.bossOpened;
}

export function importCartridge(db, cartridge, date, sourceId) {
  db.cartridge = cartridge;
  db.sourceId = sourceId;
  db.next = 0;
  if (!db.current || (!db.current.finished && !hasActivity(db.current))) {
    db.current = newSession(db, cartridge, date);
    return true;
  }
  return false;
}

export function warmup(db) {
  const { lesson, date, mode } = db.current;
  const base = lesson.cards.map((card, i) => ({ ...card, id: 'core-' + i }));
  if (mode === 'survival') return base.slice(0, 1);
  const extra = db.ammo.filter(item => item.due <= date && (!item.used || item.used === date));
  return [...base, ...extra.map(item => ({ simple: item.en, cn: item.cn, id: item.id, ammo: true }))];
}

export function listeningDone(db) {
  return warmup(db).every(card => db.current.lit.includes(card.id));
}

export function bossReward(session) {
  if (session.outcome === null) return 2000;
  const maximum = session.lesson.boss.max_reward;
  return 2000 + Math.round((maximum - 2000) * session.outcome / 100);
}

const jargonKey = card => card.en.trim().toLowerCase();

function drawJargon(db, session, random) {
  const unlocked = new Set(db.jargon.map(jargonKey));
  const remaining = session.pool.filter(card => !unlocked.has(jargonKey(card)));
  const options = remaining.length ? remaining : session.pool;
  const weight = options.reduce((total, card) => total + RARITY_WEIGHT[card.rarity], 0);
  let pick = random() * weight;
  const card = options.find(item => (pick -= RARITY_WEIGHT[item.rarity]) < 0) || options.at(-1);
  session.drop = card;
  session.duplicateDrop = unlocked.has(jargonKey(card));
  if (!session.duplicateDrop) db.jargon.push({ ...card, unlocked: session.date });
}

function settle(db, boss, random) {
  const s = db.current;
  if (s.finished) return;
  const bonus = boss ? bossReward(s) : 0;
  s.finished = true;
  s.reward += bonus;
  db.salary += bonus;
  drawJargon(db, s, random);
  db.history.push({
    date: s.date, day: s.lesson.day, source: s.sourceName, title: s.lesson.title, mode: s.mode,
    reward: s.reward, recon: s.recon, boss: boss ? s.lesson.boss.name : '按模式跳过',
    outcome: boss ? s.outcome : null, note: s.bossNote, jargon: s.drop.en
  });
  if (s.sourceId === db.sourceId) db.next += 1;
}

export function advance(db, action, random = Math.random) {
  const s = db.current;
  if (!s || s.finished) return;
  if (action.type === 'mode') {
    if (!has(MODES, action.mode)) return;
    db.mode = s.mode = action.mode;
  }
  if (action.type === 'heard') s.heard = true;
  if (action.type === 'light') {
    const card = warmup(db).find(item => item.id === action.id);
    if (!card || (s.mode === 'survival' && !s.heard)) return;
    if (!s.lit.includes(card.id)) s.lit.push(card.id);
    if (card.ammo) db.ammo.find(item => item.id === card.id).used = s.date;
  }
  const ready = listeningDone(db);
  if (ready && !s.listeningPaid) {
    s.listeningPaid = true;
    s.reward += 200;
    db.salary += 200;
  }
  if (ready && s.mode === 'survival') {
    settle(db, false, random);
    return;
  }
  if (ready && action.type === 'recon' && s.mode !== 'survival' && !s.recon && action.word.trim()) {
    s.recon = action.word.trim();
    s.reward += 500;
    db.salary += 500;
  }
  if (!ready || !s.recon) return;
  if (s.mode === 'low') {
    settle(db, false, random);
    return;
  }
  if (action.type === 'boss-open') s.bossOpened = true;
  if (action.type === 'outcome') {
    const outcome = Number(action.value);
    if (!Number.isInteger(outcome) || outcome < 0 || outcome > 100) return;
    s.bossOpened = true;
    s.outcome = outcome;
  }
  if (action.type === 'boss-note') s.bossNote = action.note.trim();
  if (action.type === 'settle' && s.outcome !== null) settle(db, true, random);
}

export function streak(db, date) {
  const dates = new Set(db.history.map(item => item.date));
  let day = dates.has(date) ? date : offsetDate(date, -1);
  let count = 0;
  while (dates.has(day)) {
    count++;
    day = offsetDate(day, -1);
  }
  return count;
}

export function makeReport(db, date) {
  const from = offsetDate(date, -29);
  const within = entry => entry.date >= from && entry.date <= date;
  const recent = db.history.filter(within);
  const attempts = db.attempts.filter(within);
  const bossItems = recent.filter(item => item.outcome === null || item.outcome < 50 || item.note);
  return [
    'Phrase Sprint 训练战报',
    from + ' 至 ' + date + '（最近 30 天）',
    '累计通关：' + db.history.length + ' 天｜近期通关：' + recent.length + ' 天｜当前连胜：' + streak(db, date) + ' 天',
    '模拟年薪：$' + db.salary.toLocaleString('en-US'),
    '',
    '【通关记录】',
    ...recent.map(item => '- ' + item.date + ' Day ' + item.day + ' ' + item.title + ' · ' +
      MODES[item.mode].name + ' · +$' + item.reward + (item.recon ? ' · 侦察词：' + item.recon : '')),
    ...(recent.length ? [] : ['暂无']),
    '',
    '【残血 / 保命日期】',
    ...['low', 'survival'].map(mode => MODES[mode].name + '：' +
      ([...recent, ...attempts].filter(item => item.mode === mode).map(item => item.date).sort().join('、') || '暂无')),
    '',
    '【Boss 跳过、低战果与卡壳备注】',
    ...bossItems.map(item => '- ' + item.date + ' ' + item.title + ' · ' +
      (item.outcome === null ? '按模式跳过' : '自评 ' + item.outcome + '%') + (item.note ? ' · ' + item.note : '')),
    ...attempts.filter(item => item.boss).map(item => '- ' + item.date + ' ' + item.title + ' · ' +
      item.boss + (item.note ? ' · ' + item.note : '')),
    ...(db.current?.date === date && !db.current.finished && db.current.bossOpened ? [
      '- ' + date + ' ' + db.current.lesson.title + ' · 练习中' + (db.current.bossNote ? ' · ' + db.current.bossNote : '')
    ] : []),
    '',
    '【手动装弹】',
    ...db.ammo.map(item => '- ' + item.date + ' | ' + item.en + (item.cn ? ' | ' + item.cn : '') +
      (item.used ? ' | 已跟读 ' + item.used : ' | 待跟读')),
    ...(db.ammo.length ? [] : ['暂无'])
  ].join('\n');
}
