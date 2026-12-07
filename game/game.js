// 《夜渡人》The Night Ferryman — a hand-painted point-and-click adventure.
//
// One static page, no network, no build step. Three painted scenes (ferry
// dock, lighthouse base, river-island shrine), hotspot puzzles, an inventory,
// branching dialogue with the old ferryman (who remembers what you asked and
// what you did), a three-dial lamp-colour puzzle chained into a tidal-stele
// sequence puzzle (water marks + the dock's stopped clock), a fog-sealed
// chest, a ferry-log panel that records clues and offers three tiers of
// hints, drifting fog and fireflies, synthesized WebAudio river, bell and
// effects, full keyboard play (arrows move focus, Enter confirms, digits
// pick dialogue, L opens the log), localStorage autosave, and two endings:
// guide Shen's daughter's soul across the river yourself, or hand the lit
// soul-lamp to the nameless ferryman and inherit the river. Screenshot
// staging lives behind ?shot=… so the entry's screenshots are real renders
// of real game states.

'use strict';

/* ============================== data ============================== */

const SAVE_KEY = 'yeduren-save-v2';

const ITEMS = {
  flask: {
    name: () => (S.flags.flaskFull ? '油壶（满）' : '油壶（空）'),
    desc: () => (S.flags.flaskFull
      ? '沈伯的铜油壶，装满了灯油，沉甸甸的。'
      : '沈伯的铜油壶，空的。灯油在渡口的棚里。'),
    icon: '<svg viewBox="0 0 48 48" fill="none" stroke="#ffb84d" stroke-width="2.4" stroke-linecap="round"><path d="M20 6h8M24 6v6"/><path d="M17 14c-3 3-5 6-5 10a12 12 0 0 0 24 0c0-4-2-7-5-10"/><path d="M17 14h14"/><path d="M18 30c2 2 10 2 12 0" stroke="#ffd97a"/></svg>',
  },
  key: {
    name: () => '铜钥匙',
    desc: () => '系船时落进芦苇丛的铜钥匙，齿口还沾着河泥。应当是棚门的。',
    icon: '<svg viewBox="0 0 48 48" fill="none" stroke="#ffd97a" stroke-width="2.4" stroke-linecap="round"><circle cx="15" cy="15" r="8"/><path d="M21 21L38 38M32 32l6-2M27 27l5-2"/></svg>',
  },
  flint: {
    name: () => '火石',
    desc: () => '船头工具箱里的火石，边缘锋利，擦得出火星。点引航灯用它，点引魂灯也用它。',
    icon: '<svg viewBox="0 0 48 48" fill="none" stroke="#cdbfa3" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 32L18 14l12-4 9 10-4 14-14 4z"/><path d="M18 14l8 9M26 10l4 13" stroke="#ffb84d"/></svg>',
  },
  pearl: {
    name: () => '定雾珠',
    desc: () => '河神祠供着的定雾珠，握在手里微微发烫，雾气都绕着它走。',
    icon: '<svg viewBox="0 0 48 48" fill="none" stroke="#6db3ff" stroke-width="2.4"><circle cx="24" cy="24" r="11"/><circle cx="20" cy="20" r="3.4" fill="#dff1ff" stroke="none"/><path d="M24 5v5M24 38v5M5 24h5M38 24h5" stroke="#ffd97a" stroke-linecap="round"/></svg>',
  },
};

const DIAL_COLORS = [
  { name: '红', css: '#ff7a6b' },
  { name: '金', css: '#ffd97a' },
  { name: '蓝', css: '#6db3ff' },
];
const DIAL_ANSWER = [1, 2, 1]; // 金 · 蓝 · 金 — as the mural shows

// The tidal lock: tonight's water stands at the 平 mark (read the stele),
// the dock clock stopped at the third watch when the tide rises (read the
// clock), and the 落 stone closes the sequence as the tide falls.
const TIDE_STONES = [
  { id: 'zhang', name: '涨', note: '水位上涨' },
  { id: 'ping', name: '平', note: '水位持平' },
  { id: 'luo', name: '落', note: '水位回落' },
];
const TIDE_ANSWER = ['ping', 'zhang', 'luo'];

const CLUES = {
  notice: { title: '雾夜告示', text: '灯油存棚，钥匙慎收；灯色口诀刻于灯室壁画；雾锁开时，定雾珠归祠。' },
  mural: { title: '灯色口诀', text: '灯室壁画上是金、蓝、金——雾锁认得的灯色。' },
  daughter: { title: '小渔的故事', text: '沈伯的女儿小渔十年前在雾夜里没能过河。她一直在河心岛边等一盏灯。船头多摆的那只碗，是沈伯给她留的。' },
  lampstory: { title: '引魂灯的来历', text: '引航灯照活人的船路，引魂灯照亡魂的归路。引魂灯供在河神祠里，定雾珠归祠后才能点亮；谁点亮它，谁就能送一个亡魂过河——也可以把灯交出去。' },
  rules: { title: '渡口三规', text: '一，渡人不问来处；二，掌灯者承渡——点亮引魂灯的人，要么送这一程，要么交灯承下整条河；三，无名客的灯不可拒、不可抢，只能自愿交。' },
  clock: { title: '渡口老钟', text: '老钟停在三更，钟锤下刻着「三更潮涨」。今夜的时辰，就停在这一刻。' },
  stele: { title: '潮汐石碑', text: '碑上三道水痕：涨、平、落。今夜水过平痕，痕上水渍未干。碑文：「水过平痕，先动平石；三更钟响，涨石居中；潮退之时，落石收尾。」' },
  inscription: { title: '祠壁刻字', text: '「珠归石座，雾锁自沉；灯色既正，渡船得行。」定雾珠放回石座，雾就会退。' },
};

const SCENES = {
  dock: {
    name: '渡口',
    img: 'img/scene1.jpg',
    hotspots: [
      { id: 'shed', label: '棚门', x: 4.5, y: 38, w: 13, h: 47 },
      { id: 'clock', label: '渡口老钟', x: 18.5, y: 27, w: 6, h: 15 },
      { id: 'lantern', label: '挂灯', x: 24, y: 39, w: 7, h: 20 },
      { id: 'elder', label: '沈伯', x: 39, y: 45, w: 10.5, h: 36 },
      { id: 'boat', label: '渡船', x: 49, y: 61, w: 22, h: 19 },
      { id: 'reeds', label: '芦苇丛', x: 70.5, y: 47, w: 9, h: 52 },
      { id: 'board', label: '告示牌', x: 79, y: 55, w: 17, h: 39 },
      { id: 'lighthouseFar', label: '远处的灯塔', x: 75, y: 20, w: 5.5, h: 26 },
    ],
  },
  lighthouse: {
    name: '灯塔下',
    img: 'img/scene2.jpg',
    hotspots: [
      { id: 'signpost', label: '回渡口', x: 11.5, y: 74, w: 12, h: 26 },
      { id: 'mural', label: '壁画', x: 39, y: 47, w: 7.5, h: 18 },
      { id: 'lamp', label: '引航灯', x: 45, y: 39, w: 13, h: 32 },
      { id: 'wheels', label: '灯色转盘', x: 58.5, y: 39, w: 8.5, h: 26 },
      { id: 'barrels', label: '油桶', x: 59, y: 64, w: 8.5, h: 12 },
      { id: 'toIsland', label: '去河心岛', x: 76, y: 68, w: 22, h: 30 },
    ],
  },
  island: {
    name: '河心小岛',
    img: 'img/scene3.jpg',
    hotspots: [
      { id: 'stele', label: '潮汐石碑', x: 26, y: 56, w: 9.5, h: 24 },
      { id: 'inscription', label: '祠壁刻字', x: 40, y: 44, w: 18, h: 8 },
      { id: 'pedestal', label: '石座', x: 42, y: 52, w: 5.5, h: 15 },
      { id: 'chest', label: '雾锁铜箱', x: 47.5, y: 56, w: 9, h: 11 },
      { id: 'soulLamp', label: '引魂灯', x: 55, y: 50, w: 7, h: 16, showIf: 'pearlPlaced' },
      { id: 'ferryman', label: '无名渡客', x: 64, y: 48, w: 9, h: 30, showIf: 'pearlPlaced' },
      { id: 'beam', label: '灯塔光束', x: 78, y: 27, w: 5.5, h: 15 },
      { id: 'stones', label: '回灯塔', x: 43, y: 76, w: 24, h: 24 },
    ],
  },
};

/* ============================== state ============================== */

const freshState = () => ({
  scene: 'dock',
  inventory: [],
  selected: null,
  flags: {
    metElder: false, gotFlask: false, keyHint: false, gotKey: false,
    shedOpen: false, flaskFull: false, gotFlint: false, readNotice: false,
    lampOiled: false, lampLit: false, readMural: false, beaconOk: false,
    readClock: false, readStele: false, tidalOpen: false,
    chestOpen: false, gotPearl: false, pearlPlaced: false,
    soulLampLit: false, metFerryman: false,
    heardDaughter: false, heardLampStory: false, heardRules: false,
    ended: false,
  },
  dials: [0, 1, 2],
  tideSeq: [],
  clues: [],
  hints: 0,
  endingId: null,
  startedAt: Date.now(),
  finishedMs: null,
});

