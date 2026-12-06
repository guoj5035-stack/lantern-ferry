// 《夜渡人》The Night Ferryman — a hand-painted point-and-click adventure.
//
// One static page, no network, no build step. Three painted scenes (ferry
// dock, lighthouse base, river-island shrine), hotspot puzzles, an inventory,
// branching dialogue with the old ferryman, a three-dial lamp-colour puzzle,
// a fog-sealed chest, synthesized WebAudio ambience and effects, full
// keyboard play (arrows move focus, Enter confirms, digits pick dialogue),
// and localStorage autosave. Screenshot staging lives behind ?shot=… so the
// entry's screenshots are real renders of real game states.

'use strict';

/* ============================== data ============================== */

const SAVE_KEY = 'yeduren-save-v1';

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
    desc: () => '船头工具箱里的火石，边缘锋利，擦得出火星。',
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

const SCENES = {
  dock: {
    name: '渡口',
    img: 'img/scene1.jpg',
    hotspots: [
      { id: 'shed', label: '棚门', x: 4.5, y: 38, w: 13, h: 47 },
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
      { id: 'inscription', label: '祠壁刻字', x: 40, y: 44, w: 18, h: 8 },
      { id: 'pedestal', label: '石座', x: 42, y: 52, w: 5.5, h: 15 },
      { id: 'chest', label: '雾锁铜箱', x: 47.5, y: 56, w: 9, h: 11 },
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
    chestOpen: false, gotPearl: false, ended: false,
  },
  dials: [0, 1, 2],
  hints: 0,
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
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !data.flags) return null;
    return Object.assign(freshState(), data);
  } catch { return null; }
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
 'choices', 'inventory-slots', 'title-screen', 'puzzle-panel', 'ending-panel',
 'dial-row', 'dial-preview', 'ending-text', 'ending-stats', 'save-state',
 'btn-start', 'btn-continue', 'btn-hint', 'btn-sound', 'btn-restart',
 'btn-dial-check', 'btn-dial-close', 'btn-again',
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

function objectiveText() {
  const f = S.flags;
  if (f.ended) return '雾已散，渡船已行。这一夜，记在渡口的灯里。';
  if (!f.metElder) return '去渡口找沈伯问问雾夜的事。';
  if (!f.gotFlask) return '向沈伯打听引航灯的事。';
  if (!f.gotKey) return '沈伯的棚门钥匙落在了芦苇丛里，去找找。';
  if (!f.flaskFull && !f.lampOiled) return '用铜钥匙开棚门，把油壶装满。';
  if (!f.gotFlint && !f.lampLit) return '还差点火的东西——渡船上找找。';
  if (!f.lampLit) return '乘渡船去灯塔，给引航灯添油、点火。';
  if (!f.beaconOk) return '灯亮了。按壁画的灯色转动转盘，解开雾锁。';
  if (!f.gotPearl) return '雾锁开了。去河心岛，取回定雾珠。';
  return '把定雾珠放回河神祠的石座。';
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
  };
  if (S.scene === 'lighthouse' && f.lampLit) {
    add('fx-glow', { left: '42%', top: '34%', width: '20%', height: '34%' });
    if (f.beaconOk) add('fx-beam', { left: '52%', top: '30%', width: '48%', height: '26%' });
  }
  if (S.scene === 'island') {
    add('fx-mist' + (f.chestOpen ? ' thin' : ''), {});
    if (f.gotPearl && !f.ended) add('fx-glow', { left: '40%', top: '46%', width: '12%', height: '20%' });
  }
  if (S.scene === 'dock' && f.lampLit) {
    add('fx-glow', { left: '73%', top: '16%', width: '9%', height: '16%' });
  }
}

