// ゲーム本体。
(function () {
  'use strict';

  const CFG = window.QUIZ_CONFIG, { T } = Art, $ = id => document.getElementById(id);
  const COLS = 12, ROWS = 14, W = 192, H = 232, OY = 8; // OY: 上端でも頭が切れないための余白
  const SIGN = { x: 5, y: 9 }, GATE = { x: 6, y: 9 }, START = { x: 5, y: 12 }, CHEST = { x: 5, y: 4 };
  const LANES = { 2: [3, 8], 3: [1, 5, 10], 4: [1, 4, 7, 10] };
  const STEP_MS = 150;
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const screen = $('screen'), g = screen.getContext('2d');
  const richText = QuizCsv.richText;

  let quiz = null;          // { questions, name, title, hash }
  let state = 'title';      // title | play | dialog | anim | clear
  let run = null;           // 1回の挑戦の記録
  let room = null;          // 今いる部屋
  const hero = { index: 0, x: 0, y: 0, dir: 'up', ox: 0, oy: 0, frame: 0, scale: 1, visible: true, move: null };

  // ---- 時間・演出の土台 ----
  let clock = 0, shake = 0, iris = null, props = []; // props: 演出中だけ描く関数
  let tweens = [], particles = [];

  const tween = (ms, fn) => new Promise(done => tweens.push({ t: 0, ms, fn, done }));
  const wait = ms => tween(ms, () => {});

  function burst(n, x, y, make) { for (let i = 0; i < n; i++) particles.push({ x, y, age: 0, ...make(i) }); }

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---- 部屋 ----
  function buildRoom(themeIndex, question) {
    const theme = Art.THEMES[themeIndex % Art.THEMES.length];
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(false)); // true = 道
    const seed = Math.floor(Math.random() * 1000);
    const lanes = question ? LANES[question.wrongs.length + 1] : [];
    if (question) {
      for (const x of lanes) for (let y = 0; y < 5; y++) grid[y][x] = true;
      for (let y = 5; y <= 6; y++) for (let x = Math.min(...lanes); x <= Math.max(...lanes); x++) grid[y][x] = true;
      for (let y = 7; y < ROWS; y++) grid[y][5] = grid[y][6] = true;
      for (let y = 10; y <= 11; y++) for (let x = 4; x <= 7; x++) grid[y][x] = true;
    } else {
      for (let y = 6; y < ROWS; y++) grid[y][5] = grid[y][6] = true;
      for (let y = 3; y <= 6; y++) for (let x = 3; x <= 8; x++) grid[y][x] = true;
    }
    const r = {
      themeIndex: themeIndex % Art.THEMES.length, theme, grid, lanes, question, seed,
      choices: question ? shuffle([question.answer, ...question.wrongs]) : [],
      read: false, gate: question ? 0 : 1, chestOpen: false, scenery: [], ground: Art.canvas(W, H),
    };
    const isPath = (x, y) => x >= 0 && x < COLS && (y < 0 ? grid[0][x] : y >= ROWS ? grid[ROWS - 1][x] : grid[y][x]);
    const c = r.ground.getContext('2d');
    for (let y = -1; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const px = x * T, py = y * T + OY;
      Art.drawGround(c, px, py, theme.grass, seed);
      if (isPath(x, y)) {
        Art.drawPath(c, px, py, theme, { left: isPath(x - 1, y), right: isPath(x + 1, y), up: isPath(x, y - 1), down: isPath(x, y + 1) }, seed);
      } else if (y === 4 && lanes.includes(x - 1)) {
        // 立て札の場所
      } else if (Art.rnd(x, y, seed) < 0.16 || (y === 5 && lanes.includes(x - 1))) { // 立て札の手前は木で隠さない
        Art.drawFlowers(c, px, py, theme);
      } else {
        r.scenery.push({ x, y, v: Art.rnd(y, x, seed) > 0.5 ? 1 : 0 });
      }
    }
    return r;
  }

  const blocked = (x, y) => x < 0 || x >= COLS || y < 0 || y >= ROWS || !room.grid[y][x] ||
    (room.question && x === SIGN.x && y === SIGN.y) ||
    (room.question && x === GATE.x && y === GATE.y && room.gate < 1) ||
    (!room.question && x === CHEST.x && y === CHEST.y);
  const laneHere = () => (hero.y <= 4 ? room.lanes.indexOf(hero.x) : -1);

  function placeHero() {
    Object.assign(hero, START, { dir: 'up', ox: 0, oy: 0, frame: 0, scale: 1, visible: true, move: null });
    input.reset();
  }

  function enterRoom() {
    const last = run.index >= run.order.length;
    room = last ? buildRoom(0, null) : buildRoom(run.index, run.order[run.index]);
    placeHero();
    $('btn-question').disabled = true;
    updateHud();
    updateBar();
  }

  async function irisTo(from, to, ms) {
    iris = { r: from };
    await tween(ms, p => { iris.r = from + (to - from) * p; });
    if (to > 0) iris = null;
  }

  async function changeRoom(action) {
    await irisTo(230, 0, 380);
    action();
    await irisTo(0, 260, 420);
    state = 'play';
  }

  // ---- 表示 ----
  function updateHud() {
    $('hud-id').textContent = run ? run.id : '';
    $('hud-stage').textContent = !run ? '' : run.index < run.order.length ? `${run.index + 1}/${run.order.length}問` : 'ゴール';
    const hp = run ? run.hp : CFG.maxHp, rate = hp / CFG.maxHp;
    $('hp-text').textContent = `${hp}/${CFG.maxHp}`;
    $('hp-fill').style.width = rate * 100 + '%';
    $('hp-fill').className = rate <= 0.25 ? 'low' : rate <= 0.5 ? 'mid' : '';
  }

  const letterHtml = i => `<span class="letter" style="background:${Art.LETTER_COLORS[i]}">${'ABCD'[i]}</span>`;

  function setBar(html) {
    const box = $('bar');
    if (box.dataset.html === html) return;
    box.dataset.html = html;
    box.innerHTML = `<span>${html}</span>`;
    box.scrollTop = 0;
  }

  function updateBar() {
    const lane = room.read ? laneHere() : -1, edge = lane >= 0 && hero.y === 0 && state !== 'anim';
    $('app').classList.toggle('at-edge', edge);
    if (!room.question) setBar('宝箱がある。さわってみよう。');
    else if (!room.read) setBar('立て札がある。近づいてさわってみよう。');
    else if (lane >= 0) setBar(letterHtml(lane) + richText(room.choices[lane]) + (edge ? ' <span class="key">もう一度［↑］で決定！</span>' : ''));
    else setBar('正しいと思う道を、上の端まで進もう。');
  }

  function banner(text, bad) {
    const b = $('banner');
    b.textContent = text;
    b.className = '';
    void b.offsetWidth; // アニメーションを最初から再生させる
    b.className = bad ? 'show bad' : 'show';
  }

  function showDamage(text) {
    const d = $('damage');
    d.textContent = text;
    d.style.left = Math.min(85, Math.max(15, (hero.x * T + 8 + hero.ox) / W * 100)) + '%';
    d.style.top = Math.max(22, (hero.y * T + OY + hero.oy) / H * 100) + '%';
    d.className = '';
    void d.offsetWidth;
    d.className = 'show';
  }

  let closeDialog = null;
  function openDialog(title, html, button = 'とじる') {
    state = 'dialog';
    input.reset();
    $('dialog-title').textContent = title;
    $('dialog-body').innerHTML = html;
    $('dialog-ok').textContent = button;
    $('dialog').hidden = false;
    $('dialog').scrollTop = 0;
    $('dialog-ok').focus({ preventScroll: true });
    return new Promise(done => {
      closeDialog = () => {
        closeDialog = null;
        $('dialog').hidden = true;
        $('dialog-ok').blur();
        input.reset();
        Sound.play('select');
        done();
      };
    });
  }

  async function readSign() {
    const first = !room.read;
    Sound.play('sign');
    const items = room.choices.map((c, i) => `<li>${letterHtml(i)}<span>${richText(c)}</span></li>`).join('');
    await openDialog(`第${run.index + 1}問`, `<p class="question">${richText(room.question.q)}</p><ul class="choices">${items}</ul>`);
    if (first) {
      room.read = true;
      $('btn-question').disabled = false;
      state = 'anim';
      Sound.play('gate');
      await tween(350, p => { room.gate = p; });
    }
    state = 'play';
    updateBar();
  }

  // ---- 操作 ----
  const input = {
    held: [], pending: null, path: [],
    reset() { this.held = []; this.pending = null; this.path = []; },
    press(dir) {
      if (this.held.includes(dir)) return;
      this.held.push(dir);
      this.path = [];
      if (state === 'play') this.pending = dir;
    },
    release(dir) { this.held = this.held.filter(d => d !== dir); },
  };
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (state === 'dialog') {
      if (e.repeat) return e.preventDefault();
      if (['Enter', 'Space', 'Escape'].includes(e.code) && closeDialog) { e.preventDefault(); closeDialog(); }
      return;
    }
    if (state !== 'play' && state !== 'anim') return;
    const dir = KEYS[e.code];
    if (dir) { e.preventDefault(); if (!e.repeat) input.press(dir); return; }
    const onButton = e.target instanceof HTMLButtonElement;
    if (['Enter', 'Space'].includes(e.code) && !onButton && !e.repeat && state === 'play' && !hero.move) {
      e.preventDefault();
      const [dx, dy] = DIRS[hero.dir];
      if (!touch(hero.x + dx, hero.y + dy) && room.read) readSign();
    }
  });
  window.addEventListener('keyup', e => { if (KEYS[e.code]) input.release(KEYS[e.code]); });
  window.addEventListener('blur', () => { input.held = []; });

  // タッチもできるPCでは、最初に画面へ触れたときに十字キーを出す
  window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') $('app').classList.add('touch'); }, true);

  // 十字キー: 指をすべらせて向きを変えられるよう、位置から方向を求める
  (function () {
    const pad = $('pad'), cross = pad.firstElementChild;
    let id = null, now = null;
    const set = dir => {
      if (dir === now) return;
      if (now) input.release(now);
      now = dir;
      if (dir) input.press(dir);
      cross.querySelectorAll('[data-dir]').forEach(s => s.classList.toggle('on', s.dataset.dir === dir));
    };
    const at = e => {
      const r = cross.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      if (Math.hypot(x, y) < r.width * 0.1) return now;
      return Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down');
    };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; pad.setPointerCapture(id); set(null); set(at(e)); });
    pad.addEventListener('pointermove', e => { if (e.pointerId === id) set(at(e)); });
    const end = e => { if (e.pointerId === id) { id = null; set(null); } };
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
    pad.addEventListener('contextmenu', e => e.preventDefault());
  })();

  // 画面のマスをタップすると、そこまで歩く
  screen.addEventListener('pointerdown', e => {
    if (state !== 'play') return;
    const r = screen.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * W / T);
    const y = Math.max(0, Math.floor(((e.clientY - r.top) / r.height * H - OY) / T));
    input.path = findPath(x, y);
  });

  function findPath(tx, ty) {
    const key = (x, y) => y * COLS + x, from = new Map([[key(hero.x, hero.y), null]]);
    const queue = [[hero.x, hero.y]];
    while (queue.length) {
      const [x, y] = queue.shift();
      if (x === tx && y === ty) {
        const path = [];
        for (let k = key(x, y); from.get(k); k = from.get(k).prev) path.unshift(from.get(k).dir);
        return path;
      }
      if (blocked(x, y) && !(x === hero.x && y === hero.y)) continue; // 看板などは終点にだけなれる
      for (const dir in DIRS) {
        const nx = x + DIRS[dir][0], ny = y + DIRS[dir][1];
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || from.has(key(nx, ny))) continue;
        if (blocked(nx, ny) && !(nx === tx && ny === ty)) continue;
        from.set(key(nx, ny), { dir, prev: key(x, y) });
        queue.push([nx, ny]);
      }
    }
    return [];
  }

  // 目の前のものにさわる。何か起きたら true
  function touch(x, y) {
    if (room.question) {
      if (x === SIGN.x && y === SIGN.y) { readSign(); return true; }
      if (x === GATE.x && y === GATE.y && room.gate < 1) { Sound.play('bump'); setBar('門が閉まっている。となりの立て札を読もう。'); return true; }
    } else if (x === CHEST.x && y === CHEST.y) { finish(); return true; }
    return false;
  }

  function tryMove(dir, fresh) {
    const [dx, dy] = DIRS[dir], nx = hero.x + dx, ny = hero.y + dy;
    hero.dir = dir;
    if (dir === 'up' && hero.y === 0) { if (fresh && laneHere() >= 0) decide(laneHere()); return; }
    if (blocked(nx, ny)) {
      input.path = [];
      if (!touch(nx, ny) && fresh) Sound.play('bump');
      else input.held = input.held.filter(d => d !== dir); // 押しっぱなしで何度もさわらない
      return;
    }
    hero.x = nx; hero.y = ny;
    hero.move = { dx, dy, t: 0 };
    hero.ox = -dx * T; hero.oy = -dy * T; // 最初の1コマが移動先に描かれないよう、元の位置から始める
  }

  function updateHero(dt) {
    if (hero.move) {
      hero.move.t += dt / STEP_MS;
      hero.frame = hero.move.t < 0.5 ? 1 + ((hero.x + hero.y) & 1) : 0;
      if (hero.move.t < 1) {
        hero.ox = -hero.move.dx * T * (1 - hero.move.t);
        hero.oy = -hero.move.dy * T * (1 - hero.move.t);
        return;
      }
      hero.move = null; hero.ox = hero.oy = 0;
      if (hero.y === 0) input.pending = null; // 上端では、着いてから押し直した［↑］だけを決定とみなす
      if (state === 'play') updateBar();
    }
    if (state !== 'play') return;
    const fresh = input.pending;
    input.pending = null;
    if (fresh) tryMove(fresh, true);
    else if (input.held.length) tryMove(input.held[input.held.length - 1], false);
    else if (input.path.length) tryMove(input.path.shift(), false);
    else hero.frame = 0;
  }

  // ---- 正解・不正解 ----
  async function decide(lane) {
    state = 'anim';
    input.reset();
    updateBar();
    Sound.play('decide');
    await wait(450);
    if (room.choices[lane] === room.question.answer) await onCorrect();
    else await onWrong();
  }

  async function onCorrect() {
    Sound.play('correct');
    banner('せいかい！');
    hero.dir = 'down';
    const cx = hero.x * T + 8, cy = OY + 8, colors = ['#fff8c0', '#f8d048', '#78e0f8', '#f890c0', '#ffffff'];
    const spark = () => burst(26, cx, cy, i => {
      const a = i / 26 * Math.PI * 2, v = 40 + Math.random() * 60;
      return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 40, life: 900, size: i % 3 ? 1 : 3, color: colors[i % 5], star: i % 3 === 0 };
    });
    spark();
    props.push(() => { // 光の柱
      g.fillStyle = `rgba(255,248,190,${0.28 + Math.sin(clock / 60) * 0.1})`;
      g.fillRect(cx - 9, 0, 18, OY + 16); g.fillRect(cx - 5, 0, 10, OY + 16);
    });
    await tween(320, p => { hero.oy = -Math.sin(p * Math.PI) * 7; });
    spark();
    await tween(320, p => { hero.oy = -Math.sin(p * Math.PI) * 7; });
    await wait(500);
    if (room.question.note) {
      await openDialog('せいかい！', `<p>${richText(room.question.answer)}</p><p>${richText(room.question.note)}</p>`, 'すすむ');
      state = 'anim';
    }
    hero.dir = 'up';
    await tween(350, p => { hero.oy = -28 * p; hero.frame = Math.floor(p * 4) % 2 ? 1 : 2; });
    hero.visible = false;
    props = [];
    run.index++;
    await changeRoom(enterRoom);
  }

  const traps = {
    async pit() {
      const cx = hero.x * T + 8, cy = OY + 12;
      let open = 0;
      hero.dir = 'down';
      Sound.play('gate');
      props.push(() => {
        for (let y = -8; y <= 8; y++) {
          const w = Math.round(Math.sqrt(1 - (y / 8.5) ** 2) * 11 * open);
          if (Math.abs(y) > 8 * open || !w) continue;
          g.fillStyle = '#4a3020'; g.fillRect(cx - w, cy + y, w * 2, 1);
          g.fillStyle = '#0c0608'; g.fillRect(cx - w + 1, cy + y + 1, Math.max(0, w * 2 - 2), 1);
        }
      });
      await tween(260, p => { open = p; });
      await wait(260);
      Sound.play('fall');
      const spin = ['down', 'left', 'up', 'right'];
      await tween(750, p => { hero.dir = spin[Math.floor(p * 10) % 4]; hero.scale = 1 - p; hero.oy = p * 6; });
      hero.visible = false;
      shake = 260;
      burst(14, cx, cy, () => ({ vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40, g: 120, life: 600, size: 2, color: '#c8b090' }));
    },
    async boulder() {
      const cx = hero.x * T + 8;
      let by = -20, angle = 0, alpha = 1;
      props.push(() => { g.globalAlpha = alpha; Art.drawBoulder(g, cx, by, angle); g.globalAlpha = 1; });
      Sound.play('boulder');
      shake = 700;
      const end = OY + 5 * T, spin = ['down', 'left', 'up', 'right'];
      await tween(720, p => {
        by = -20 + (end + 20) * p * p;
        angle = p * 9;
        hero.oy = Math.max(0, by + 12 - OY);
        if (hero.oy > 0) hero.dir = spin[Math.floor(p * 14) % 4];
        if (Math.random() < 0.5) burst(1, cx + (Math.random() - 0.5) * 20, by, () => ({ vx: (Math.random() - 0.5) * 30, vy: -20, g: 60, life: 400, size: 2, color: '#d8c4a4' }));
      });
      hero.dir = 'down';
      burst(24, cx, by, i => ({ vx: Math.cos(i) * 60, vy: Math.sin(i) * 50 - 20, g: 120, life: 700, size: i % 2 ? 3 : 2, color: i % 2 ? '#98877a' : '#70604f' }));
      await tween(200, p => { alpha = 1 - p; });
    },
    async bomb() {
      const cx = hero.x * T + 8, cy = OY + 12;
      hero.dir = 'down';
      let lit = true;
      props.push(() => {
        if (!lit) return;
        const r = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(cx + x, cy + y, w, h); };
        const red = Math.floor(clock / 60) % 2;
        r(red ? '#c82828' : '#20202c', 5, 0, 7, 9); r(red ? '#c82828' : '#20202c', 4, 1, 9, 7);
        r('#a8a8c0', 6, 2, 2, 2); r('#c89858', 9, -2, 1, 2); r(red ? '#fff080' : '#f87830', 9, -4, 2, 2);
      });
      Sound.play('explode');
      await wait(350);
      lit = false;
      shake = 600;
      const fire = ['#fffbe0', '#f8e060', '#f89030', '#d83820', '#584848'];
      burst(90, cx, cy, i => {
        const a = Math.random() * Math.PI * 2, v = 20 + Math.random() * 110;
        return { vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v - 15, g: -20, life: 400 + Math.random() * 600, size: 2 + i % 5, fade: fire, drag: 2.4 };
      });
      hero.dir = 'left';
      await tween(420, p => { hero.oy = p * 34 - Math.sin(p * Math.PI) * 8; hero.dir = ['left', 'up', 'right', 'down'][Math.floor(p * 7.9) % 4]; });
      hero.dir = 'down';
    },
  };

  async function onWrong() {
    run.misses++;
    const names = Object.keys(traps).filter(n => n !== run.lastTrap);
    run.lastTrap = names[Math.floor(Math.random() * names.length)];
    banner('ざんねん！', true);
    await traps[run.lastTrap]();
    Sound.play('damage');
    run.hp = Math.max(0, run.hp - CFG.damage);
    updateHud();
    showDamage(`-${CFG.damage}`);
    shake = Math.max(shake, 200);
    hero.hurt = 700;
    await wait(1100);
    if (run.hp > 0) {
      await changeRoom(() => { props = []; enterRoom(); setBar('道の並びが変わったようだ。もう一度、立て札を読もう。'); });
      return;
    }
    Sound.play('gameover');
    await irisTo(230, 0, 1200);
    props = [];
    await openDialog('ちからつきた…', '<p>HPが0になってしまった。\nはじまりの森から やりなおしだ。</p>', 'ふりだしにもどる');
    state = 'anim';
    run.deaths++;
    run.hp = CFG.maxHp;
    run.index = 0;
    run.order = pickQuestions();
    enterRoom();
    await irisTo(0, 260, 420);
    state = 'play';
  }

  // ---- クリア ----
  async function copyCode() {
    const box = $('clear-code');
    let ok = false;
    try {
      await navigator.clipboard.writeText(box.value);
      ok = true;
    } catch (e) { // http:// で開いている場合など
      const t = document.createElement('textarea');
      t.value = box.value;
      t.readOnly = true;
      t.style.cssText = 'position:fixed;top:0;opacity:0';
      document.body.append(t);
      t.select();
      t.setSelectionRange(0, t.value.length);
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      t.remove();
    }
    $('copy-status').textContent = ok ? 'クリップボードにコピーしました。' : '自動でコピーできませんでした。下のボタンを押すか、コードを長押しして選んでください。';
  }

  async function finish() {
    state = 'anim';
    input.reset();
    const time = Date.now(), seconds = Math.round((time - run.startedAt) / 1000);
    $('clear-code').value = ClearCode.make(CFG.secret, {
      id: run.id, quiz: quiz.name, quizHash: quiz.hash, total: run.order.length,
      misses: run.misses, deaths: run.deaths, seconds, time,
    });
    copyCode(); // ブラウザの制限により、キーや画面に触れた直後でないとコピーできない
    const rows = [
      ['学籍番号', run.id], ['問題', quiz.title], ['問題数', `${run.order.length}問`], ['まちがえた回数', `${run.misses}回`],
      ['ふりだしに戻った回数', `${run.deaths}回`], ['かかった時間', `${Math.floor(seconds / 60)}分${seconds % 60}秒`],
      ['クリア日時', new Date(time).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' })],
    ];
    $('clear-stats').replaceChildren(...rows.flatMap(([k, v]) => {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k; dd.textContent = v;
      return [dt, dd];
    }));
    const c = $('clear-hero').getContext('2d');
    c.clearRect(0, 0, 16, 20);
    c.drawImage(Art.heroSprite(hero.index, 'down', 0), 0, 0);

    Sound.play('gate');
    await wait(350);
    room.chestOpen = true;
    Sound.play('clear');
    banner('クリア！');
    const colors = ['#f8d048', '#78e0f8', '#f890c0', '#90f090', '#ffffff'];
    for (let n = 0; n < 5; n++) {
      burst(26, CHEST.x * T + 8, CHEST.y * T + OY, i => ({
        vx: (Math.random() - 0.5) * 150, vy: -60 - Math.random() * 90, g: 130, life: 1700, size: i % 4 ? 2 : 3, color: colors[i % 5], star: i % 4 === 0,
      }));
      await wait(360);
    }
    state = 'clear';
    $('clear').hidden = false;
    $('clear').scrollTop = 0;
    $('btn-copy').focus({ preventScroll: true });
  }

  // ---- 描画 ----
  function drawHero() {
    if (!hero.visible || (hero.hurt > 0 && Math.floor(hero.hurt / 60) % 2)) return;
    const s = Art.heroSprite(hero.index, hero.dir, hero.frame);
    const cx = Math.round(hero.x * T + 8 + hero.ox), foot = Math.round(hero.y * T + OY + 15 + hero.oy);
    if (hero.scale < 1) {
      const w = Math.max(1, Math.round(16 * hero.scale)), h = Math.max(1, Math.round(20 * hero.scale));
      g.drawImage(s, cx - Math.floor(w / 2), foot - Math.round((20 + h) / 2) + 2, w, h);
      return;
    }
    Art.shadow(g, cx, hero.y * T + OY + 14 + (hero.move ? Math.round(hero.oy) : Math.max(0, Math.round(hero.oy))), 10);
    g.drawImage(s, cx - 8, foot - 19);
  }

  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (shake > 0 && !calm) g.translate(Math.round(Math.sin(clock / 18) * 2), Math.round(Math.cos(clock / 23) * 2));
    g.drawImage(room.ground, 0, 0);

    // 手前にあるものほど後に描く
    const items = room.scenery.map(s => ({ y: s.y, f: () => g.drawImage(Art.treeSprite(room.themeIndex, s.v), s.x * T - 2, s.y * T + OY - 9) }));
    if (room.question) {
      items.push({ y: SIGN.y, f: () => Art.drawSign(g, SIGN.x * T, SIGN.y * T + OY, room.read, clock) });
      items.push({ y: GATE.y, f: () => Art.drawGate(g, GATE.x * T, GATE.y * T + OY, room.gate) });
      room.lanes.forEach((x, i) => items.push({ y: 4, f: () => Art.drawPlaque(g, (x + 1) * T, 4 * T + OY, i) }));
    } else {
      items.push({ y: CHEST.y, f: () => Art.drawChest(g, CHEST.x * T, CHEST.y * T + OY, room.chestOpen) });
    }
    if (state !== 'title') items.push({ y: hero.y + hero.oy / T + 0.1, f: drawHero });
    if (room.read && state === 'play') {
      const bob = Math.round(Math.sin(clock / 200) * 1.5), here = hero.y === 0 ? laneHere() : -1;
      room.lanes.forEach((x, i) => {
        if (here === i) return;
        items.push({ y: -1, f: () => { Art.glyph(g, '^', x * T + 4, OY + 3 + bob + 1, 'rgba(0,0,0,.35)'); Art.glyph(g, '^', x * T + 4, OY + 2 + bob, '#fff8c8'); } });
      });
      if (here >= 0) { // 決定の合図は、頭に隠れないよう左右に出す
        items.push({ y: 0.2, f: () => [-9, 18].forEach(dx => { Art.glyph(g, '^', hero.x * T + dx, OY + 4 + bob, '#2a1a18'); Art.glyph(g, '^', hero.x * T + dx, OY + 3 + bob, '#f8d048'); }) });
      }
    }
    items.sort((a, b) => a.y - b.y);
    const holes = props.length && run && run.lastTrap === 'pit' && state === 'anim';
    if (holes) props.forEach(f => f());
    items.forEach(i => i.f());
    if (!holes) props.forEach(f => f());

    for (const p of particles) {
      const k = p.age / p.life;
      g.fillStyle = p.fade ? p.fade[Math.min(p.fade.length - 1, Math.floor(k * p.fade.length))] : p.color;
      const x = Math.round(p.x), y = Math.round(p.y), s = p.fade ? Math.max(1, Math.round(p.size * (1.3 - k))) : p.size;
      if (p.star) { g.fillRect(x - 2, y, 5, 1); g.fillRect(x, y - 2, 1, 5); }
      else g.fillRect(x - (s >> 1), y - (s >> 1), s, s);
    }

    g.setTransform(1, 0, 0, 1, 0, 0);
    if (iris) {
      const cx = hero.x * T + 8, cy = hero.y * T + OY + 6;
      g.fillStyle = '#0c0e1e';
      g.beginPath();
      g.rect(0, 0, W, H);
      g.arc(cx, cy, Math.max(0.01, iris.r), 0, Math.PI * 2, true);
      g.fill();
    }
  }

  function update(dt) {
    clock += dt;
    shake = Math.max(0, shake - dt);
    hero.hurt = Math.max(0, (hero.hurt || 0) - dt);
    for (const t of tweens.slice()) {
      t.t += dt;
      t.fn(Math.min(1, t.t / t.ms));
      if (t.t >= t.ms) { tweens.splice(tweens.indexOf(t), 1); t.done(); }
    }
    for (const p of particles) {
      p.age += dt;
      p.vy += (p.g || 0) * dt / 1000;
      if (p.drag) { const d = Math.exp(-p.drag * dt / 1000); p.vx *= d; p.vy *= d; }
      p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000;
    }
    particles = particles.filter(p => p.age < p.life);
    if (state === 'play' || hero.move) updateHero(dt);
  }

  let last = 0, titleFrame = -1;
  function loop(now) {
    const dt = Math.min(50, now - last);
    last = now;
    update(dt);
    draw();
    if (state === 'title') animateTitle();
    requestAnimationFrame(loop);
  }

  function resize() {
    const box = $('stage').getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    let scale = Math.min(box.width / W, box.height / H);
    const crisp = Math.floor(scale * dpr) / dpr; // ドットの大きさをそろえる
    if (crisp > scale * 0.85) scale = crisp;
    $('frame').style.width = W * scale + 'px';
    $('frame').style.height = H * scale + 'px';
    document.documentElement.style.setProperty('--frame-w', W * scale + 'px');
  }
  new ResizeObserver(resize).observe($('stage'));

  // ---- タイトル ----
  const heroCanvases = Art.HEROES.map((h, i) => {
    const label = document.createElement('label'), radio = document.createElement('input'), c = Art.canvas(16, 20);
    radio.type = 'radio'; radio.name = 'hero'; radio.value = i; radio.checked = i === 0;
    radio.addEventListener('change', () => { Sound.play('select'); titleFrame = -1; });
    label.append(radio, c, h.name);
    $('heroes').append(label);
    return { c: c.getContext('2d'), radio };
  });

  function animateTitle() {
    const f = Math.floor(clock / 220) % 4;
    if (f === titleFrame) return;
    titleFrame = f;
    heroCanvases.forEach(({ c, radio }, i) => {
      c.clearRect(0, 0, 16, 20);
      c.drawImage(Art.heroSprite(i, 'down', radio.checked ? [0, 1, 0, 2][f] : 0), 0, 0);
    });
  }

  function pickQuestions() {
    let list = CFG.shuffleQuestions ? shuffle(quiz.questions) : quiz.questions.slice();
    return CFG.questionCount > 0 ? list.slice(0, CFG.questionCount) : list;
  }

  function loadQuiz(buffer, name, title) {
    const { questions, problems } = QuizCsv.parseQuestions(QuizCsv.decode(buffer));
    const info = $('quiz-info');
    if (!questions.length) {
      quiz = null;
      info.textContent = [`${name}.csv に使える問題がありません。`, ...problems.slice(0, 5)].join('\n');
      $('loader').hidden = false;
    } else {
      $('loader').hidden = true;
      quiz = { questions, name, title, hash: ClearCode.hash16(new Uint8Array(buffer)) };
      const n = CFG.questionCount > 0 ? Math.min(CFG.questionCount, questions.length) : questions.length;
      info.textContent = [`全${n}問`, ...(problems.length ? ['読み飛ばした行があります:', ...problems.slice(0, 5)] : [])].join('\n');
    }
    $('start').disabled = !quiz;
  }

  let fetchCount = 0;
  async function fetchQuiz({ file, title }) {
    const mine = ++fetchCount;
    quiz = null;
    $('start').disabled = true;
    $('loader').hidden = true;
    $('quiz-info').textContent = '問題を読み込んでいます…';
    let buffer = null;
    try {
      const res = await fetch(file.split('/').map(encodeURIComponent).join('/'), { cache: 'no-cache' });
      if (res.ok) buffer = await res.arrayBuffer();
    } catch (e) { /* index.html を直接開いた場合など。下で案内する */ }
    if (mine !== fetchCount) return; // 読み込み中に別の問題が選ばれた
    if (buffer) return loadQuiz(buffer, file.replace(/^.*\//, '').replace(/\.csv$/i, ''), title);
    $('quiz-info').textContent = `${file} を自動で読み込めませんでした。`;
    $('loader').hidden = false;
  }

  function setupQuizzes() {
    const q = new URLSearchParams(location.search).get('q');
    // 同じ場所にあるCSVだけを許可する
    if (q && !/[:\\]|\/\/|\.\.|^\//.test(q)) {
      const file = q.replace(/\.csv$/i, '') + '.csv';
      const known = CFG.quizzes.find(z => z.file === file);
      return fetchQuiz(known || { file, title: file.replace(/^.*\//, '').replace(/\.csv$/i, '') });
    }
    if (CFG.quizzes.length === 1) return fetchQuiz(CFG.quizzes[0]);
    const box = $('quiz-select'), guide = new Option('えらんでください', '', true, true);
    guide.disabled = true;
    box.append(guide, ...CFG.quizzes.map((z, i) => new Option(z.title, i)));
    box.addEventListener('change', () => { Sound.play('select'); fetchQuiz(CFG.quizzes[box.value]); });
    $('quiz-field').hidden = false;
    $('quiz-info').textContent = 'あそぶ問題をえらんでください。';
  }

  $('csv-file').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    const name = f.name.replace(/\.csv$/i, '');
    loadQuiz(await f.arrayBuffer(), name, name);
  });

  $('title-form').addEventListener('submit', e => {
    e.preventDefault();
    if (!quiz || state !== 'title') return;
    const box = $('student-id'), id = box.value.normalize('NFKC').replace(/[‐‑–—−ー]/g, '-').replace(/\s/g, '').toUpperCase();
    if (!CFG.idPattern.test(id)) {
      $('id-error').textContent = id ? `学籍番号の形が正しくありません（${CFG.idHint}）` : '学籍番号を入力してください。';
      box.focus();
      return;
    }
    $('id-error').textContent = '';
    box.blur();
    hero.index = Number(new FormData(e.target).get('hero'));
    run = { id, hp: CFG.maxHp, index: 0, misses: 0, deaths: 0, order: pickQuestions(), startedAt: Date.now(), lastTrap: null };
    Sound.play('decide');
    $('title').hidden = true;
    state = 'anim';
    iris = { r: 0 };
    enterRoom();
    irisTo(0, 260, 500).then(() => { state = 'play'; });
  });

  $('dialog-ok').addEventListener('click', () => { if (closeDialog) closeDialog(); });
  $('btn-question').addEventListener('click', e => { e.currentTarget.blur(); if (state === 'play' && !hero.move && room.read) readSign(); });
  $('btn-mute').addEventListener('click', e => {
    Sound.muted = !Sound.muted;
    e.currentTarget.setAttribute('aria-pressed', Sound.muted);
    e.currentTarget.blur();
  });
  $('btn-copy').addEventListener('click', copyCode);
  $('btn-again').addEventListener('click', () => {
    $('clear').hidden = true;
    $('title').hidden = false;
    run = null;
    state = 'title';
    showTitleRoom();
  });

  function showTitleRoom() {
    room = buildRoom(0, { q: '', answer: 'a', wrongs: ['b', 'c', 'd'], note: '' });
    updateHud();
    setBar('');
  }

  document.title = $('game-title').textContent = CFG.title;
  showTitleRoom();
  resize();
  requestAnimationFrame(loop);
  setupQuizzes();
})();