let S = freshState();
const shotMode = new URLSearchParams(location.search).get('shot');

function save() {
  if (shotMode) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(S));
    const t = new Date();
    el.saveState.textContent = '已自动保存 ' +
      String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
  } catch { /* storage unavailable: play on without saving */ }
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem('yeduren-save-v1');
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !data.flags) return null;
    const fresh = freshState();
    return Object.assign(fresh, data, { flags: Object.assign(fresh.flags, data.flags) });
  } catch { return null; }
}

function addClue(id) {
  if (!CLUES[id] || S.clues.includes(id)) return;
  S.clues.push(id);
  el.logBadge.hidden = false;
  save();
}

/* ============================== audio ============================== */

const AudioEngine = {
  ctx: null, master: null, hum: null, enabled: true, bowlTimer: null,

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.9 : 0;
    this.master.connect(this.ctx.destination);
    this.startAmbience();
  },

  noiseBuffer(seconds, brown) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * white) / 1.02; data[i] = last * 3.2; }
      else data[i] = white;
    }
    return buf;
  },

  startAmbience() {
    const ctx = this.ctx;
    // River: brown noise through a low-pass, breathing slowly.
    const river = ctx.createBufferSource();
    river.buffer = this.noiseBuffer(4, true); river.loop = true;
    const riverFilter = ctx.createBiquadFilter();
    riverFilter.type = 'lowpass'; riverFilter.frequency.value = 420;
    const riverGain = ctx.createGain(); riverGain.gain.value = 0.05;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain); lfoGain.connect(riverGain.gain);
    river.connect(riverFilter); riverFilter.connect(riverGain); riverGain.connect(this.master);
    river.start(); lfo.start();
    // Water lapping the pier: a second noise layer swelling every few
    // seconds, brighter than the river bed.
    const lap = ctx.createBufferSource();
    lap.buffer = this.noiseBuffer(3, false); lap.loop = true;
    const lapFilter = ctx.createBiquadFilter();
    lapFilter.type = 'bandpass'; lapFilter.frequency.value = 700; lapFilter.Q.value = 0.6;
    const lapGain = ctx.createGain(); lapGain.gain.value = 0.008;
    const lapLfo = ctx.createOscillator(); lapLfo.frequency.value = 0.16;
    const lapLfoGain = ctx.createGain(); lapLfoGain.gain.value = 0.007;
    lapLfo.connect(lapLfoGain); lapLfoGain.connect(lapGain.gain);
    lap.connect(lapFilter); lapFilter.connect(lapGain); lapGain.connect(this.master);
    lap.start(); lapLfo.start();
    // Distant bowl tones on a pentatonic scale, now and then.
    const scale = [220, 261.6, 293.7, 329.6, 392, 440];
    const bowl = () => {
      if (!this.ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = scale[Math.floor(Math.random() * scale.length)];
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.035, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
      osc.connect(g); g.connect(this.master);
      osc.start(t); osc.stop(t + 3.6);
      this.bowlTimer = setTimeout(bowl, 6000 + Math.random() * 6000);
    };
    this.bowlTimer = setTimeout(bowl, 2500);
  },

  tone(freq, dur, gainValue, type = 'sine', slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gainValue, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.05);
  },

  // The dock's old bell: inharmonic partials with a long decay.
  bell(times = 1, base = 174) {
    if (!this.ctx) return;
    for (let n = 0; n < times; n++) {
      const delay = n * 1.15;
      [1, 1.5, 2.02, 2.74, 3.76].forEach((ratio, i) => {
        this.tone(base * ratio, 3.2 - i * 0.35, 0.055 / (i + 1), 'sine', null, delay);
      });
    }
  },

  stoneTap(step) { this.tone(300 + step * 90, 0.18, 0.08, 'triangle', 240 + step * 90); },
  click() { this.tone(1150, 0.07, 0.06, 'triangle'); },
  pickup() { this.tone(659, 0.16, 0.09); this.tone(880, 0.22, 0.09, 'sine', null, 0.09); },
  unlock() { this.tone(140, 0.14, 0.16, 'square', 90); this.tone(720, 0.08, 0.07, 'triangle', null, 0.1); },
  fail() { this.tone(196, 0.25, 0.07, 'sine', 147); },
  page() { this.tone(520, 0.09, 0.045, 'triangle', 430); },
  success() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.5, 0.07, 'sine', null, i * 0.09)); },

  lightLamp() {
    if (!this.ctx || this.hum) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(1.2, false);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
    const hum = ctx.createOscillator(); hum.type = 'sine'; hum.frequency.value = 92;
    const humGain = ctx.createGain(); humGain.gain.value = 0.012;
    hum.connect(humGain); humGain.connect(this.master);
    hum.start();
    this.hum = hum;
    this.success();
  },

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.value = this.enabled ? 0.9 : 0;
    return this.enabled;
  },
};

/* ============================== dom ============================== */

const el = {};
['stage', 'scene-img', 'fx-layer', 'hotspots', 'tooltip', 'scene-name',
 'objective-text', 'dialogue', 'speaker', 'dialogue-text', 'dialogue-hint',
 'choices', 'inventory-slots', 'title-screen', 'puzzle-panel', 'tidal-panel',
 'log-panel', 'ending-panel', 'dial-row', 'dial-preview', 'tide-row', 'tide-seq',
 'tidal-note', 'log-clues', 'log-objective-text', 'log-hint-text', 'log-badge',
 'ending-kicker', 'ending-title', 'ending-text', 'ending-stats', 'save-state',
 'btn-start', 'btn-continue', 'btn-hint', 'btn-log', 'btn-sound', 'btn-restart',
 'btn-dial-check', 'btn-dial-close', 'btn-tide-reset', 'btn-tide-close',
 'btn-log-close', 'btn-again',
].forEach((id) => { el[id.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = document.getElementById(id); });

/* ============================== dialogue engine ============================== */

const Dialogue = {
  queue: [], choices: null, typing: false, fullText: '', timer: null, onDone: null,

  show(lines, choices = null, onDone = null) {
    this.queue = lines.slice();
    this.choices = choices;
    this.onDone = onDone;
    renderChoices([]);
    this.next();
  },

  next() {
    const line = this.queue.shift();
    if (!line) {
      if (this.choices) { renderChoices(this.choices); this.choices = null; }
      else if (this.onDone) { const cb = this.onDone; this.onDone = null; cb(); }
      return;
    }
    el.speaker.textContent = line.who;
    this.fullText = line.text;
    if (shotMode) {
      el.dialogueText.textContent = line.text;
      this.typing = false;
      if (!this.queue.length && this.choices) { renderChoices(this.choices); this.choices = null; }
      return;
    }
    this.typing = true;
    el.dialogueText.textContent = '';
    let i = 0;
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      i += 1;
      el.dialogueText.textContent = this.fullText.slice(0, i);
      if (i >= this.fullText.length) { this.typing = false; clearInterval(this.timer); }
    }, 24);
  },

  advance() {
    if (this.typing) {
      clearInterval(this.timer);
      this.typing = false;
      el.dialogueText.textContent = this.fullText;
      return;
    }
    if (this.queue.length) { AudioEngine.page(); this.next(); return; }
    if (this.choices) { renderChoices(this.choices); this.choices = null; return; }
    if (this.onDone) { const cb = this.onDone; this.onDone = null; cb(); }
  },

  busy() { return this.typing || this.queue.length > 0 || !!this.choices; },

  // Complete a half-typed line instantly. Returns true when a multi-line
  // sequence or a pending choice still owns the player's next click.
  settle() {
    if (this.typing) {
      clearInterval(this.timer);
      this.typing = false;
      el.dialogueText.textContent = this.fullText;
    }
    return this.queue.length > 0 || !!this.choices;
  },
};

const narrate = (text) => Dialogue.show([{ who: '旁白', text }]);
const say = (who, text) => Dialogue.show([{ who, text }]);

function renderChoices(choices) {
  el.choices.innerHTML = '';
  choices.forEach((choice, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice';
    btn.innerHTML = '<span class="key">' + (i + 1) + '</span>' + choice.label;
    btn.addEventListener('click', () => {
      AudioEngine.ensure(); AudioEngine.click();
      renderChoices([]);
      choice.run();
    });
    el.choices.appendChild(btn);
  });
  el.dialogueHint.textContent = choices.length ? '点选或按数字键' : '点击或回车继续';
}

/* ============================== rendering ============================== */

function currentStage() {
  const f = S.flags;
  if (f.ended) return 'ended';
  if (!f.metElder) return 'meet';
  if (!f.gotFlask) return 'flask';
  if (!f.gotKey) return 'key';
  if (!f.flaskFull && !f.lampOiled) return 'fill';
  if (!f.gotFlint && !f.lampLit) return 'flint';
  if (!f.lampLit) return 'light';
  if (!f.beaconOk) return 'dial';
  if (!f.tidalOpen) return 'tidal';
  if (!f.gotPearl) return 'chest';
  if (!f.pearlPlaced) return 'place';
  if (!f.soulLampLit) return 'soullamp';
  return 'choice';
}