function renderScene(fade = true) {
  const scene = SCENES[S.scene];
  el.sceneName.textContent = scene.name;
  const swap = () => {
    el.sceneImg.src = scene.img;
    el.sceneImg.alt = scene.name + '场景图';
    el.hotspots.innerHTML = '';
    scene.hotspots.forEach((h) => {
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
        } else if (!f.flaskFull) {
          Dialogue.show([{ who: '沈伯', text: '棚里靠墙那只油桶，装满它。装油时慢些，别洒在灯芯上。' }], null, elderTopics);
        } else if (!f.lampLit) {
          Dialogue.show([{ who: '沈伯', text: '油有了，还得有火。船头工具箱里有火石——备齐了，老夫就送你去灯塔。' }], null, elderTopics);
        } else if (!f.beaconOk) {
          Dialogue.show([{ who: '沈伯', text: '灯亮了，可雾锁认灯色。灯室墙上有壁画，老辈人的口诀都在上头。' }], null, elderTopics);
        } else {
          Dialogue.show([{ who: '沈伯', text: '灯色对了。去岛上把定雾珠请回来，天亮前，咱们开第一班船。' }], null, elderTopics);
        }
        renderObjective(); save();
      },
    },
    {
      label: '河心岛上有什么？',
      run: () => {
        Dialogue.show([
          { who: '沈伯', text: '岛上供着河神祠，祠里有一颗定雾珠。珠在，雾就散；珠丢了，河就封了。' },
          { who: '沈伯', text: '三夜前雾锁忽然合上，把珠子锁进了铜箱。雾锁不认钥匙，只认灯色——灯塔的灯色对了，它自己就开。' },
        ], null, elderTopics);
      },
    },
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
  ];
  Dialogue.show(
    [{ who: '沈伯', text: S.flags.lampLit ? '灯亮起来了，河面都暖和了。还有什么要问的？' : '雾夜漫长，想问什么，尽管问。' }],
    topics,
  );
}

