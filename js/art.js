// ドット絵。画像ファイルは使わず、すべてここで描く（1マス = 16ドット）。
(function () {
  'use strict';

  const T = 16;
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  // ---- キャラクター（16x20、上の4段は帽子や耳のための余白） ----
  // k:輪郭 h:髪 H:髪の影 s:肌 e:目 c:服 C:服の影 b:靴
  const BODY = {
    down: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhsshhshk...',
      '...khsesseshk...',
      '...kHsesseshk...',
      '....kssssssk....',
      '....kkcccckk....',
      '...kcccccccck...',
      '...ksccccccsk...',
      '....kCccccCk....',
      '....kCCCCCCk....',
    ],
    up: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...kHhhhhhhHk...',
      '....kHHHHHHk....',
      '....kkcccckk....',
      '...kcccccccck...',
      '...ksccccccsk...',
      '....kCccccCk....',
      '....kCCCCCCk....',
    ],
    left: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...kshshhhhhk...',
      '...ksesshhhhk...',
      '...ksesshhhHk...',
      '....kssssHHk....',
      '.....kcccckk....',
      '....kcccccck....',
      '....kccsccCk....',
      '....kCcsccCk....',
      '....kCCCCCCk....',
    ],
  };
  const LEGS = {
    front: [
      ['....kbbkkbbk....', '.....kk..kk.....'],
      ['....kbbkkkk.....', '.....kk.........'],
      ['.....kkkkbbk....', '.........kk.....'],
    ],
    left: [
      ['.....kbbbbk.....', '......kkkk......'],
      ['....kbbkkbbk....', '.....kk..kk.....'],
      ['.....kbbbbk.....', '......kkkk......'],
    ],
  };

  const HEROES = [
    {
      name: 'ゆうしゃ', h: '#a8602c', H: '#74401c', c: '#3a6fd8', C: '#24479c', b: '#7a4a24',
      extra(r, dir) {
        r('#e04040', 4, 7, 8, 1);                       // はちまき
        if (dir === 'up') { r('#d03838', 4, 13, 8, 4); r('#9c2424', 4, 16, 8, 1); }
        else if (dir === 'left') { r('#d03838', 10, 12, 2, 5); r('#e04040', 12, 7, 2, 1); r('#e04040', 13, 8, 1, 1); }
        else r('#f0c848', 7, 14, 2, 1);
        r('#a8602c', 5, 3, 1, 1); r('#a8602c', 8, 3, 1, 1); r('#a8602c', 10, 4, 1, 1);
      },
    },
    {
      name: 'まほうつかい', h: '#e8b850', H: '#b88430', c: '#7a48c0', C: '#523088', b: '#3c2860',
      extra(r, dir) {
        r('#1c1430', 2, 6, 12, 1); r('#8a58d4', 3, 5, 10, 1);
        r('#6a3cb0', 4, 3, 8, 2); r('#6a3cb0', 5, 1, 5, 2); r('#6a3cb0', dir === 'left' ? 8 : 9, 0, 3, 1);
        r('#f4d048', 4, 4, 8, 1);
        if (dir !== 'left') { r('#e8b850', 3, 11, 1, 3); r('#e8b850', 12, 11, 1, 3); }
      },
    },
    {
      name: 'きし', h: '#b8c4d4', H: '#7c8a9e', c: '#98a6ba', C: '#66748a', b: '#4a566a',
      extra(r, dir) {
        r('#d83c3c', 7, 1, 3, 3); r('#a82828', 9, 3, 2, 2);
        r('#e4ecf4', 5, 5, 3, 1);
        if (dir === 'down') { r('#7c8a9e', 4, 8, 8, 1); r('#7c8a9e', 7, 8, 2, 3); r('#c83838', 6, 13, 4, 3); r('#f0d060', 7, 14, 2, 1); }
        if (dir === 'left') { r('#7c8a9e', 4, 8, 4, 1); }
      },
    },
    {
      name: 'シスター', h: '#f4f4fc', H: '#c4c8dc', c: '#4888b8', C: '#2c608c', b: '#604838',
      extra(r, dir) {
        r('#58a0d0', 4, 5, 8, 1); r('#58a0d0', 5, 4, 6, 1);
        if (dir === 'down') { r('#f0c848', 7, 13, 2, 4); r('#f0c848', 6, 14, 4, 1); r('#f4f4fc', 3, 11, 1, 2); r('#f4f4fc', 12, 11, 1, 2); }
        if (dir === 'up') { r('#f4f4fc', 4, 11, 8, 3); r('#c4c8dc', 4, 14, 8, 1); }
        if (dir === 'left') r('#f4f4fc', 9, 11, 3, 3);
      },
    },
    {
      name: 'ネコけんし', h: '#f0a040', H: '#c47020', s: '#fce4c0', c: '#3c9c60', C: '#24683c', b: '#fce4c0',
      extra(r, dir) {
        const ear = (x) => { r('#2a1a18', x, 2, 1, 1); r('#2a1a18', x - 1, 3, 3, 1); r('#f0a040', x, 3, 1, 1); r('#f0a040', x - 1, 4, 3, 1); r('#f4a0a0', x, 4, 1, 1); };
        if (dir === 'left') { ear(6); ear(10); r('#f0a040', 12, 15, 2, 1); r('#f0a040', 13, 13, 1, 2); }
        else { ear(5); ear(10); }
        if (dir === 'up') { r('#f0a040', 7, 15, 2, 2); r('#fce4c0', 7, 14, 2, 1); }
        if (dir === 'down') { r('#c47020', 7, 5, 2, 2); r('#e07070', 7, 10, 2, 1); }
      },
    },
    {
      name: 'はかせ', h: '#c8ccd4', H: '#9298a4', c: '#f4f6fa', C: '#c0c8d8', b: '#383c48',
      extra(r, dir) {
        if (dir !== 'left') { [2, 12].forEach(x => { r('#2a1a18', x, 7, 2, 4); r('#e4e8ee', x, 8, 2, 2); }); }
        if (dir === 'down') {
          r('#2c3448', 5, 9, 2, 1); r('#2c3448', 9, 9, 2, 1); r('#2c3448', 7, 9, 2, 1);
          r('#68b4e8', 6, 10, 1, 1); r('#68b4e8', 9, 10, 1, 1);
          r('#d04848', 7, 13, 2, 3); r('#c0c8d8', 6, 12, 1, 4); r('#c0c8d8', 9, 12, 1, 4);
        }
        if (dir === 'left') { r('#2c3448', 4, 9, 4, 1); r('#68b4e8', 5, 10, 1, 1); }
      },
    },
  ];

  const cache = new Map();
  function heroSprite(index, dir, frame) {
    const key = index + dir + frame;
    if (cache.has(key)) return cache.get(key);
    const c = canvas(16, 20), g = c.getContext('2d'), spec = HEROES[index];
    const flip = dir === 'right', d = flip ? 'left' : dir;
    if (flip) { g.translate(16, 0); g.scale(-1, 1); }
    const color = { k: '#2a1a18', e: '#2a1a30', s: '#fcd4a8', ...spec };
    const rows = BODY[d].concat(LEGS[d === 'left' ? 'left' : 'front'][frame]);
    // 上4段の余白 + 体13段 + 足2段 = 19段。足もとを下端にそろえる
    rows.forEach((row, y) => {
      for (let x = 0; x < 16; x++) {
        if (row[x] === '.') continue;
        g.fillStyle = color[row[x]];
        g.fillRect(x, y + 4, 1, 1);
      }
    });
    spec.extra((col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); }, d);
    cache.set(key, c);
    return c;
  }

  // ---- 地形 ----
  const THEMES = [
    { name: 'はじまりの森', grass: ['#5cb04c', '#6cc058', '#489840'], path: ['#dcb878', '#ecd098', '#b88c50'], tree: 'round', leaf: ['#1c5030', '#2c7838', '#48a040', '#80cc50'], flower: ['#f86878', '#fcf0f0'] },
    { name: '紅葉の谷', grass: ['#b8a048', '#ccb45c', '#988038'], path: ['#c89868', '#dcb488', '#98683c'], tree: 'round', leaf: ['#702818', '#b04420', '#e07828', '#f8b840'], flower: ['#f8d850', '#d85020'] },
    { name: '雪の山道', grass: ['#dce8f4', '#f4f8fc', '#b8cce0'], path: ['#a8b0c4', '#c0c8d8', '#7c86a0'], tree: 'pine', leaf: ['#183c48', '#285c58', '#e0ecf8', '#ffffff'], flower: ['#88c0f0', '#ffffff'] },
    { name: '砂の遺跡', grass: ['#e4c074', '#f0d490', '#c89c50'], path: ['#b08458', '#c89c70', '#805838'], tree: 'cactus', leaf: ['#1c5038', '#308050', '#50a860', '#90d080'], flower: ['#f878a0', '#f8e070'] },
    { name: '水晶の洞くつ', grass: ['#383860', '#444474', '#2a2a4c'], path: ['#787498', '#908cb0', '#504c74'], tree: 'crystal', leaf: ['#28387c', '#3c70c4', '#68b8f0', '#d8f8fc'], flower: ['#78f0d8', '#c090f8'] },
  ];

  // 位置から決まる乱数（描き直しても模様が変わらない）
  function rnd(x, y, s) {
    let n = (x * 374761393 + y * 668265263 + s * 144269) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function drawGround(g, px, py, pal, seed) {
    g.fillStyle = pal[0]; g.fillRect(px, py, T, T);
    for (let i = 0; i < 5; i++) {
      const x = Math.floor(rnd(px, py, seed + i) * 14), y = Math.floor(rnd(py, px, seed + i + 9) * 14);
      g.fillStyle = pal[2]; g.fillRect(px + x, py + y + 1, 1, 1); g.fillRect(px + x + 2, py + y + 1, 1, 1);
      g.fillStyle = pal[1]; g.fillRect(px + x + 1, py + y, 1, 2);
    }
  }

  function drawPath(g, px, py, theme, open, seed) {
    const [base, light, dark] = theme.path;
    g.fillStyle = base; g.fillRect(px, py, T, T);
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rnd(px + 3, py, seed + i) * 14), y = Math.floor(rnd(py + 5, px, seed + i) * 14);
      g.fillStyle = i % 2 ? light : dark; g.fillRect(px + x, py + y, i % 3 ? 1 : 2, 1);
    }
    const grass = theme.grass[0], edge = theme.grass[2];
    // 道でない側に、でこぼこした草のふちを付ける
    for (let i = 0; i < T; i++) {
      const n = rnd(px + i, py, seed) > 0.5 ? 2 : 1;
      if (!open.left) { g.fillStyle = grass; g.fillRect(px, py + i, n, 1); g.fillStyle = edge; g.fillRect(px + n, py + i, 1, 1); }
      if (!open.right) { g.fillStyle = grass; g.fillRect(px + T - n, py + i, n, 1); g.fillStyle = dark; g.fillRect(px + T - n - 1, py + i, 1, 1); }
      if (!open.up) { g.fillStyle = grass; g.fillRect(px + i, py, 1, n); g.fillStyle = edge; g.fillRect(px + i, py + n, 1, 2); }
      if (!open.down) { g.fillStyle = grass; g.fillRect(px + i, py + T - n, 1, n); g.fillStyle = dark; g.fillRect(px + i, py + T - n - 1, 1, 1); }
    }
  }

  function shadow(g, cx, cy, w) {
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(cx - w / 2 + 1, cy - 1, w - 2, 3); g.fillRect(cx - w / 2, cy, w, 1);
  }

  // 円の集まりを、左上から光の当たった立体に見えるよう塗る
  function blobs(g, list, leaf) {
    const x0 = Math.min(...list.map(b => b[0] - b[2])), x1 = Math.max(...list.map(b => b[0] + b[2]));
    const y0 = Math.min(...list.map(b => b[1] - b[2])), y1 = Math.max(...list.map(b => b[1] + b[2]));
    const inside = (x, y) => list.some(b => (x - b[0]) ** 2 + (y - b[1]) ** 2 <= b[2] ** 2);
    for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) {
      if (!inside(x, y)) continue;
      const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      let lit = -9;
      for (const b of list) {
        const dx = (x - b[0]) / b[2], dy = (y - b[1]) / b[2];
        if (dx * dx + dy * dy <= 1) lit = Math.max(lit, -(dx * 0.6 + dy * 0.9));
      }
      lit += ((x + y) & 1) * 0.18;
      g.fillStyle = rim ? leaf[0] : lit > 0.62 ? leaf[3] : lit > 0 ? leaf[2] : leaf[1];
      g.fillRect(x, y, 1, 1);
    }
  }

  const treeCache = new Map();
  function treeSprite(themeIndex, variant) {
    const key = themeIndex + '-' + variant;
    if (treeCache.has(key)) return treeCache.get(key);
    const c = canvas(20, 26), g = c.getContext('2d'), { tree, leaf } = THEMES[themeIndex];
    const r = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 10, 23, 14);
    if (tree === 'round') {
      r('#3c2418', 7, 16, 6, 8); r('#7c5030', 8, 16, 3, 7); r('#a06c40', 8, 17, 1, 6);
      blobs(g, variant ? [[6, 12, 5], [13, 12, 5.4], [10, 7, 6]] : [[5.5, 11, 5], [14, 11.5, 5], [9, 6.5, 5.6], [10, 13, 5]], leaf);
    } else if (tree === 'pine') {
      r('#3c2418', 8, 19, 4, 5); r('#6c4830', 9, 19, 2, 4);
      [[3, 6], [8, 8], [13, 9]].forEach(([top, half], i) => {
        for (let y = 0; y < 8; y++) {
          const w = Math.round((y + 1) * half / 8);
          r(leaf[0], 10 - w, top + y, w * 2, 1);
          if (w > 1) { r(leaf[1], 10 - w + 1, top + y, w * 2 - 2, 1); if (y < 4 + (i & 1)) r(leaf[y < 2 ? 3 : 2], 10 - w + 1, top + y, Math.max(1, w), 1); }
        }
      });
    } else if (tree === 'cactus') {
      if (variant) {
        blobs(g, [[7, 18, 6], [13, 19, 5]], ['#5c4028', '#94683c', '#c09058', '#e8c088']);
      } else {
        const arm = (x, y, w, h) => { r(leaf[0], x - 1, y - 1, w + 2, h + 2); };
        arm(8, 5, 5, 18); arm(3, 10, 3, 6); arm(15, 8, 3, 6); arm(5, 14, 3, 2); arm(13, 12, 3, 2);
        r(leaf[2], 8, 5, 5, 18); r(leaf[1], 11, 5, 2, 18); r(leaf[3], 9, 6, 1, 15);
        r(leaf[2], 3, 10, 3, 6); r(leaf[2], 5, 14, 3, 2); r(leaf[1], 15, 8, 3, 6); r(leaf[1], 13, 12, 3, 2);
        r('#f878a0', 9, 3, 3, 2);
      }
    } else {
      const shard = (cx, base, w, h) => {
        for (let y = 0; y < h; y++) {
          const half = y < h * 0.35 ? Math.ceil((y + 1) / (h * 0.35) * w / 2) : w / 2;
          const yy = base - h + y;
          r(leaf[0], Math.round(cx - half) - 1, yy, Math.round(half * 2) + 2, 1);
          r(leaf[2], Math.round(cx - half), yy, Math.ceil(half), 1);
          r(leaf[1], Math.round(cx), yy, Math.round(half), 1);
          if (y % 5 < 3) r(leaf[3], Math.round(cx - half / 2) - 1, yy, 1, 1);
        }
      };
      if (variant) { shard(6, 23, 6, 12); shard(14, 24, 5, 9); shard(10, 24, 6, 18); }
      else { shard(13, 23, 7, 16); shard(6, 24, 6, 11); }
    }
    treeCache.set(key, c);
    return c;
  }

  function drawFlowers(g, px, py, theme) {
    [[4, 5], [11, 4], [7, 11], [13, 12]].forEach(([x, y], i) => {
      g.fillStyle = theme.grass[2]; g.fillRect(px + x, py + y + 2, 1, 2);
      g.fillStyle = theme.flower[i % 2];
      g.fillRect(px + x - 1, py + y, 3, 1); g.fillRect(px + x, py + y - 1, 1, 3);
      g.fillStyle = '#f8e060'; g.fillRect(px + x, py + y, 1, 1);
    });
  }

  // ---- 文字の形（A〜D と矢印） ----
  const GLYPH = {
    A: ['.##.', '#..#', '####', '#..#', '#..#'], B: ['###.', '#..#', '###.', '#..#', '###.'],
    C: ['.###', '#...', '#...', '#...', '.###'], D: ['###.', '#..#', '#..#', '#..#', '###.'],
    '^': ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..'],
  };
  function glyph(g, ch, x, y, color) {
    g.fillStyle = color;
    GLYPH[ch].forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') g.fillRect(x + i, y + j, 1, 1); });
  }

  const LETTER_COLORS = ['#d84848', '#3878d8', '#2c9450', '#b8781c'];

  function drawPlaque(g, px, py, i) {
    const r = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(px + x, py + y, w, h); };
    shadow(g, px + 8, py + 14, 10);
    r('#3c2418', 6, 9, 4, 6); r('#8c5c34', 7, 9, 2, 5);
    r('#2a1a18', 2, 0, 12, 11); r('#f8ecd0', 3, 1, 10, 9); r(LETTER_COLORS[i], 4, 2, 8, 7);
    glyph(g, 'ABCD'[i], px + 6, py + 3, '#fff');
  }

  function drawSign(g, px, py, read, time) {
    const r = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(px + x, py + y, w, h); };
    shadow(g, px + 8, py + 14, 12);
    r('#3c2418', 6, 8, 4, 7); r('#7c5030', 7, 8, 2, 6);
    r('#3c2418', 0, -2, 16, 12); r('#c48c50', 1, -1, 14, 10); r('#e0b070', 1, -1, 14, 1); r('#9c6838', 1, 8, 14, 1);
    r('#5c3820', 3, 1, 10, 1); r('#5c3820', 3, 3, 8, 1); r('#5c3820', 3, 5, 9, 1);
    if (!read) {
      const y = -13 + Math.round(Math.sin(time / 180) * 1.5);
      r('#2a1a18', 5, y - 1, 6, 11); r('#fff', 6, y, 4, 9); r('#e03838', 7, y + 1, 2, 4); r('#e03838', 7, y + 6, 2, 2);
    }
  }

  function drawGate(g, px, py, open) { // open: 0(閉)〜1(開)
    const h = Math.round(13 * (1 - open));
    if (h <= 0) return;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#2a1a18'; g.fillRect(px + i * 4, py + 14 - h, 4, h);
      g.fillStyle = '#a0703c'; g.fillRect(px + i * 4 + 1, py + 15 - h, 2, Math.max(0, h - 2));
      g.fillStyle = '#d0a060'; g.fillRect(px + i * 4 + 1, py + 15 - h, 1, Math.max(0, h - 3));
    }
    if (h > 8) { g.fillStyle = '#707c90'; g.fillRect(px, py + 5, 16, 2); g.fillStyle = '#a8b4c8'; g.fillRect(px, py + 5, 16, 1); }
  }

  function drawChest(g, px, py, open) {
    const r = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(px + x, py + y, w, h); };
    shadow(g, px + 8, py + 14, 16);
    r('#2a1a18', 0, 5, 16, 10); r('#a83c2c', 1, 6, 14, 8); r('#d86040', 1, 6, 14, 2);
    r('#f0c040', 3, 6, 2, 8); r('#f0c040', 11, 6, 2, 8);
    if (open) {
      r('#2a1a18', 0, -5, 16, 7); r('#a83c2c', 1, -4, 14, 5); r('#f0c040', 3, -4, 2, 5); r('#f0c040', 11, -4, 2, 5);
      r('#2a1a18', 0, 2, 16, 4); r('#fff4b0', 1, 2, 14, 3);
    } else {
      r('#2a1a18', 0, 0, 16, 6); r('#c04c34', 1, 1, 14, 4); r('#e88058', 2, 1, 12, 1); r('#f0c040', 3, 1, 2, 4); r('#f0c040', 11, 1, 2, 4);
      r('#2a1a18', 6, 4, 4, 5); r('#f8e080', 7, 5, 2, 3);
    }
  }

  function drawBoulder(g, cx, cy, angle) {
    for (let y = -11; y <= 11; y++) for (let x = -11; x <= 11; x++) {
      const d = Math.hypot(x, y);
      if (d > 11) continue;
      const u = Math.floor((x * Math.cos(angle) + y * Math.sin(angle)) / 4), v = Math.floor((y * Math.cos(angle) - x * Math.sin(angle)) / 4);
      const crack = rnd(u, v, 7) > 0.78, lit = -(x * 0.6 + y * 0.8) / 11;
      g.fillStyle = d > 10 ? '#30241c' : crack ? '#54443a' : lit > 0.45 ? '#c8b8a4' : lit > -0.15 ? '#98877a' : '#70604f';
      g.fillRect(Math.round(cx) + x, Math.round(cy) + y, 1, 1);
    }
  }

  window.Art = {
    T, THEMES, HEROES, LETTER_COLORS, canvas, rnd, heroSprite, treeSprite, shadow, glyph,
    drawGround, drawPath, drawFlowers, drawPlaque, drawSign, drawGate, drawChest, drawBoulder,
  };
})();