function objectiveText() {
  const f = S.flags;
  switch (currentStage()) {
    case 'ended': return S.endingId === 'ferryman'
      ? '河认了你。这一夜，记在渡口的灯里。'
      : '雾已散，渡船已行。这一夜，记在渡口的灯里。';
    case 'meet': return '去渡口找沈伯问问雾夜的事。';
    case 'flask': return '向沈伯打听引航灯的事。';
    case 'key': return '沈伯的棚门钥匙落在了芦苇丛里，去找找。';
    case 'fill': return '用铜钥匙开棚门，把油壶装满。';
    case 'flint': return '还差点火的东西——渡船上找找。';
    case 'light': return '乘渡船去灯塔，给引航灯添油、点火。';
    case 'dial': return '灯亮了。按壁画的灯色转动转盘，解开雾锁。';
    case 'tidal': return '雾锁开了，铜箱还有一道潮汐锁。看岛上的石碑，再想想渡口的老钟。';
    case 'chest': return '潮汐锁开了。打开雾锁铜箱，取回定雾珠。';
    case 'place': return '把定雾珠放回河神祠的石座。';
    case 'soullamp': return '雾里有人在等。用火石点亮石座旁的引魂灯。';
    case 'choice': return '抉择：自己掌灯送小渔过河，或把引魂灯交给无名渡客。';
    default: return '';
  }
}

function renderObjective() { el.objectiveText.textContent = objectiveText(); }

function renderFx() {
  el.fxLayer.innerHTML = '';
  const f = S.flags;
  const add = (cls, style) => {
    const d = document.createElement('div');
    d.className = cls;
    Object.assign(d.style, style);
    el.fxLayer.appendChild(d);
    return d;
  };
  // Two drifting fog banks in every scene; they thin as the night clears.
  const fogOpacity = f.ended ? 0.12 : f.pearlPlaced ? 0.3 : f.beaconOk ? 0.55 : 0.85;
  add('fx-fog fog-a', { opacity: String(fogOpacity) });
  add('fx-fog fog-b', { opacity: String(fogOpacity * 0.8) });
  // Fireflies over the water and reeds (fixed spots in screenshot mode).
  const flies = shotMode ? 10 : 14;
  for (let i = 0; i < flies; i++) {
    const seed = shotMode ? (i * 37) % 100 : Math.random() * 100;
    const seedY = shotMode ? 30 + ((i * 23) % 55) : 25 + Math.random() * 60;
    add('fx-firefly', {
      left: seed + '%', top: seedY + '%',
      animationDelay: (shotMode ? i * 0.7 : Math.random() * 6) + 's',
      animationDuration: (5 + (shotMode ? i % 4 : Math.random() * 4)) + 's',
    });
  }
  if (S.scene === 'lighthouse' && f.lampLit) {
    add('fx-glow', { left: '42%', top: '34%', width: '20%', height: '34%' });
    if (f.beaconOk) add('fx-beam', { left: '52%', top: '30%', width: '48%', height: '26%' });
  }
  if (S.scene === 'island') {
    if (f.gotPearl && !f.pearlPlaced) add('fx-glow', { left: '40%', top: '46%', width: '12%', height: '20%' });
    if (f.pearlPlaced && !f.ended) {
      add('fx-glow', { left: '42%', top: '48%', width: '10%', height: '16%' });
      add('fx-soul', { left: '59%', top: '44%', width: '7%', height: '22%' });
      if (f.soulLampLit) add('fx-glow soul-lamp-glow', { left: '53%', top: '46%', width: '11%', height: '20%' });
    }
  }
  if (S.scene === 'dock' && f.lampLit) {
    add('fx-glow', { left: '73%', top: '16%', width: '9%', height: '16%' });
  }
  // The moored boat breathes on the water at the dock.
  el.sceneImg.classList.toggle('swaying', S.scene === 'dock' && !f.ended);
}

function renderScene(fade = true) {
  const scene = SCENES[S.scene];
  el.sceneName.textContent = scene.name;
  const swap = () => {
    el.sceneImg.src = scene.img;
    el.sceneImg.alt = scene.name + '场景图';
    el.sceneImg.classList.remove('ending-fade');
    el.hotspots.innerHTML = '';
    scene.hotspots.forEach((h) => {
      if (h.showIf && !S.flags[h.showIf]) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hotspot';
      btn.dataset.id = h.id;
      btn.setAttribute('aria-label', h.label);
      btn.style.left = h.x + '%';
      btn.style.top = h.y + '%';
      btn.style.width = h.w + '%';
      btn.style.height = h.h + '%';
      btn.innerHTML = '<span class="dot"></span><span class="tag">' + h.label + '</span>';
      btn.addEventListener('click', () => onHotspot(h.id));
      btn.addEventListener('mouseenter', () => showTooltip(h));
      btn.addEventListener('mouseleave', hideTooltip);
      btn.addEventListener('focus', () => showTooltip(h));
      btn.addEventListener('blur', hideTooltip);
      el.hotspots.appendChild(btn);
    });
    renderFx();
    renderObjective();
    el.stage.classList.remove('fading');
  };
  if (fade && !shotMode) {
    el.stage.classList.add('fading');
    setTimeout(swap, 240);
  } else swap();
}

function showTooltip(h) {
  el.tooltip.textContent = S.selected
    ? '对「' + h.label + '」使用' + ITEMS[S.selected].name()
    : h.label;
  el.tooltip.style.left = (h.x + h.w / 2) + '%';
  el.tooltip.style.top = h.y + '%';
  el.tooltip.hidden = false;
}
function hideTooltip() { el.tooltip.hidden = true; }