function talkElder() {
  const f = S.flags;
  if (!f.metElder) {
    f.metElder = true;
    Dialogue.show([
      { who: '沈伯', text: '站住——哦，是新来的学徒阿渡。雾起三夜了，你来得正好，也来得不巧。' },
      { who: '阿渡', text: '沈伯，灯塔的灯怎么熄了？渡船停了三天了。' },
      { who: '沈伯', text: '问得好。坐下……不，站着听吧，夜不等人。' },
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
    S.flags.readNotice = true; save();
    Dialogue.show([
      { who: '告示', text: '「雾夜告示：引航灯熄，渡船停航。灯油存棚，钥匙慎收。灯色口诀刻于灯室壁画，雾锁开时，定雾珠归祠。」' },
      { who: '阿渡', text: '灯油、钥匙、壁画、定雾珠……今夜要做的事，都写在这儿了。' },
    ]);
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
        { who: '旁白', text: '船头工具箱里躺着一枚火石，边上还有半截麻绳和一小包盐。' },
        { who: '阿渡', text: '火石！点灯就差它了。' },
      ], null, () => giveItem('flint'));
      renderObjective(); save();
      return;
    }
    travel('lighthouse', '沈伯摇着橹，渡船贴着雾边走。不多时，灯塔的石阶就在眼前了。');
  },

  /* ---- lighthouse ---- */
  signpost() { travel('dock', '沿着石板路走回渡口。沈伯的挂灯还在棚檐下晃。'); },

  mural() {
    S.flags.readMural = true; save();
    Dialogue.show([
      { who: '旁白', text: '灯室墙上画着三团颜色：金、蓝、金。颜料剥落了大半，次序却清清楚楚。' },
      { who: '阿渡', text: '金、蓝、金——这就是雾锁认的灯色。记下了。' },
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
        { who: '阿渡', text: '亮了！接下来——灯色。壁画上是金、蓝、金。' },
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
  inscription() {
    Dialogue.show([
      { who: '祠壁刻字', text: '「珠归石座，雾锁自沉；灯色既正，渡船得行。」' },
      { who: '阿渡', text: '定雾珠放回石座，雾就会退。铜箱里应该就是珠子。' },
    ]);
  },

  chest() {
    const f = S.flags;
    if (f.chestOpen) { narrate('铜箱开着，里面垫着褪色的红绸。定雾珠已经取走了。'); return; }
    f.chestOpen = true; f.gotPearl = true;
    AudioEngine.unlock();
    renderFx();
    Dialogue.show([
      { who: '旁白', text: '灯光扫过铜箱的瞬间，缠在锁上的雾丝一根根松开、散尽。箱盖弹起——定雾珠躺在红绸上，微微发光。' },
      { who: '阿渡', text: '请到了。石座就在旁边，送它回家。' },
    ], null, () => giveItem('pearl'));
    renderObjective(); save();
  },

  pedestal(used) {
    const f = S.flags;
    if (used === 'pearl' && f.gotPearl) { finishGame(); return; }
    if (!f.gotPearl) narrate('石座顶端有个圆圆的凹槽，大小正合一颗珠子。定雾珠应该在铜箱里。');
    else narrate('石座的凹槽空着。点选定雾珠，再对石座使用，把它送回家。');
  },

  beam() {
    narrate('灯塔的光束穿过雾气落在岛上，金、蓝、金——灯色对了，雾锁才肯开。');
  },

  stones() { travel('lighthouse', '踩着石阶回到船上。灯塔的灯还亮着，雾在光边退开。'); },
};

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
      { who: '阿渡', text: '雾锁开了！去岛上，请定雾珠回来。' },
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

/* ============================== ending ============================== */

function finishGame() {
  const f = S.flags;
  f.ended = true;
  S.finishedMs = Date.now() - S.startedAt;
  S.selected = null;
  AudioEngine.success();
  save();
  Dialogue.show([
    { who: '旁白', text: '定雾珠落进石座的凹槽，严丝合缝。珠光一层层漫开，岛边的雾像退潮一样散了。' },
    { who: '沈伯', text: '好学徒。雾散了——天亮之前，咱们开第一班船。' },
  ], null, () => {
    el.sceneImg.src = 'img/ending.jpg';
    el.sceneImg.alt = '天明渡船场景图';
    el.sceneName.textContent = '天明';
    el.hotspots.innerHTML = '';
    el.fxLayer.innerHTML = '';
    const mins = Math.max(1, Math.round(S.finishedMs / 60000));
    el.endingText.textContent =
      '引航灯亮着，定雾珠归了祠。沈伯摇橹，阿渡掌灯，第一班渡船载着晨光过了河。' +
      '从今夜起，渡口的灯，轮到阿渡来守了。';
    el.endingStats.textContent = '用时约 ' + mins + ' 分钟 · 用了 ' + S.hints + ' 次提示';
    el.endingPanel.hidden = false;
    renderObjective();
    el.btnAgain.focus();
  });
}

el.btnAgain.addEventListener('click', () => { AudioEngine.click(); restart(); });

/* ============================== hints & restart ============================== */

function hintText() {
  const f = S.flags;
  if (f.ended) return '故事已经讲完了。再渡一次，可以试试不用提示走完全程。';
  if (!f.metElder) return '点沈伯，和他说话。对话里的选项可以都问一遍。';
  if (!f.gotFlask) return '在对话里问「引航灯怎么了？」，沈伯会把油壶给你。';
  if (!f.gotKey) return '钥匙在渡口右侧的芦苇丛里，点它找找。';
  if (!f.flaskFull) return '点选物品栏里的铜钥匙，再点棚门开锁；开门后再点棚门装油。';
  if (!f.gotFlint) return '点渡船，船头工具箱里有火石。';
  if (!f.lampLit) return '点渡船去灯塔。先点选油壶对引航灯使用（添油），再点选火石对它使用（点火）。';
  if (!f.beaconOk) return '先看灯室左侧的壁画，再点灯色转盘，把三只转盘调成壁画上的颜色，然后「试灯」。';
  if (!f.gotPearl) return '在灯塔下点右侧「去河心岛」，然后打开雾锁铜箱。';
  return '点选定雾珠，再点石座，把它放回去。';
}

el.btnHint.addEventListener('click', () => {
  AudioEngine.ensure(); AudioEngine.page();
  S.hints += 1; save();
  say('提示', hintText());
});

function restart() {
  S = freshState();
  closePuzzle();
  el.endingPanel.hidden = true;
  el.titleScreen.hidden = true;
  renderInventory();
  renderScene(false);
  save();
  Dialogue.show([
    { who: '旁白', text: '雾起三夜，渡口的灯还亮着，河对岸的灯塔却黑了。你是学徒阿渡，今夜轮到你守灯。' },
    { who: '旁白', text: '点场景里发光的热点探索；点选物品再点热点可以使用它。先去和沈伯说话吧。' },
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
  if (!el.endingPanel.hidden) list.push(...el.endingPanel.querySelectorAll('button'));
  list.push(...el.choices.querySelectorAll('.choice'));
  list.push(...el.hotspots.querySelectorAll('.hotspot'));
  list.push(...el.inventorySlots.querySelectorAll('.slot.filled'));
  return list.filter((node) => node.offsetParent !== null || node === document.activeElement);
}

document.addEventListener('keydown', (event) => {
  const key = event.key;
  if (key === 'm' || key === 'M') { el.btnSound.click(); return; }
  if (key === 'h' || key === 'H') { el.btnHint.click(); return; }
  if (key === 'Escape') { if (!el.puzzlePanel.hidden) closePuzzle(); return; }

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

// ?shot=cover|scene2|puzzle|ending renders a real mid-game state for the
// entry's screenshots (the same trick the kit starter uses): the scene,
// inventory, dialogue and objective are all the game's own.
function stageShot(name) {
  S = freshState();
  el.titleScreen.hidden = true;
  const f = S.flags;
  if (name === 'cover') {
    Object.assign(f, { metElder: true, gotFlask: true, keyHint: true, gotKey: true, shedOpen: true, flaskFull: true });
    S.inventory = ['key', 'flask'];
    S.scene = 'dock';
    renderInventory(); renderScene(false);
    Dialogue.show(
      [{ who: '沈伯', text: '雾起三夜了，灯塔不亮，船就不敢过河。油壶装满了——还差点火的东西，在船上找找。' }],
      [
        { label: '引航灯怎么了？', run: () => {} },
        { label: '河心岛上有什么？', run: () => {} },
        { label: '我先去忙了。', run: () => {} },
      ],
    );
    const elder = el.hotspots.querySelector('[data-id="elder"]');
    if (elder) elder.classList.add('armed');
  } else if (name === 'scene2') {
    Object.assign(f, { metElder: true, gotFlask: true, keyHint: true, gotKey: true, shedOpen: true, gotFlint: true, lampOiled: true, lampLit: true });
    S.inventory = ['flint', 'flask'];
    S.scene = 'lighthouse';
    renderInventory(); renderScene(false);
    narrate('火星落在浸透的灯芯上，火苗稳稳地立了起来。引航灯亮了——接下来，是灯色。');
  } else if (name === 'puzzle') {
    Object.assign(f, { metElder: true, gotFlask: true, keyHint: true, gotKey: true, shedOpen: true, gotFlint: true, lampOiled: true, lampLit: true, readMural: true });
    S.inventory = ['flint', 'flask'];
    S.scene = 'lighthouse';
    S.dials = [1, 2, 0]; // 金 · 蓝 · 红 — one turn away from the mural's answer
    renderInventory(); renderScene(false);
    narrate('壁画上是金、蓝、金。转动转盘，给灯光罩上雾锁认得的颜色。');
    openPuzzle();
  } else if (name === 'ending') {
    Object.assign(f, { metElder: true, gotFlask: true, keyHint: true, gotKey: true, shedOpen: true, gotFlint: true, lampOiled: true, lampLit: true, readMural: true, beaconOk: true, chestOpen: true, gotPearl: true, ended: true });
    S.inventory = ['flask'];
    S.scene = 'island';
    S.finishedMs = 9 * 60000;
    renderInventory(); renderScene(false);
    el.sceneImg.src = 'img/ending.jpg';
    el.sceneName.textContent = '天明';
    el.hotspots.innerHTML = '';
    el.fxLayer.innerHTML = '';
    el.endingText.textContent =
      '引航灯亮着，定雾珠归了祠。沈伯摇橹，阿渡掌灯，第一班渡船载着晨光过了河。' +
      '从今夜起，渡口的灯，轮到阿渡来守了。';
    el.endingStats.textContent = '用时约 9 分钟 · 用了 0 次提示';
    el.endingPanel.hidden = false;
    say('沈伯', '好学徒。雾散了——天亮之前，咱们开第一班船。');
  }
}

/* ============================== boot ============================== */

function boot() {
  if (shotMode) { stageShot(shotMode); return; }
  const saved = loadSave();
  if (saved && !saved.flags.ended) el.btnContinue.hidden = false;
  renderInventory();
  renderScene(false);
  narrate('雾起三夜，渡口的灯还亮着，河对岸的灯塔却黑了。点「开始渡河」，今夜由你守灯。');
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