function renderInventory() {
  el.inventorySlots.innerHTML = '';
  const slots = Math.max(4, S.inventory.length);
  for (let i = 0; i < slots; i++) {
    const id = S.inventory[i];
    if (!id) {
      const empty = document.createElement('div');
      empty.className = 'slot';
      empty.textContent = '空';
      el.inventorySlots.appendChild(empty);
      continue;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'slot filled' + (S.selected === id ? ' selected' : '');
    btn.dataset.item = id;
    btn.setAttribute('aria-label', ITEMS[id].name());
    btn.innerHTML = ITEMS[id].icon + '<span class="item-name">' + ITEMS[id].name() + '</span>';
    btn.addEventListener('click', () => onItemClick(id));
    btn.addEventListener('dblclick', () => { AudioEngine.page(); narrate(ITEMS[id].desc()); });
    el.inventorySlots.appendChild(btn);
  }
}

function giveItem(id) {
  if (!S.inventory.includes(id)) S.inventory.push(id);
  AudioEngine.pickup();
  renderInventory();
  renderObjective();
  save();
}

function onItemClick(id) {
  AudioEngine.ensure();
  if (S.selected === id) {
    S.selected = null;
    AudioEngine.click();
    narrate(ITEMS[id].desc());
  } else {
    S.selected = id;
    AudioEngine.click();
    narrate('拿起' + ITEMS[id].name() + '。再点场景里的东西使用它，双击物品可以细看。');
  }
  renderInventory();
}

/* ============================== travel ============================== */

function travel(to, line) {
  S.scene = to;
  S.selected = null;
  renderInventory();
  renderScene(true);
  if (line) setTimeout(() => narrate(line), shotMode ? 0 : 320);
  save();
}

/* ============================== elder dialogue ============================== */

function elderGreeting() {
  const f = S.flags;
  if (f.soulLampLit) return '灯……你把引魂灯点亮了。阿渡，接下来这一步，老夫替你做不了主。';
  if (f.pearlPlaced) return '珠子归祠了？雾里……老夫好像听见小渔的声音了。';
  if (f.heardDaughter && f.lampLit) return '灯亮了，小渔在岛上就看得见路了。还有什么要问的？';
  if (f.lampLit) return '灯亮起来了，河面都暖和了。还有什么要问的？';
  return '雾夜漫长，想问什么，尽管问。';
}

function elderTopics() {
  const f = S.flags;
  const topics = [
    {
      label: '引航灯怎么了？',
      run: () => {
        if (!f.gotFlask) {
          f.gotFlask = true; f.keyHint = true;
          Dialogue.show([
            { who: '沈伯', text: '灯塔的引航灯熄了三夜。灯芯干透，油也见了底——雾里没灯，船过不了河。' },
            { who: '沈伯', text: '油壶给你。油在棚里，可棚门钥匙……唉，老夫昨夜系船时，把它落进芦苇丛了。' },
            { who: '阿渡', text: '我去找。沈伯，您守着船，灯我来点。' },
          ], null, () => { giveItem('flask'); elderTopics(); });
        } else if (!f.gotKey) {
          Dialogue.show([{ who: '沈伯', text: '钥匙就在芦苇丛里，系船桩边上。仔细摸摸，别扎着手。' }], null, elderTopics);
        } else if (!f.flaskFull && !f.lampOiled) {
          Dialogue.show([{ who: '沈伯', text: '棚里靠墙那只油桶，装满它。装油时慢些，别洒在灯芯上。' }], null, elderTopics);
        } else if (!f.lampLit) {
          Dialogue.show([{ who: '沈伯', text: '油有了，还得有火。船头工具箱里有火石——备齐了，老夫就送你去灯塔。' }], null, elderTopics);
        } else if (!f.beaconOk) {
          Dialogue.show([{ who: '沈伯', text: '灯亮了，可雾锁认灯色。灯室墙上有壁画，老辈人的口诀都在上头。' }], null, elderTopics);
        } else if (!f.tidalOpen) {
          Dialogue.show([{ who: '沈伯', text: '灯色对了，雾锁松了。可铜箱上还有一道潮汐锁——老辈人防雾的第二道门。岛上立着潮汐石碑，渡口的老钟也得看，两个对上了才开。' }], null, elderTopics);
        } else {
          Dialogue.show([{ who: '沈伯', text: '两道锁都开了。去岛上把定雾珠请回来，天亮前，咱们开第一班船。' }], null, elderTopics);
        }
        renderObjective(); save();
      },
    },
    {
      label: '船头为什么多摆一只碗？',
      run: () => {
        if (!f.heardDaughter) {
          f.heardDaughter = true;
          addClue('daughter');
          Dialogue.show([
            { who: '沈伯', text: '……你眼睛倒尖。那只碗，是给我女儿小渔留的。' },
            { who: '沈伯', text: '十年前，也是这样的雾夜。灯塔偏在那一夜熄了，她坐的船在河心打了转……人没回来，魂也没过河。' },
            { who: '沈伯', text: '老辈人说，没过河的魂会停在河心岛边，等一盏引魂灯。老夫守了十年渡口，碗摆了十年——灯一直没亮过。' },
            { who: '阿渡', text: '沈伯……今夜灯塔的灯，我一定点起来。' },
            { who: '沈伯', text: '好孩子。灯亮了，她就看得见路了。' },
          ], null, elderTopics);
        } else {
          Dialogue.show([
            { who: '沈伯', text: f.lampLit
              ? '碗还摆着。今夜灯亮了——等珠子归祠、引魂灯点起来，老夫想亲手把这只碗收了。'
              : '碗摆了十年了。今夜把灯点起来，老夫就等她这一程。' },
          ], null, elderTopics);
        }
        save();
      },
    },
    {
      label: '河心岛上有什么？',
      run: () => {
        Dialogue.show([
          { who: '沈伯', text: '岛上供着河神祠，祠里有一颗定雾珠。珠在，雾就散；珠丢了，河就封了。' },
          { who: '沈伯', text: '三夜前雾锁忽然合上，把珠子锁进了铜箱。雾锁不认钥匙，只认灯色——灯塔的灯色对了，它自己就开。箱上还有一道潮汐锁，认的是水痕和时辰，石碑与老钟各记一半。' },
        ], null, elderTopics);
      },
    },
  ];
  if (f.lampLit) {
    topics.push({
      label: '引魂灯和引航灯，有什么不同？',
      run: () => {
        if (!f.heardLampStory) {
          f.heardLampStory = true;
          addClue('lampstory');
          Dialogue.show([
            { who: '沈伯', text: '问得好。引航灯照活人的船路，在灯塔上；引魂灯照亡魂的归路，供在河神祠里，石座边上那一盏就是。' },
            { who: '沈伯', text: '引魂灯的灯芯是河神祠的香灰捻的，平时点不着——得等定雾珠归祠，雾气退开，它才肯着火。' },
            { who: '沈伯', text: '谁点亮它，谁就能掌灯送一个亡魂过河。可老辈人还有一句话：灯亮的时候，河上会来一个无名渡客。他会向掌灯的人讨灯。' },
            { who: '阿渡', text: '讨灯……给了会怎样？' },
            { who: '沈伯', text: '给了，河就认你。规矩的事，你再问老夫。' },
          ], null, elderTopics);
        } else {
          Dialogue.show([
            { who: '沈伯', text: '引魂灯在祠里石座边上。珠子归祠之前，它点不着；点着了，掌灯的人就得做个抉择。' },
          ], null, elderTopics);
        }
        save();
      },
    });
  }
  if (f.beaconOk) {
    topics.push({
      label: '渡口的规矩，再说说？',
      run: () => {
        if (!f.heardRules) {
          f.heardRules = true;
          addClue('rules');
          Dialogue.show([
            { who: '沈伯', text: '渡口三规，老夫守了四十年。听好——' },
            { who: '沈伯', text: '一，渡人不问来处。谁上船，都送。二，掌灯者承渡：点亮引魂灯的人，要么亲手送这一程，要么把灯交出去，承下整条河——从今往后，雾夜里掌灯的人就是他。' },
            { who: '沈伯', text: '三，无名客的灯不可拒、不可抢。他讨灯，你只能自愿交；不交，他也不为难你，只等下一个掌灯的人。' },
            { who: '阿渡', text: '承下整条河……那沈伯您呢？' },
            { who: '沈伯', text: '老夫就能上岸了。四十年了，老夫也想在岸上睡个整觉。——不过这话，不许因为老夫说才算数。灯在你手里，你自己选。' },
          ], null, elderTopics);
        } else {
          Dialogue.show([
            { who: '沈伯', text: '三规记牢：不问来处；掌灯者承渡；无名客的灯，只能自愿交。选哪条路，都是好路。' },
          ], null, elderTopics);
        }
        save();
      },
    });
  }
  topics.push(
    {
      label: '这雾是怎么回事？',
      run: () => {
        Dialogue.show([
          { who: '沈伯', text: '雾是河的脾气。灯亮着、珠供着，它就只是雾；灯一熄，它就成了墙。' },
          { who: '阿渡', text: '所以今夜得把灯点起来，再把珠子请回来。' },
          { who: '沈伯', text: '正是。老夫守了四十年渡口，今夜看你的了，学徒。' },
        ], null, elderTopics);
      },
    },
    {
      label: '我先去忙了。',
      run: () => say('沈伯', '去吧。夜里风凉，灯笼拿稳。'),
    },
  );
  Dialogue.show([{ who: '沈伯', text: elderGreeting() }], topics);
}

function talkElder() {
  const f = S.flags;
  if (!f.metElder) {
    f.metElder = true;
    Dialogue.show([
      { who: '沈伯', text: '站住——哦，是新来的学徒阿渡。雾起三夜了，你来得正好，也来得不巧。' },
      { who: '阿渡', text: '沈伯，灯塔的灯怎么熄了？渡船停了三天了。' },
      { who: '沈伯', text: '问得好。坐下……不，站着听吧，夜不等人。船头那只碗，你别碰——那是留给人的。' },
    ], null, elderTopics);
    renderObjective(); save();
  } else {
    elderTopics();
  }
}

/* ============================== hotspot actions ============================== */

function onHotspot(id) {
  AudioEngine.ensure();
  if (!shotMode && Dialogue.settle()) { Dialogue.advance(); return; }
  const used = S.selected;
  S.selected = null;
  renderInventory();
  AudioEngine.click();
  const handler = ACTIONS[id];
  if (handler) handler(used);
}

const ACTIONS = {
  /* ---- dock ---- */
  elder() { talkElder(); },

  board() {
    S.flags.readNotice = true; addClue('notice'); save();
    Dialogue.show([
      { who: '告示', text: '「雾夜告示：引航灯熄，渡船停航。灯油存棚，钥匙慎收。灯色口诀刻于灯室壁画，潮汐锁认石碑与老钟，雾锁开时，定雾珠归祠。」' },
      { who: '阿渡', text: '灯油、钥匙、壁画、石碑、老钟、定雾珠……今夜要做的事，都写在这儿了。记进日志里。' },
    ]);
  },

  clock() {
    const f = S.flags;
    AudioEngine.bell(1);
    if (!f.readClock) {
      f.readClock = true; addClue('clock'); save();
      Dialogue.show([
        { who: '旁白', text: '棚檐下挂着渡口的老钟，钟面停在三更，指针锈住了。钟锤下刻着四个字：「三更潮涨」。' },
        { who: '阿渡', text: '三更……潮汐锁认时辰。今夜的时辰，停在三更。记下了——日志里有。' },
      ]);
    } else {
      narrate('老钟停在三更，钟锤下刻着「三更潮涨」。三更的潮，是涨潮。');
    }
  },

  reeds() {
    const f = S.flags;
    if (f.gotKey) { narrate('芦苇丛在夜风里沙沙响。钥匙已经找到了，这里只剩河水的气味。'); return; }
    if (!f.keyHint) { narrate('芦苇长得比人高，黑黢黢的。漫无目的地找怕是不行——也许该先问问沈伯丢了什么。'); return; }
    f.gotKey = true;
    Dialogue.show([
      { who: '旁白', text: '你拨开芦苇，在系船桩边摸到一枚冰凉的铜钥匙，齿口沾着河泥。' },
      { who: '阿渡', text: '找到了。棚门，开吧。' },
    ], null, () => giveItem('key'));
    renderObjective(); save();
  },

  shed(used) {
    const f = S.flags;
    if (!f.shedOpen) {
      if (used === 'key' || f.gotKey) {
        if (used !== 'key' && f.gotKey) { narrate('棚门挂着一把铜锁。先点选铜钥匙，再对棚门使用。'); return; }
        f.shedOpen = true;
        AudioEngine.unlock();
        Dialogue.show([
          { who: '旁白', text: '铜钥匙转了半圈，锁簧轻轻一响。棚门开了，灯油的味道扑面而来。' },
        ], null, () => ACTIONS.shed(null));
        save();
        return;
      }
      narrate('棚门紧锁着，锁眼是铜的。钥匙……沈伯说落进芦苇丛了。');
      return;
    }
    if (!f.gotFlask) { narrate('棚里靠墙立着一只油桶，油还剩大半。可你没有油壶——沈伯那儿应该有。'); return; }
    if (!f.flaskFull) {
      f.flaskFull = true;
      AudioEngine.pickup();
      Dialogue.show([
        { who: '旁白', text: '你扶稳油壶，慢慢把灯油灌满。壶身沉甸甸的，灯芯的口粮有了。' },
        { who: '阿渡', text: '油齐了。还差点火的东西。' },
      ], null, () => { renderInventory(); renderObjective(); });
      save();
      return;
    }
    narrate('油桶还剩小半桶油。油壶已经装满，够点亮引航灯了。');
  },

  lantern() {
    narrate('棚檐下的挂灯烧得正旺，灯罩上凝着薄薄一层油雾。沈伯说，守夜的人先得把自己的灯看好。');
  },

  lighthouseFar() {
    narrate(S.flags.lampLit
      ? '远处的灯塔亮着，光束在雾里缓缓转动，像河的一只眼睛睁开了。'
      : '远处的灯塔黑着，塔顶没有一丝光。雾就是从那儿压过来的。');
  },

  boat() {
    const f = S.flags;
    if (!f.metElder) { narrate('渡船系在桩上，缆绳打着死结。先跟沈伯打个招呼吧——船是他的。'); return; }
    if (!f.gotFlint) {
      f.gotFlint = true;
      Dialogue.show([
        { who: '旁白', text: '船头工具箱里躺着一枚火石，边上还有半截麻绳和一小包盐。船头还摆着一只空碗，碗口擦得干干净净。' },
        { who: '阿渡', text: '火石！点灯就差它了。这只碗……回头问问沈伯。' },
      ], null, () => giveItem('flint'));
      renderObjective(); save();
      return;
    }
    travel('lighthouse', '沈伯摇着橹，渡船贴着雾边走。不多时，灯塔的石阶就在眼前了。');
  },

  /* ---- lighthouse ---- */
  signpost() { travel('dock', '沿着石板路走回渡口。沈伯的挂灯还在棚檐下晃。'); },

  mural() {
    S.flags.readMural = true; addClue('mural'); save();
    Dialogue.show([
      { who: '旁白', text: '灯室墙上画着三团颜色：金、蓝、金。颜料剥落了大半，次序却清清楚楚。' },
      { who: '阿渡', text: '金、蓝、金——这就是雾锁认的灯色。记进日志了。' },
    ]);
  },

  lamp(used) {
    const f = S.flags;
    if (used === 'flask') {
      if (!f.flaskFull) { narrate('油壶是空的。灯油在渡口的棚里，先去装满它。'); return; }
      if (f.lampOiled) { narrate('灯芯已经浸透了油，再添就要溢出来了。'); return; }
      f.lampOiled = true; f.flaskFull = false;
      AudioEngine.page();
      Dialogue.show([
        { who: '旁白', text: '你把灯油缓缓注入灯盏，灯芯一点点吸饱，颜色深了下去。' },
        { who: '阿渡', text: '油添好了。就差一把火。' },
      ], null, () => { renderInventory(); renderObjective(); });
      save();
      return;
    }
    if (used === 'flint') {
      if (!f.lampOiled) { AudioEngine.fail(); narrate('火石擦出火星，落在干透的灯芯上，闪了闪就灭了。先添油。'); return; }
      if (f.lampLit) { narrate('引航灯已经亮着了，火石先收好。'); return; }
      f.lampLit = true;
      AudioEngine.lightLamp();
      renderFx();
      Dialogue.show([
        { who: '旁白', text: '火星落在浸透的灯芯上，火苗先是一抖，继而稳稳地立了起来。整间灯室都亮了。' },
        { who: '阿渡', text: '亮了！接下来——灯色。壁画上是金、蓝、金。回去还可以问问沈伯引魂灯的事。' },
      ], null, () => renderObjective());
      save();
      return;
    }
    if (!f.lampOiled) narrate('引航灯的灯盏空着，灯芯干得发脆。需要灯油——先点选装满的油壶，再对它使用。');
    else if (!f.lampLit) narrate('灯芯浸透了油，只等一把火。点选火石，再对引航灯使用。');
    else narrate('引航灯稳稳地烧着。灯罩边有三只转盘，可以给光罩上颜色。');
  },

  wheels() {
    if (!S.flags.lampLit) { narrate('三只铜转盘连着灯罩的彩片。灯还没点亮，现在转它，光也不会有颜色。'); return; }
    openPuzzle();
  },

  barrels() {
    narrate(S.flags.lampOiled
      ? '油桶空了——油已经添进引航灯。桶壁上还留着沈伯刻的记号。'
      : '两只油桶都是空的，桶底结着油垢。灯油存放在渡口的棚里。');
  },

  toIsland() {
    if (!S.flags.beaconOk) {
      AudioEngine.fail();
      narrate('小船刚离岸，雾墙就压了过来，水道全被封死。灯色不对，雾锁不开，岛是去不了的。');
      return;
    }
    travel('island', '灯光在雾里开出一条水道。小船贴着光走，河心岛的石阶从雾里浮了出来。');
  },

  /* ---- island ---- */
  stele() {
    const f = S.flags;
    if (!f.readStele) {
      f.readStele = true; addClue('stele'); save();
      Dialogue.show([
        { who: '旁白', text: '水边的石碑刻着三道水痕，自上而下：涨、平、落。今夜的水正漫在「平」痕上，痕上的水渍还没干；涨痕干着，落痕沉在水下。' },
        { who: '碑文', text: '「潮汐锁认三石：水过平痕，先动平石；三更钟响，涨石居中；潮退之时，落石收尾。」' },
        { who: '阿渡', text: f.readClock
          ? '水在平痕，老钟停在三更——次序是平、涨、落。来试试三块潮汐石。'
          : '水在平痕，可「三更」得去渡口的老钟上确认。石碑和老钟各记一半——先回渡口看看老钟，或者凭碑文试一试。' },
      ], null, () => openTidal());
    } else {
      openTidal();
    }
  },

  inscription() {
    addClue('inscription');
    Dialogue.show([
      { who: '祠壁刻字', text: '「珠归石座，雾锁自沉；灯色既正，渡船得行。」' },
      { who: '阿渡', text: '定雾珠放回石座，雾就会退。铜箱里应该就是珠子——先解潮汐锁。' },
    ]);
  },

  chest() {
    const f = S.flags;
    if (f.chestOpen) { narrate('铜箱开着，里面垫着褪色的红绸。定雾珠已经取走了。'); return; }
    if (!f.tidalOpen) {
      AudioEngine.fail();
      narrate('缠在锁上的雾丝已经散了，可箱盖上还有三道石环——涨、平、落。这是潮汐锁：先去看水边的潮汐石碑，再想想渡口老钟的时辰，按次序动石。');
      return;
    }
    f.chestOpen = true; f.gotPearl = true;
    AudioEngine.unlock();
    renderFx();
    Dialogue.show([
      { who: '旁白', text: '三道石环次第沉下，箱盖弹起——定雾珠躺在红绸上，微微发光，雾气绕着它打转。' },
      { who: '阿渡', text: '请到了。石座就在旁边，送它回家。' },
    ], null, () => giveItem('pearl'));
    renderObjective(); save();
  },

  pedestal(used) {
    const f = S.flags;
    if (f.pearlPlaced) { narrate('定雾珠稳稳地坐在石座上，珠光一层层漫开。石座边上，是那盏引魂灯。'); return; }
    if (used === 'pearl' && f.gotPearl) { placePearl(); return; }
    if (!f.gotPearl) narrate('石座顶端有个圆圆的凹槽，大小正合一颗珠子。定雾珠应该在铜箱里——先解潮汐锁。');
    else narrate('石座的凹槽空着。点选定雾珠，再对石座使用，把它送回家。');
  },

  soulLamp(used) {
    const f = S.flags;
    if (f.soulLampLit) { presentChoice(); return; }
    if (used === 'flint') {
      f.soulLampLit = true;
      AudioEngine.bell(1, 220);
      AudioEngine.success();
      renderFx();
      Dialogue.show([
        { who: '旁白', text: '火星落进香灰灯芯，引魂灯亮了起来——光是青白色的，不照水，只照人。雾里那个小小的身影，一下子清晰了。' },
        { who: '小渔', text: '灯……是灯。爹说过，灯亮了，就能过河了。' },
        { who: '无名渡客', text: '掌灯的人。灯亮了，我来讨灯——或者，你亲手送她。' },
      ], null, () => { renderObjective(); presentChoice(); });
      save();
      return;
    }
    narrate('石座边供着一盏青白色的灯，灯芯是香灰捻的。珠子已经归祠，它肯着火了——点选火石，再对它使用。');
  },

  ferryman() {
    const f = S.flags;
    if (!f.soulLampLit) {
      Dialogue.show([
        { who: '无名渡客', text: '灯还没亮，我不渡人。' },
        { who: '旁白', text: '他站在水面上，斗篷下摆浸在雾里。手里提着一支黑桨——和沈伯的桨，一模一样。' },
        { who: '无名渡客', text: '点亮引魂灯。送她，或者，把灯给我。' },
      ]);
      return;
    }
    presentChoice();
  },

  beam() {
    narrate('灯塔的光束穿过雾气落在岛上，金、蓝、金——灯色对了，雾锁才肯开。');
  },

  stones() { travel('lighthouse', '踩着石阶回到船上。灯塔的灯还亮着，雾在光边退开。'); },
};

/* ============================== island finale ============================== */

function placePearl() {
  const f = S.flags;
  f.pearlPlaced = true;
  f.metFerryman = true;
  S.inventory = S.inventory.filter((id) => id !== 'pearl');
  AudioEngine.success();
  renderInventory();
  Dialogue.show([
    { who: '旁白', text: '定雾珠落进石座的凹槽，严丝合缝。珠光一层层漫开，岛边的雾像退潮一样散了大半。' },
    { who: '旁白', text: '雾退开的地方，站着一个小小的身影，抱着一只碗，望着渡口的方向。' },
    { who: '小渔', text: '爹？……灯呢？爹说过，灯亮了，就能过河了。' },
    { who: '旁白', text: '水面上，不知何时多了一个人。黑斗篷，提着一支黑桨，站在水上如站在平地。' },
    { who: '无名渡客', text: '掌灯的人，灯在祠里。点亮它——送她，或者，把灯给我。' },
    { who: '阿渡', text: '引魂灯……沈伯说过。先点灯。' },
  ], null, () => { renderScene(false); renderObjective(); });
  save();
}

function presentChoice() {
  Dialogue.show([
    { who: '旁白', text: '引魂灯在你手里烧着，青白的光照着小渔的脸。无名渡客站在水上，等你一句话。' },
    { who: '小渔', text: '哥哥，灯好亮。爹在对岸吗？' },
  ], [
    {
      label: '我来掌灯，送小渔过河。',
      run: () => finishGame('soul'),
    },
    {
      label: '把引魂灯交给无名渡客。',
      run: () => {
        Dialogue.show([
          { who: '无名渡客', text: '交了灯，河就认你。雾夜里掌灯的人，从今夜起是你。沈伯上岸，你下河。想好了？' },
        ], [
          { label: '想好了。交灯。', run: () => finishGame('ferryman') },
          { label: '再想想。', run: () => narrate('你握紧引魂灯。灯还烧着，小渔还等着，无名渡客也不催——掌灯的人，自己选。') },
        ]);
      },
    },
    {
      label: '再想想。',
      run: () => narrate('你握紧引魂灯。灯还烧着，小渔还等着，无名渡客也不催——掌灯的人，自己选。点引魂灯或无名渡客，可以再做决定。'),
    },
  ]);
}

/* ============================== lamp-colour puzzle ============================== */

function renderDials() {
  el.dialRow.innerHTML = '';
  S.dials.forEach((value, i) => {
    const color = DIAL_COLORS[value];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dial';
    btn.setAttribute('aria-label', '第' + (i + 1) + '只转盘，当前' + color.name + '色，点击转动');
    btn.innerHTML =
      '<span class="wheel" style="color:' + color.css + '; box-shadow: inset 0 0 0 5px rgba(255,217,122,.14), 0 0 22px ' + color.css + '55">' + color.name + '</span>' +
      '<span class="dial-name">转盘' + '一二三'[i] + '</span>';
    btn.addEventListener('click', () => {
      AudioEngine.ensure();
      S.dials[i] = (S.dials[i] + 1) % DIAL_COLORS.length;
      AudioEngine.tone(440 + S.dials[i] * 110, 0.12, 0.07, 'triangle');
      const wheel = btn.querySelector('.wheel');
      wheel.classList.add('spin');
      setTimeout(() => { renderDials(); }, 160);
      save();
    });
    el.dialRow.appendChild(btn);
  });
  el.dialPreview.innerHTML = '当前灯色：' + S.dials.map((v) =>
    '<span class="preview-dot" style="background:' + DIAL_COLORS[v].css + '"></span>').join('') +
    '<span>' + S.dials.map((v) => DIAL_COLORS[v].name).join(' · ') + '</span>';
}

function openPuzzle() {
  el.puzzlePanel.hidden = false;
  renderDials();
  const first = el.dialRow.querySelector('.dial');
  if (first) first.focus();
}

function closePuzzle() { el.puzzlePanel.hidden = true; }

el.btnDialClose.addEventListener('click', () => { AudioEngine.click(); closePuzzle(); });

el.btnDialCheck.addEventListener('click', () => {
  AudioEngine.ensure();
  const correct = S.dials.every((v, i) => v === DIAL_ANSWER[i]);
  if (correct) {
    S.flags.beaconOk = true;
    AudioEngine.success();
    closePuzzle();
    renderFx();
    Dialogue.show([
      { who: '旁白', text: '三色光依次掠过河面——金、蓝、金。远处河心岛的方向，雾墙深处传来一声轻响，像锁簧落了位。' },
      { who: '阿渡', text: '雾锁开了！去岛上，请定雾珠回来。岛上还有一道潮汐锁——沈伯说，石碑和老钟各记一半。' },
    ], null, () => renderObjective());
    save();
  } else {
    AudioEngine.fail();
    const matches = S.dials.filter((v, i) => v === DIAL_ANSWER[i]).length;
    const hint = S.flags.readMural
      ? '壁画上是金、蓝、金——再对一对次序。'
      : '灯室墙上的壁画也许写着口诀，去看看。';
    narrate('光色掠过河面，雾锁纹丝不动。' + (matches ? '有' + '一二三'[matches - 1] + '只转盘的颜色对了。' : '一只都没对。') + hint);
  }
});

/* ============================== tidal-stele puzzle ============================== */

function tideStoneName(id) {
  const stone = TIDE_STONES.find((s) => s.id === id);
  return stone ? stone.name : id;
}

function renderTide() {
  const f = S.flags;
  el.tideSeq.innerHTML = '已按次序：' + (S.tideSeq.length
    ? S.tideSeq.map((id) => '<span class="tide-chip">' + tideStoneName(id) + '</span>').join('<span class="tide-arrow">→</span>')
    : '<span class="tide-empty">还没有动石</span>');
  el.tideRow.innerHTML = '';
  TIDE_STONES.forEach((stone) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tide-stone' + (S.tideSeq.includes(stone.id) ? ' pressed' : '');
    btn.setAttribute('aria-label', '潮汐石「' + stone.name + '」，' + stone.note);
    btn.innerHTML = '<span class="stone-face">' + stone.name + '</span><span class="stone-note">' + stone.note + '</span>';
    btn.addEventListener('click', () => pressTideStone(stone.id));
    el.tideRow.appendChild(btn);
  });
  el.tidalNote.textContent = f.tidalOpen
    ? '潮汐锁已经开了。三道石环沉在碑下，水痕漫过碑脚。'
    : '碑文：「水过平痕，先动平石；三更钟响，涨石居中；潮退之时，落石收尾。」今夜水过平痕。' +
      (f.readClock ? '老钟停在三更，三更潮涨。' : '「三更」要去渡口的老钟上确认。');
}

function openTidal() {
  el.tidalPanel.hidden = false;
  renderTide();
  const first = el.tideRow.querySelector('.tide-stone');
  if (first) first.focus();
}

function closeTidal() { el.tidalPanel.hidden = true; }

function pressTideStone(id) {
  AudioEngine.ensure();
  const f = S.flags;
  if (f.tidalOpen) { AudioEngine.stoneTap(1); return; }
  const step = S.tideSeq.length;
  if (TIDE_ANSWER[step] === id) {
    S.tideSeq.push(id);
    AudioEngine.stoneTap(S.tideSeq.length);
    if (S.tideSeq.length === TIDE_ANSWER.length) {
      f.tidalOpen = true;
      AudioEngine.bell(3);
      closeTidal();
      Dialogue.show([
        { who: '旁白', text: '平石沉下，涨石跟上，落石收尾——碑下传来三声闷响，像远处的钟。铜箱上的三道石环次第松开，沉进箱底。' },
        { who: '阿渡', text: '潮汐锁开了！平、涨、落——水痕和时辰，对上了。去开铜箱。' },
      ], null, () => renderObjective());
    } else {
      renderTide();
    }
  } else {
    AudioEngine.fail();
    S.tideSeq = [];
    renderTide();
    const nudge = !f.readClock
      ? '石环纹丝不动。次序里有「三更」——去渡口看看老钟停在几更，再回来。'
      : '石环纹丝不动。水在平痕，三更潮涨，落石收尾——按这个次序再试。';
    narrate(nudge);
  }
  save();
}

el.btnTideReset.addEventListener('click', () => {
  AudioEngine.click();
  S.tideSeq = [];
  renderTide();
  save();
});
el.btnTideClose.addEventListener('click', () => { AudioEngine.click(); closeTidal(); });

/* ============================== endings ============================== */

const ENDINGS = {
  soul: {
    img: 'img/ending.jpg',
    sceneName: '天明',
    kicker: '雾散 · 天明',
    title: '第一班渡船，出发了。',
    lines: [
      { who: '旁白', text: '你举起引魂灯，青白的光在水面上铺开一条路。小渔抱着碗，一步一步，踏着光走过河面。' },
      { who: '沈伯', text: '小渔……碗，碗爹给你留着呢。慢些走，灯亮着呢。' },
      { who: '小渔', text: '爹，灯好亮。我过河啦。' },
      { who: '旁白', text: '光尽头，小渔回头挥了挥手，化作一缕晨雾散了。无名渡客向你点了点头，提着黑桨沉进雾里——他等的是下一个掌灯的人。' },
    ],
    text: '引航灯亮着，定雾珠归了祠，引魂灯送走了等了十年的魂。沈伯收了船头那只碗，摇橹，阿渡掌灯，第一班渡船载着晨光过了河。从今夜起，渡口的灯，轮到阿渡来守了。',
  },
  ferryman: {
    img: 'img/ending2.jpg',
    sceneName: '承渡',
    kicker: '承渡 · 夜渡人',
    title: '从今夜起，河认你了。',
    lines: [
      { who: '旁白', text: '你把引魂灯递过去。无名渡客接过灯，青白的光照亮他斗篷下的脸——那是一张和沈伯一样老的脸，只是更老，老了上百年。' },
      { who: '无名渡客', text: '好。这一程，我送她。黑桨归你——雾夜里掌灯的人，从今夜起是你。' },
      { who: '旁白', text: '他提灯引着小渔踏光过河，沈伯在对岸接住了女儿的碗。而你站在船上，黑桨入手，河水在桨下自动分开。' },
      { who: '沈伯', text: '阿渡……老夫上岸了。你守好这条河——等下一个学徒来，你就把灯交给他。' },
    ],
    text: '引魂灯交了出去，黑桨交到了阿渡手里。沈伯上了岸，在岸上睡了四十年来的第一个整觉；小渔在无名渡客的灯下过了河。而河心的水面上，从此多了一个掌灯的人——夜渡人，守着雾，守着灯，等下一个学徒。',
  },
};

function finishGame(endingId) {
  const f = S.flags;
  const ending = ENDINGS[endingId];
  f.ended = true;
  S.endingId = endingId;
  S.finishedMs = Date.now() - S.startedAt;
  S.selected = null;
  AudioEngine.bell(2, 196);
  AudioEngine.success();
  save();
  Dialogue.show(ending.lines, null, () => {
    el.sceneImg.src = ending.img;
    el.sceneImg.alt = ending.sceneName + '结局场景图';
    el.sceneImg.classList.add('ending-fade');
    el.sceneImg.classList.remove('swaying');
    el.sceneName.textContent = ending.sceneName;
    el.hotspots.innerHTML = '';
    renderFx();
    const mins = Math.max(1, Math.round(S.finishedMs / 60000));
    el.endingKicker.textContent = ending.kicker;
    el.endingTitle.textContent = ending.title;
    el.endingText.textContent = ending.text;
    el.endingStats.textContent =
      '结局：' + (endingId === 'ferryman' ? '承渡（夜渡人）' : '送魂（天明渡船）') +
      ' · 用时约 ' + mins + ' 分钟 · 用了 ' + S.hints + ' 次提示 · 记下 ' + S.clues.length + ' 条线索';
    el.endingPanel.hidden = false;
    renderObjective();
    el.btnAgain.focus();
  });
}

el.btnAgain.addEventListener('click', () => { AudioEngine.click(); restart(); });

/* ============================== ferry log & hints ============================== */

const HINTS = {
  ended: ['故事已经讲完了。', '再渡一次，在河心岛的抉择处选另一条路。', '重开后走完全程，在点亮引魂灯后选另一个选项，就能看到另一个结局。'],
  meet: ['渡口有人在等你说话。', '点场景中央的沈伯，和他说话。', '点沈伯的热点，选「引航灯怎么了？」，他会把油壶给你。'],
  flask: ['沈伯有话要说完。', '在对话里问引航灯的事。', '点沈伯，选「引航灯怎么了？」，拿到油壶并得知钥匙的下落。'],
  key: ['钥匙不在屋里，在水边。', '渡口右侧的芦苇丛里找找。', '点芦苇丛热点，在系船桩边摸到铜钥匙。'],
  fill: ['钥匙开锁，油桶在棚里。', '点选铜钥匙再点棚门；开门后再点棚门装油。', '物品栏点铜钥匙→点棚门开锁→再点棚门，油壶装满。'],
  flint: ['点火的东西在船上。', '点渡船，船头工具箱里有火石。', '点渡船热点拿到火石；顺便留意船头那只碗，回头问沈伯。'],
  light: ['去灯塔。先添油，再点火。', '点渡船去灯塔；点选油壶对引航灯使用，再点选火石对它使用。', '渡船→灯塔下：选油壶点引航灯（添油）→选火石点引航灯（点火）。'],
  dial: ['雾锁认灯色，口诀在灯室里。', '先看灯室左侧壁画，再点灯色转盘调色后「试灯」。', '壁画是金、蓝、金：转盘一调到金、转盘二调到蓝、转盘三调到金，点「试灯」。'],
  tidal: ['铜箱还有第二道锁，认水痕和时辰。', '看岛上的潮汐石碑；「三更」去渡口老钟上确认，日志里都记着。', '石碑：今夜水过平痕→先按平石；老钟停在三更、三更潮涨→再按涨石；落石收尾。次序：平→涨→落。'],
  chest: ['锁开了，箱子里是你要请的东西。', '在河心岛点雾锁铜箱。', '点铜箱热点，取回定雾珠。'],
  place: ['珠子要回家。', '点选定雾珠，再点石座。', '物品栏点定雾珠→点石座热点，把珠子放回凹槽。'],
  soullamp: ['雾里有人在等一盏灯。', '石座边有引魂灯，用火石点它。', '点选火石→点引魂灯热点。点亮后，你要做一个抉择。'],
  choice: ['两个选择，都是好路。', '自己掌灯送小渔过河；或把灯交给无名渡客，承下整条河。沈伯的话都在日志里。', '点引魂灯或无名渡客做决定：选「我来掌灯」是送魂结局；选「把灯交给他」并确认，是承渡结局。'],
};

function hintText(tier) {
  const tiers = HINTS[currentStage()] || HINTS.meet;
  return tiers[Math.min(3, Math.max(1, tier)) - 1];
}

function renderLog() {
  el.logObjectiveText.textContent = objectiveText();
  el.logClues.innerHTML = '';
  if (!S.clues.length) {
    const li = document.createElement('li');
    li.className = 'clue-empty';
    li.textContent = '还没有记下线索。看告示、读壁画、和沈伯多聊聊，线索会记在这里。';
    el.logClues.appendChild(li);
  }
  S.clues.forEach((id) => {
    const clue = CLUES[id];
    if (!clue) return;
    const li = document.createElement('li');
    li.innerHTML = '<strong>' + clue.title + '</strong><span>' + clue.text + '</span>';
    el.logClues.appendChild(li);
  });
}

function openLog() {
  renderLog();
  el.logPanel.hidden = false;
  el.logBadge.hidden = true;
  el.btnLogClose.focus();
}

function closeLog() { el.logPanel.hidden = true; }

el.btnLog.addEventListener('click', () => {
  AudioEngine.ensure(); AudioEngine.page();
  if (el.logPanel.hidden) openLog(); else closeLog();
});
el.btnLogClose.addEventListener('click', () => { AudioEngine.click(); closeLog(); });
el.btnHint.addEventListener('click', () => {
  AudioEngine.ensure(); AudioEngine.page();
  openLog();
  el.logHintText.textContent = hintText(1);
  S.hints += 1; save();
});
document.querySelectorAll('.hint-tier').forEach((btn) => {
  btn.addEventListener('click', () => {
    AudioEngine.ensure(); AudioEngine.page();
    const tier = Number(btn.dataset.tier);
    el.logHintText.textContent = hintText(tier);
    S.hints += 1; save();
    renderLog();
  });
});

/* ============================== restart ============================== */

function restart() {
  S = freshState();
  closePuzzle();
  closeTidal();
  closeLog();
  el.endingPanel.hidden = true;
  el.titleScreen.hidden = true;
  el.logBadge.hidden = true;
  renderInventory();
  renderScene(false);
  save();
  Dialogue.show([
    { who: '旁白', text: '雾起三夜，渡口的灯还亮着，河对岸的灯塔却黑了。你是学徒阿渡，今夜轮到你守灯。' },
    { who: '旁白', text: '点场景里发光的热点探索；点选物品再点热点可以使用它。线索会记进渡口日志（按 L）。先去和沈伯说话吧。' },
  ]);
}

el.btnRestart.addEventListener('click', () => { AudioEngine.ensure(); AudioEngine.click(); restart(); });

el.btnSound.addEventListener('click', () => {
  AudioEngine.ensure();
  const on = AudioEngine.toggle();
  el.btnSound.textContent = on ? '声音开' : '声音关';
  el.btnSound.setAttribute('aria-pressed', String(on));
});

/* ============================== input ============================== */

el.dialogue.addEventListener('click', () => { AudioEngine.ensure(); Dialogue.advance(); });

function focusables() {
  const list = [];
  if (!el.titleScreen.hidden) list.push(...el.titleScreen.querySelectorAll('button:not([hidden])'));
  if (!el.puzzlePanel.hidden) list.push(...el.puzzlePanel.querySelectorAll('button'));
  if (!el.tidalPanel.hidden) list.push(...el.tidalPanel.querySelectorAll('button'));
  if (!el.logPanel.hidden) list.push(...el.logPanel.querySelectorAll('button'));
  if (!el.endingPanel.hidden) list.push(...el.endingPanel.querySelectorAll('button'));
  list.push(...el.choices.querySelectorAll('.choice'));
  list.push(...el.hotspots.querySelectorAll('.hotspot'));
  list.push(...el.inventorySlots.querySelectorAll('.slot.filled'));
  return list.filter((node) => node.offsetParent !== null || node === document.activeElement);
}

document.addEventListener('keydown', (event) => {
  const key = event.key;
  if (key === 'm' || key === 'M') { el.btnSound.click(); return; }
  if (key === 'l' || key === 'L') { el.btnLog.click(); return; }
  if (key === 'h' || key === 'H') { el.btnHint.click(); return; }
  if (key === 'Escape') {
    if (!el.logPanel.hidden) closeLog();
    else if (!el.tidalPanel.hidden) closeTidal();
    else if (!el.puzzlePanel.hidden) closePuzzle();
    return;
  }

  const choiceBtns = el.choices.querySelectorAll('.choice');
  if (/^[1-9]$/.test(key) && choiceBtns.length) {
    const idx = Number(key) - 1;
    if (choiceBtns[idx]) { event.preventDefault(); choiceBtns[idx].click(); }
    return;
  }

  if (key.startsWith('Arrow')) {
    event.preventDefault();
    AudioEngine.ensure();
    const list = focusables();
    if (!list.length) return;
    const current = list.indexOf(document.activeElement);
    const step = (key === 'ArrowRight' || key === 'ArrowDown') ? 1 : -1;
    const next = current === -1 ? 0 : (current + step + list.length) % list.length;
    list[next].focus();
    AudioEngine.click();
    return;
  }

  if ((key === 'Enter' || key === ' ') && document.activeElement === document.body) {
    event.preventDefault();
    AudioEngine.ensure();
    Dialogue.advance();
  }
});

document.addEventListener('pointerdown', () => AudioEngine.ensure(), { once: true });

/* ============================== screenshot staging ============================== */

// ?shot=cover|scene2|puzzle|tidal|ending|ending2 renders a real mid-game
// state for the entry's screenshots (the same trick the kit starter uses):
// the scene, inventory, dialogue and objective are all the game's own.
function stageShot(name) {
  S = freshState();
  el.titleScreen.hidden = true;
  const f = S.flags;
  const base = { metElder: true, gotFlask: true, keyHint: true, gotKey: true, shedOpen: true, readNotice: true };
  if (name === 'cover') {
    Object.assign(f, base, { flaskFull: true, gotFlint: true, readClock: true, heardDaughter: true });
    S.inventory = ['key', 'flask', 'flint'];
    S.clues = ['notice', 'clock', 'daughter'];
    S.scene = 'dock';
    renderInventory(); renderScene(false);
    Dialogue.show(
      [{ who: '沈伯', text: '那只碗，是给我女儿小渔留的。十年了，她还在河心岛边等一盏灯。今夜灯塔的灯，就靠你了。' }],
      [
        { label: '引航灯怎么了？', run: () => {} },
        { label: '船头为什么多摆一只碗？', run: () => {} },
        { label: '河心岛上有什么？', run: () => {} },
        { label: '我先去忙了。', run: () => {} },
      ],
    );
    const elder = el.hotspots.querySelector('[data-id="elder"]');
    if (elder) elder.classList.add('armed');
  } else if (name === 'scene2') {
    Object.assign(f, base, { gotFlint: true, lampOiled: true, lampLit: true });
    S.inventory = ['flint', 'flask'];
    S.clues = ['notice'];
    S.scene = 'lighthouse';
    renderInventory(); renderScene(false);
    narrate('火星落在浸透的灯芯上，火苗稳稳地立了起来。引航灯亮了——接下来，是灯色。');
  } else if (name === 'puzzle') {
    Object.assign(f, base, { gotFlint: true, lampOiled: true, lampLit: true, readMural: true });
    S.inventory = ['flint', 'flask'];
    S.clues = ['notice', 'mural'];
    S.scene = 'lighthouse';
    S.dials = [1, 2, 0]; // 金 · 蓝 · 红 — one turn away from the mural's answer
    renderInventory(); renderScene(false);
    narrate('壁画上是金、蓝、金。转动转盘，给灯光罩上雾锁认得的颜色。');
    openPuzzle();
  } else if (name === 'tidal') {
    Object.assign(f, base, { gotFlint: true, lampOiled: true, lampLit: true, readMural: true, beaconOk: true, readClock: true, readStele: true, heardDaughter: true, heardLampStory: true });
    S.inventory = ['flint', 'flask'];
    S.clues = ['notice', 'mural', 'daughter', 'lampstory', 'clock', 'stele'];
    S.scene = 'island';
    S.tideSeq = ['ping'];
    renderInventory(); renderScene(false);
    narrate('水过平痕，先动平石；三更钟响，涨石居中。潮汐锁认的是水痕和时辰。');
    openTidal();
  } else if (name === 'ending' || name === 'ending2') {
    const ferryman = name === 'ending2';
    Object.assign(f, base, {
      gotFlint: true, lampOiled: true, lampLit: true, readMural: true, beaconOk: true,
      readClock: true, readStele: true, tidalOpen: true, chestOpen: true, gotPearl: true,
      pearlPlaced: true, soulLampLit: true, metFerryman: true,
      heardDaughter: true, heardLampStory: true, heardRules: true, ended: true,
    });
    S.inventory = ['flask', 'flint'];
    S.clues = ['notice', 'mural', 'daughter', 'lampstory', 'rules', 'clock', 'stele', 'inscription'];
    S.scene = 'island';
    S.endingId = ferryman ? 'ferryman' : 'soul';
    S.finishedMs = 14 * 60000;
    renderInventory(); renderScene(false);
    const ending = ENDINGS[S.endingId];
    el.sceneImg.src = ending.img;
    el.sceneName.textContent = ending.sceneName;
    el.hotspots.innerHTML = '';
    renderFx();
    el.endingKicker.textContent = ending.kicker;
    el.endingTitle.textContent = ending.title;
    el.endingText.textContent = ending.text;
    el.endingStats.textContent = '结局：' + (ferryman ? '承渡（夜渡人）' : '送魂（天明渡船）') + ' · 用时约 14 分钟 · 用了 0 次提示 · 记下 8 条线索';
    el.endingPanel.hidden = false;
    say('无名渡客', ferryman ? '黑桨归你。雾夜里掌灯的人，从今夜起是你。' : '灯亮了。送她过河吧，掌灯的人。');
  }
}

/* ============================== boot ============================== */

function boot() {
  if (shotMode) { stageShot(shotMode); return; }
  const saved = loadSave();
  if (saved && !saved.flags.ended) el.btnContinue.hidden = false;
  renderInventory();
  renderScene(false);
  narrate('雾起三夜，渡口的灯还亮着，河对岸的灯塔却黑了。点「开始渡河」，今夜由你守灯——送魂过河，或承下整条河。');
}

el.btnStart.addEventListener('click', () => { AudioEngine.ensure(); AudioEngine.click(); restart(); });
el.btnContinue.addEventListener('click', () => {
  AudioEngine.ensure(); AudioEngine.click();
  const saved = loadSave();
  if (saved) S = saved;
  el.titleScreen.hidden = true;
  renderInventory();
  renderScene(false);
  narrate('你回到雾夜里。' + objectiveText());
});

boot();
