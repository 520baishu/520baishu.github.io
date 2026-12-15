/* ===== 拾光圣诞 · 卡片工坊（gift.js） =====
   叠在原有粒子树之上的一层：火漆信封 / 来信 / 树牌 / 字幕 / 许愿 / 音乐 / 雪花 / 分享
   纯原生 JS，不依赖任何外部库，不读写网络，数据只存在浏览器 localStorage。 */
(function () {
  'use strict';
  if (window.__xgift) return;
  window.__xgift = true;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY = 'xgift.v2';

  /* ---------------- 摄像头：手机优先前置 ----------------
     原作的取流代码不改，只在外层给 constraints 补一个 facingMode 偏好。
     手机上（含 iPad）自动走前置，桌面外接摄像头不受影响：
     ideal 不满足时浏览器会自己退回默认设备，不会因为这条报错。 */
  (function preferFrontCamera() {
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia || md.__xgiftCam) return;
    var orig = md.getUserMedia.bind(md);
    md.getUserMedia = function (c) {
      c = c || {};
      var v = c.video;
      if (v === true) {
        c.video = { facingMode: { ideal: 'user' } };
      } else if (v && typeof v === 'object' && !v.facingMode && !v.deviceId) {
        v.facingMode = { ideal: 'user' };
      }
      return orig(c);
    };
    md.__xgiftCam = true;
  })();

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var now = new Date();
  var DEF = {
    seen: false,
    letter: {
      to: '亲爱的你',
      title: '写给你的圣诞夜',
      body: '今年也下雪了。\n我把想说的话折成一树星光，等你推门进来。\n往后下的每一场雪，都想和你一起看。',
      sign: '—— 那个想和你一起看雪的人',
      date: now.getFullYear() + ' · 冬 · ' + (now.getMonth() + 1) + '月' + now.getDate() + '日'
    },
    plaque: {
      style: 'ivory',
      show: true,
      eyebrow: 'PINE SHADOW PARLOUR',
      en1: 'Merry',
      en2: 'Christmas',
      cn1: '只有你一个人能懂',
      cn2: '—— 对面的你',
      year: now.getFullYear() + ' · 愿平安喜乐'
    },
    plaqueFold: false,
    panelFold: false,
    camGuide: false,
    skin: 'ivory',
    mood: { snow: 62, warm: 12, music: true, subs: true, sfx: true, volume: 60, lyric: true },
    lyrics: {},
    wishes: []
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function merge(a, b) {
    for (var k in b) {
      if (!Object.prototype.hasOwnProperty.call(b, k)) continue;
      var v = b[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        if (!a[k] || typeof a[k] !== 'object') a[k] = {};
        merge(a[k], v);
      } else a[k] = v;
    }
  }
  var S = (function () {
    var d = clone(DEF);
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) merge(d, JSON.parse(raw));
    } catch (e) { }
    return d;
  })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }

  /* ---------------- 全局材质：象牙纸 / 原木 / 霓虹玻璃 ---------------- */
  var SKINS = [
    { id: 'ivory', name: '象牙纸', desc: '奶白纸面 · 金线 · 松绿玻璃' },
    { id: 'wood', name: '原木', desc: '暖木纹 · 焦糖底 · 暖金字' },
    { id: 'neon', name: '霓虹玻璃', desc: '暗青玻璃 · 荧光青边 · 发光字' }
  ];
  /* 老版本只存过 plaque.style，迁移成全局材质 */
  if (!S.skin || !SKINS.some(function (k) { return k.id === S.skin; })) {
    S.skin = SKINS.some(function (k) { return k.id === S.plaque.style; }) ? S.plaque.style : 'ivory';
  }
  function applySkin(id, quiet) {
    if (!SKINS.some(function (k) { return k.id === id; })) id = 'ivory';
    S.skin = id;
    document.documentElement.setAttribute('data-skin', id);
    save();
    syncSkinUi();
    if (!quiet) {
      var k = SKINS.filter(function (x) { return x.id === id; })[0];
      toast('材质已换成「' + k.name + '」，面板和按钮一起变');
    }
  }
  /* 树牌（和右侧书签）单独一套材质，跟全局皮肤互不影响 */
  function applyPlaqueStyle(id, quiet) {
    if (!SKINS.some(function (k) { return k.id === id; })) id = 'ivory';
    S.plaque.style = id;
    save();
    renderPlaque();
    syncSkinUi();
    if (!quiet) {
      var k = SKINS.filter(function (x) { return x.id === id; })[0];
      toast('树牌换成「' + k.name + '」，其他面板不变');
    }
  }
  function syncSkinUi() {
    var m = document.getElementById('x-studio');
    if (m) {
      m.querySelectorAll('.x-skin-card').forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-skin') === S.skin ? 'true' : 'false');
      });
      var sel = document.getElementById('x-p-style');
      if (sel) sel.value = S.plaque.style;
    }
  }

  /* ---------------- 小工具层：Toast ---------------- */
  var toastEl = null, toastTimer = 0;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'x-toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2600);
  }

  /* ---------------- 雪花 + 星尘层 ---------------- */
  var Snow = {
    cv: null, ctx: null, W: 0, H: 0, flakes: [], sparks: [], raf: 0,
    sprite: null, last: 0, gap: 32,
    init: function () {
      if (this.cv) return;
      this.cv = document.createElement('canvas');
      this.cv.id = 'x-snow';
      document.body.appendChild(this.cv);
      this.ctx = this.cv.getContext('2d');
      this.makeSprite();
      this.resize();
      window.addEventListener('resize', this.resize.bind(this));
      this.loop();
    },
    /* 预渲染一颗柔边雪粒，逐帧 drawImage 比每帧 arc+fill 便宜得多 */
    makeSprite: function () {
      var s = document.createElement('canvas');
      s.width = s.height = 32;
      var g = s.getContext('2d');
      var rg = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      rg.addColorStop(0, 'rgba(255,255,255,1)');
      rg.addColorStop(.45, 'rgba(255,255,255,.85)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(16, 16, 16, 0, 6.2832); g.fill();
      this.sprite = s;
    },
    resize: function () {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      this.W = window.innerWidth; this.H = window.innerHeight;
      this.cv.width = Math.round(this.W * dpr);
      this.cv.height = Math.round(this.H * dpr);
      this.cv.style.width = this.W + 'px';
      this.cv.style.height = this.H + 'px';
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.build();
    },
    count: function () { return Math.round((S.mood.snow / 100) * 92); },
    build: function () {
      var n = this.count(), arr = [];
      for (var i = 0; i < n; i++) arr.push(this.make(true));
      this.flakes = arr;
    },
    make: function (anywhere) {
      return {
        x: Math.random() * this.W,
        y: anywhere ? Math.random() * this.H : -12,
        r: 0.7 + Math.random() * 2.3,
        vy: 0.22 + Math.random() * 0.85,
        vx: -0.18 + Math.random() * 0.36,
        ph: Math.random() * Math.PI * 2,
        a: 0.26 + Math.random() * 0.6
      };
    },
    burst: function (x, y, n, gold) {
      n = n || 16;
      for (var i = 0; i < n; i++) {
        var ang = Math.random() * Math.PI * 2;
        var sp = 0.7 + Math.random() * 3.4;
        this.sparks.push({
          x: x, y: y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 0.5,
          life: 1, decay: 0.012 + Math.random() * 0.02,
          size: 0.8 + Math.random() * 2.2,
          gold: gold || (Math.random() < 0.55)
        });
      }
    },
    loop: function () {
      var self = this;
      var step = function (now) {
        self.raf = requestAnimationFrame(step);
        if (document.hidden) return;
        /* 雪与星尘按 ~30fps 画，省一半合成开销，肉眼看不出来 */
        if (now - self.last < self.gap) return;
        self.gap = 32;
        self.last = now;
        /* 开场建树时这层是隐的，直接跳过绘制 */
        if (document.body.classList.contains('x-building')) return;
        var c = self.ctx;
        c.clearRect(0, 0, self.W, self.H);
        var draw = (function (ctx, sp) {
          return function (x, y, r, alpha) {
            var d = r * 2.6;
            ctx.globalAlpha = alpha;
            ctx.drawImage(sp, x - d / 2, y - d / 2, d, d);
          };
        })(c, self.sprite);
        if (S.mood.snow > 0) {
          var target = self.count();
          while (self.flakes.length < target) self.flakes.push(self.make(false));
          if (self.flakes.length > target) self.flakes.length = target;
          c.globalCompositeOperation = 'lighter';
          for (var i = 0; i < self.flakes.length; i++) {
            var f = self.flakes[i];
            f.ph += 0.024;
            f.x += f.vx * 2 + Math.sin(f.ph) * 0.7;
            f.y += f.vy * 2;
            if (f.y > self.H + 8) { f.y = -10; f.x = Math.random() * self.W; }
            if (f.x < -10) f.x = self.W + 8;
            if (f.x > self.W + 10) f.x = -8;
            draw(f.x, f.y, f.r, f.a);
          }
        }
        // 星尘
        if (self.sparks.length) {
          c.globalCompositeOperation = 'lighter';
          for (var k = self.sparks.length - 1; k >= 0; k--) {
            var s = self.sparks[k];
            s.x += s.vx * 2; s.y += s.vy * 2;
            s.vy += 0.09; s.vx *= 0.97; s.vy *= 0.97;
            s.life -= s.decay * 2;
            if (s.life <= 0) { self.sparks.splice(k, 1); continue; }
            draw(s.x, s.y, s.size * (0.5 + s.life) * 1.5, s.life * (s.gold ? 0.9 : 0.85));
          }
        }
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
      };
      if (!this.raf) this.raf = requestAnimationFrame(step);
    }
  };

  /* ---------------- 本机音频存储（IndexedDB，只保存在这台电脑） ---------------- */
  function idbOpen() {
    return new Promise(function (res, rej) {
      var req = indexedDB.open('xgift-media', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('files'); };
      req.onsuccess = function () { res(req.result); };
      req.onerror = function () { rej(req.error); };
    });
  }
  function idbPut(key, val) {
    return idbOpen().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').put(val, key);
        tx.oncomplete = function () { res(); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function idbGet(key) {
    return idbOpen().then(function (db) {
      return new Promise(function (res, rej) {
        var r = db.transaction('files', 'readonly').objectStore('files').get(key);
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      });
    });
  }
  function idbDel(key) {
    return idbOpen().then(function (db) {
      return new Promise(function (res) {
        var tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').delete(key);
        tx.oncomplete = function () { res(); };
        tx.onerror = function () { res(); };
      });
    });
  }

  /* ---------------- 背景音乐：多首曲库 + 换歌 ---------------- */
  var pendingMusicHint = false;   // 开场建树期间不放提示，等火漆信出来再说
  // 开场提示按顺序排队：先「点一下播放音乐」，再「点右上角看信」
  function introHintSeq() {
    var d = 0;
    if (pendingMusicHint) {
      pendingMusicHint = false;
      d = 1600;
      setTimeout(function () { toast('点一下画面任意位置，音乐就开始播'); }, d);
      d += 3600;
    } else {
      d = 1400;
    }
    setTimeout(function () { toast('点右上角 ✉ 可以再读一遍那封信'); }, d);
  }
  var BGM = {
    el: null, tracks: [], idx: -1,
    FALLBACK: ['music/bgm.mp3', 'music/bgm.m4a', 'music/bgm.wav', 'music/bgm.ogg', 'music/bgm.flac'],
    init: function () {
      var a = document.createElement('audio');
      a.loop = true; a.preload = 'auto'; a.style.display = 'none';
      a.setAttribute('playsinline', '');
      document.body.appendChild(a);
      this.el = a;
      this.applyVolume();
      a.addEventListener('loadedmetadata', function () { Lyric.parse(); });
      a.addEventListener('play', function () { Lyric.onPlay(); BGM.updateLabel(); });
      a.addEventListener('pause', function () { Lyric.onPause(); BGM.updateLabel(); });
      // 一首放完自动接下一首（只有一首时循环这首）
      a.addEventListener('ended', function () { BGM.advance(); });
      var self = this;
      this.restoreLocal().then(function () { self.loadFolder(); });
    },
    has: function () { return !!(this.el && this.el.getAttribute('src')); },
    restoreLocal: function () {
      var self = this;
      return idbGet('playlist').then(function (list) {
        if (!list || !list.length) return;
        list.forEach(function (item) {
          if (!item || !item.blob) return;
          self.tracks.push({ name: item.name || '本机音频', url: URL.createObjectURL(item.blob), kind: 'local', blob: item.blob });
        });
      }).catch(function () { });
    },
    loadFolder: function () {
      var self = this;
      fetch('music/playlist.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          var names = j ? (Array.isArray(j) ? j : (j.tracks || [])) : [];
          if (!names.length) { self.probe(0); return; }
          Promise.all(names.map(function (n) {
            var url = 'music/' + String(n).replace(/^music\//, '');
            return fetch(url, { method: 'HEAD' })
              .then(function (r) { return r.ok ? url : null; })
              .catch(function () { return null; });
          })).then(function (urls) {
            var found = false;
            urls.forEach(function (u) { if (u) { self.addFolderUrl(u); found = true; } });
            if (!found) self.probe(0); else self.ready();
          });
        })
        .catch(function () { self.probe(0); });
    },
    addFolderUrl: function (url) {
      if (this.tracks.some(function (t) { return t.url === url; })) return;
      var name = url.replace(/^music\//, '').replace(/\.[^.]+$/, '');
      this.tracks.push({ name: name, url: url, kind: 'folder' });
    },
    probe: function (i) {
      var self = this;
      if (i >= this.FALLBACK.length) { this.ready(); return; }
      var url = this.FALLBACK[i];
      fetch(url, { method: 'HEAD' }).then(function (r) {
        if (r && r.ok) self.addFolderUrl(url);
        self.probe(i + 1);
      }).catch(function () { self.probe(i + 1); });
    },
    ready: function () {
      this.folderDone = true;
      this.buildList();
      if (this.tracks.length && this.idx < 0) this.setSrc(0, false);
      this.updateLabel();
      // 曲库就绪：若开着音乐就续上（已解锁则立即出声，未解锁会静默失败，等第一次点击补播）
      if (S.mood.music) this.autoPlay();
    },
    setSrc: function (i, play) {
      if (!this.tracks.length) return;
      this.idx = Math.max(0, Math.min(i, this.tracks.length - 1));
      this.el.src = this.tracks[this.idx].url;
      try { this.el.load(); } catch (e) { }
      this.applyVolume();
      if (play) this.play();
      this.buildList();
      this.updateLabel();
      Lyric.loadLrc();
    },
    select: function (i) {
      if (!this.tracks.length) return;
      var was = !!S.mood.music;
      this.idx = i;
      this.el.src = this.tracks[i].url;
      try { this.el.load(); } catch (e) { }
      this.applyVolume();
      if (was) this.play();
      this.buildList();
      this.updateLabel();
      Lyric.loadLrc();
    },
    // 播完自动接下一首（曲库只有一首时就单曲循环）
    advance: function (delta) {
      if (!this.tracks.length) return;
      if (this.tracks.length < 2) {
        try { this.el.currentTime = 0; } catch (e) { }
        var p0 = this.el.play(); if (p0 && p0.catch) p0.catch(function () { });
        return;
      }
      Lyric.greet();
      this.idx = (this.idx + (delta || 1) + this.tracks.length) % this.tracks.length;
      this.el.src = this.tracks[this.idx].url;
      try { this.el.load(); } catch (e) { }
      this.applyVolume();
      var p = this.el.play(); if (p && p.catch) p.catch(function () { });
      this.buildList();
      this.updateLabel();
      Lyric.loadLrc();
      toast('接着放「' + this.tracks[this.idx].name + '」');
    },
    next: function (delta) {
      if (!this.tracks.length) { toast('还没有音频文件，先往 music 文件夹放几首'); return; }
      if (this.tracks.length < 2) { toast('曲库只有 1 首，再放几首就能换了'); return; }
      var was = !!S.mood.music && !this.el.paused;
      this.idx = (this.idx + (delta || 1) + this.tracks.length) % this.tracks.length;
      this.el.src = this.tracks[this.idx].url;
      try { this.el.load(); } catch (e) { }
      this.applyVolume();
      if (was) { var p = this.el.play(); if (p && p.catch) p.catch(function () { }); }
      this.buildList();
      this.updateLabel();
      Lyric.loadLrc();
      toast(((delta || 1) < 0 ? '回到「' : '换到「') + this.tracks[this.idx].name + '」');
    },
    play: function () {
      if (!this.has()) return false;
      // 曲库有多首时关掉单曲循环，交给 ended 事件接下一首
      this.el.loop = this.tracks.length < 2;
      if (Music.playing) Music.stop();
      var self = this;
      var p = this.el.play();
      if (p && p.catch) p.catch(function (e) {
        if (e && e.name === 'NotAllowedError' && !self.warned) {
          self.warned = true;
          if (document.body.classList.contains('x-building')) pendingMusicHint = true;
          else toast('点一下画面任意位置，音乐就开始播');
        }
      });
      S.mood.music = true; save(); syncHud();
      Lyric.onPlay();
      return true;
    },
    pause: function () { if (this.el) this.el.pause(); Lyric.onPause(); },
    // 自动播放：有歌就放歌；确实一首都没有才退到合成铃声
    autoPlay: function () {
      if (!S.mood.music) return;
      if (this.has()) { this.play(); return; }
      if (this.folderDone && !this.tracks.length) Music.start();
    },
    applyVolume: function () {
      if (this.el) this.el.volume = Math.min(1, (S.mood.volume / 100) * 0.95);
    },
    buildList: function () {
      var sel = $('#x-m-track'); if (!sel) return;
      var html = this.tracks.map(function (t, i) {
        return '<option value="' + i + '">' + esc(t.name) + (t.kind === 'local' ? '（本机）' : '') + '</option>';
      }).join('');
      sel.innerHTML = html || '<option value="-1">还没有音频，先往 music 文件夹放几首</option>';
      sel.value = String(this.idx < 0 ? -1 : this.idx);
      var nx = $('#x-m-next'); if (nx) nx.disabled = this.tracks.length < 1;
    },
    updateLabel: function () {
      var n = $('#x-m-audio-name');
      var st = (this.el && this.has() && !this.el.paused) ? '正在播放' : '已暂停';
      if (n) {
        if (!this.tracks.length) n.textContent = '当前：网页合成铃声（Jingle Bells）';
        else {
          var t = this.tracks[this.idx] || this.tracks[0];
          n.textContent = '当前：' + t.name + '（第 ' + (this.idx + 1) + ' / ' + this.tracks.length + ' 首 · ' + st + '）';
        }
      }
      if (window.Studio && Studio.syncPlayBtn) Studio.syncPlayBtn();
    },
    pick: function (files) {
      if (!files || !files.length) return;
      var self = this, start = this.tracks.length;
      Array.prototype.forEach.call(files, function (f) {
        if (f.size > 60 * 1024 * 1024) { toast('「' + f.name + '」超过 60MB，先跳过'); return; }
        self.tracks.push({ name: (f.name || '本机音频').replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f), kind: 'local', blob: f });
      });
      if (this.tracks.length === start) return;
      this.saveLocal();
      this.setSrc(start, true);
      toast('加入 ' + (this.tracks.length - start) + ' 首 · 正在播「' + this.tracks[start].name + '」');
    },
    saveLocal: function () {
      var list = this.tracks.filter(function (t) { return t.kind === 'local'; })
        .map(function (t) { return { name: t.name, blob: t.blob }; });
      idbPut('playlist', list).catch(function () { });
    },
    clearLocal: function () {
      this.tracks = this.tracks.filter(function (t) { return t.kind !== 'local'; });
      idbDel('playlist').catch(function () { });
      if (this.tracks.length) { this.idx = 0; this.setSrc(0, !!S.mood.music); }
      else {
        this.pause(); this.el.removeAttribute('src');
        try { this.el.load(); } catch (e) { }
        S.mood.music = false; save(); syncHud();
        if (Music.playing) Music.stop();
      }
      this.buildList(); this.updateLabel();
      toast('已移除本机添加的音频');
    },
    clear: function () {
      this.pause();
      S.mood.music = false; save(); syncHud();
      if (Music.playing) Music.stop();
      this.updateLabel();
      toast('已暂停音频 · 点 ♫ 可听内置铃声');
    }
  };

  /* ---------------- 歌词字幕（LRC 同步 / KTV 双行） ---------------- */
  function parseLRC(text) {
    var out = [];
    text.split(/\r?\n/).forEach(function (line) {
      var m = line.match(/^((?:\[\d{1,2}:\d{1,2}(?:[.:]\d{1,3})?\])+)(.*)$/);
      if (!m) return;
      var txt = m[2].trim();
      var stamps = m[1].match(/\[\d{1,2}:\d{1,2}(?:[.:]\d{1,3})?\]/g) || [];
      stamps.forEach(function (s) {
        var p = s.slice(1, -1).split(/[:.]/);
        var mm = parseInt(p[0], 10) || 0;
        var ss = parseInt(p[1], 10) || 0;
        var fr = p[2] ? parseInt(p[2], 10) : 0;
        var mul = p[2] ? Math.pow(10, p[2].length) : 1;
        out.push({ t: mm * 60 + ss + fr / mul, s: txt });
      });
    });
    out.sort(function (a, b) { return a.t - b.t; });
    return out.filter(function (o) { return !!o.s; });
  }
  function fmtStamp(t) {
    var m = Math.floor(t / 60), s = t - m * 60;
    return '[' + (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s.toFixed(2) : s.toFixed(2)) + ']';
  }

  // 0:42 / 3:02 这种时钟
  function clock(t) {    t = Math.max(0, Math.floor(t || 0));
    var m = Math.floor(t / 60), s = t % 60;
    return m + ':' + (s < 10 ? '0' + s : s);
  }

  var GREET = '圣诞快乐！';

  var Lyric = {
    el: null, lines: [], idx: -1, raf: 0, key: '', tapIdx: 0, seeking: false, vis: false,
    ensure: function () {
      if (this.el) return;
      this.el = document.createElement('div');
      this.el.id = 'x-lyric';
      this.el.innerHTML = '<div class="x-ly-cur"></div><div class="x-ly-next"></div>' +
        '<div class="x-pb"><span class="x-pb-t" id="x-pb-t0">0:00</span>' +
        '<div class="x-pb-track" id="x-pb-tk"><i class="x-pb-fill" id="x-pb-fill"></i>' +
        '<i class="x-pb-knob" id="x-pb-knob"></i></div>' +
        '<span class="x-pb-t" id="x-pb-t1">0:00</span></div>';
      document.body.appendChild(this.el);
      this.bindBar();
    },
    // 进度条：点/拖改 currentTime，歌词跟着跳
    bindBar: function () {
      var tk = document.getElementById('x-pb-tk');
      if (!tk) return;
      var self = this;
      var seekTo = function (ev) {
        if (!BGM.el || !isFinite(BGM.el.duration) || !BGM.el.duration) return;
        var r = tk.getBoundingClientRect();
        var px = (ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX) - r.left;
        var p = Math.max(0, Math.min(1, px / r.width));
        try { BGM.el.currentTime = p * BGM.el.duration; } catch (e) { }
        self.syncBar();
        self.render(BGM.el.currentTime);
      };
      var move = function (ev) { if (self.seeking) { ev.preventDefault(); seekTo(ev); } };
      var up = function () {
        if (!self.seeking) return;
        self.seeking = false;
        tk.classList.remove('grab');
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (self.wasPlay && BGM.el) {
          var p = BGM.el.play();
          if (p && p.catch) p.catch(function () { });
        }
        self.syncBar();
      };
      tk.addEventListener('pointerdown', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        self.seeking = true;
        self.wasPlay = !!(BGM.el && !BGM.el.paused);
        if (BGM.el) { try { BGM.el.pause(); } catch (e) { } }
        tk.classList.add('grab');
        seekTo(ev);
        window.addEventListener('pointermove', move, { passive: false });
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
      });
      tk.addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        if (!self.seeking) seekTo(ev);
      });
    },
    syncBar: function () {
      var f = document.getElementById('x-pb-fill');
      if (!f) return;
      var k = document.getElementById('x-pb-knob');
      var t0 = document.getElementById('x-pb-t0');
      var t1 = document.getElementById('x-pb-t1');
      var d = (BGM.el && isFinite(BGM.el.duration)) ? BGM.el.duration : 0;
      var c = (BGM.el && BGM.el.currentTime) || 0;
      if (!d) {
        f.style.width = '0%';
        if (k) k.style.left = '0%';
        if (t0) t0.textContent = '0:00';
        if (t1) t1.textContent = '0:00';
        return;
      }
      var p = Math.max(0, Math.min(1, c / d));
      f.style.width = (p * 100).toFixed(2) + '%';
      if (k) k.style.left = (p * 100).toFixed(2) + '%';
      if (t0) t0.textContent = clock(c);
      if (t1) t1.textContent = clock(d);
    },
    // 只放音乐没歌词时也让进度条露出来
    refresh: function () {
      this.ensure();
      var hasAudio = !!(BGM.el && BGM.el.getAttribute('src') && S.mood.music);
      // 静置（还没放歌）不占左下角，让诗句字幕留在那儿
      var showLy = !!((this.lines.length || (this.greeting && hasAudio)) && S.mood.lyric);
      this.el.classList.toggle('bar-only', !showLy);
      if (showLy || hasAudio) this.el.classList.add('on');
      else this.el.classList.remove('on');
      // 诗句在右下、歌词在左下，各占一角：不再互相躲，两种都能同时看到
      if (S.mood.subs) Sub.start(1200);
      else Sub.stop();
      this.vis = showLy;
      this.syncBar();
    },
    keyFor: function (t) { return t ? (t.kind + '::' + t.name) : ''; },
    currentKey: function () {
      var t = BGM.tracks[BGM.idx];
      return t ? this.keyFor(t) : '';
    },
    text: function () { return S.lyrics[this.currentKey()] || ''; },
    setText: function (txt) {
      var k = this.currentKey(); if (!k) { toast('先在曲库里选一首'); return; }
      S.lyrics[k] = txt; save(); this.parse();
    },
    clearText: function () {
      var k = this.currentKey(); if (!k) return;
      delete S.lyrics[k]; save(); this.parse(); toast('这首的歌词已删除');
    },
    loadLrc: function () {
      var t = BGM.tracks[BGM.idx];
      if (!t || t.kind !== 'folder') { this.parse(); return; }
      var key = this.keyFor(t);
      if (S.lyrics[key]) { this.parse(); return; }
      var self = this;
      var url = t.url.replace(/\.[^.\/]+$/, '.lrc');
      fetch(url, { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : null; })
        .then(function (txt) {
          if (txt && txt.indexOf('[') >= 0) {
            S.lyrics[key] = txt; save();
          }
          self.parse();
        }).catch(function () { self.parse(); });
    },
    parse: function () {
      this.key = this.currentKey();
      var txt = (S.lyrics[this.key] || '').trim();
      this.idx = -1;
      if (!txt) {
        this.lines = []; this.idx = -1; this.refresh();
        if (this.el) {
          $('.x-ly-next', this.el).textContent = '';
          this.greeting = true;
          $('.x-ly-cur', this.el).textContent = GREET;
        }
        this.refresh();
        return;
      }
      var lines = parseLRC(txt);
      if (!lines.length) {
        var rows = txt.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        var dur = (BGM.el && BGM.el.duration) || 0;
        var step = dur > 6 ? (dur * 0.92) / Math.max(1, rows.length) : 3;
        lines = rows.map(function (s, i) { return { t: 0.4 + i * step, s: s }; });
      }
      this.lines = lines;
      this.idx = -1;
      if (!S.mood.lyric) { this.refresh(); return; }
      // 换歌那一瞬先把上一首的尾句清掉，前奏期间显示祝福
      var t0 = (BGM.el && BGM.el.currentTime) || 0;
      this.greeting = t0 < this.lines[0].t;
      this.refresh();
      if (this.greeting) {
        $('.x-ly-cur', this.el).textContent = GREET;
        $('.x-ly-next', this.el).textContent = this.lines[0].s;
      }
      this.render(t0);
    },
    render: function (time) {
      if (!this.lines.length || !S.mood.lyric) { this.refresh(); return; }
      var i = -1;
      for (var k = 0; k < this.lines.length; k++) {
        if (time >= this.lines[k].t) i = k; else break;
      }
      if (i === this.idx) { this.refresh(); return; }
      this.idx = i;
      this.refresh();
      // 前奏（还没唱到第一句）或上一首刚结束：不残留旧歌词，显示祝福
      if (i < 0) {
        this.greeting = true;
        $('.x-ly-cur', this.el).textContent = GREET;
        $('.x-ly-next', this.el).textContent = (this.lines[0] && this.lines[0].s) || '';
        return;
      }
      this.greeting = false;
      $('.x-ly-cur', this.el).textContent = (this.lines[i] && this.lines[i].s) || GREET;
      $('.x-ly-next', this.el).textContent = (this.lines[i + 1] && this.lines[i + 1].s) || '';
    },
    // 上一首唱完 → 立刻把尾句换成祝福，等下一首前奏过去再出歌词
    greet: function () {
      if (!this.el) return;
      this.idx = -1;
      this.greeting = true;
      $('.x-ly-cur', this.el).textContent = GREET;
      $('.x-ly-next', this.el).textContent = '';
      this.refresh();
    },
    show: function () {
      this.ensure();
      this.el.classList.add('on');
      Sub.stop();
    },
    hide: function () { if (this.el) this.el.classList.remove('on'); },
    tick: function () {
      var self = this;
      if (this.raf) return;
      var loop = function () {
        self.raf = requestAnimationFrame(loop);
        if (!BGM.el) return;
        if (BGM.el.paused) { self.syncBar(); return; }
        self.render(BGM.el.currentTime);
      };
      this.raf = requestAnimationFrame(loop);
    },
    stop: function () {
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.hide();
      if (S.mood.subs) Sub.start(1600);
    },
    onPlay: function () { this.loadLrc(); this.tick(); },
    // 拖进度条时会临时 pause，别把歌词区/进度条一起收掉
    onPause: function () { if (this.seeking) { this.syncBar(); return; } this.stop(); }
  };

  function tapLyric() {
    if (!BGM.el || !BGM.tracks.length) { toast('先在「氛围」里给曲库加一首'); return; }
    if (BGM.el.paused) { toast('先点 ♫ 播放，唱到哪句再打点'); return; }
    var ta = document.getElementById('x-ly-text');
    if (!ta) return;
    var rows = ta.value.split(/\r?\n/);
    var pick = -1;
    for (var i = Lyric.tapIdx || 0; i < rows.length; i++) {
      var s = rows[i].trim();
      if (!s) continue;
      if (/^\[\d{1,2}:\d{1,2}/.test(s)) continue;
      pick = i; break;
    }
    if (pick < 0) {
      for (var j = 0; j < rows.length; j++) {
        var s2 = rows[j].trim();
        if (!s2 || /^\[\d{1,2}:\d{1,2}/.test(s2)) continue;
        pick = j; break;
      }
    }
    if (pick < 0) { toast('每一行都打过点了，可以直接保存'); return; }
    var stamp = fmtStamp(BGM.el.currentTime);
    rows[pick] = stamp + rows[pick].trim();
    ta.value = rows.join('\n');
    Lyric.tapIdx = pick + 1;
    Lyric.setText(ta.value);
    toast('第 ' + (pick + 1) + ' 行 → ' + stamp);
  }

  /* ---------------- 音乐 / 音效（WebAudio 合成，无音频文件） ---------------- */
  var Music = {
    ctx: null, master: null, playing: false, timer: 0, step: 0, next: 0,
    ensure: function () {
      if (this.ctx) return this.ctx;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.18;
        this.master.connect(this.ctx.destination);
      } catch (e) { return null; }
      return this.ctx;
    },
    bell: function (freq, dur, vol) {
      if (!S.mood.sfx) return;
      var c = this.ensure(); if (!c) return;
      if (c.state === 'suspended') c.resume();
      var t = c.currentTime;
      [1, 2.02].forEach(function (mul, idx) {
        var o = c.createOscillator(), g = c.createGain();
        o.type = idx ? 'sine' : 'triangle';
        o.frequency.value = freq * mul;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime((vol || 0.08) / (idx + 1), t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.6));
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + (dur || 0.6) + 0.05);
      }, this);
    },
    // 铃铛音色的旋律音
    note: function (freq, dur, at) {
      var c = this.ctx, t = at;
      var o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
      o.type = 'triangle'; o.frequency.value = freq;
      o2.type = 'sine'; o2.frequency.value = freq * 2;
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur * 1.5);
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.master);
      o.start(t); o2.start(t);
      o.stop(t + dur * 1.6); o2.stop(t + dur * 1.6);
    },
    pad: function (freqs, dur, at) {
      var c = this.ctx;
      freqs.forEach(function (f) {
        var o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(0.022, at + 0.6);
        g.gain.linearRampToValueAtTime(0.0001, at + dur);
        o.connect(g); g.connect(this.master);
        o.start(at); o.stop(at + dur + 0.1);
      });
    },
    start: function () {
      var c = this.ensure(); if (!c || this.playing) return;
      if (c.state === 'suspended') c.resume();
      if (BGM.has()) BGM.pause();
      this.applyVolume();
      this.playing = true;
      Lyric.stop();
      this.step = 0;
      this.next = c.currentTime + 0.15;
      var self = this;
      this.timer = setInterval(function () { self.tick(); }, 220);
      this.tick();
      S.mood.music = true; save(); syncHud();
    },
    stop: function () {
      this.playing = false;
      clearInterval(this.timer); this.timer = 0;
      S.mood.music = false; save(); syncHud();
    },
    toggle: function () {
      if (S.mood.music) {
        if (this.playing) this.stop();
        BGM.pause();
        S.mood.music = false; save(); syncHud();
      } else if (!BGM.play()) {
        this.start();
      }
    },
    applyVolume: function () {
      if (this.master) this.master.gain.value = 0.30 * (S.mood.volume / 100);
    },
    tick: function () {
      if (!this.playing || !this.ctx) return;
      var c = this.ctx, beat = 0.44, MEL = MELODY, bar = 8;
      while (this.next < c.currentTime + 1.4) {
        var idx = this.step % MEL.length;
        var n = MEL[idx];
        if (n[0]) this.note(n[0], n[1] * beat, this.next);
        if (idx % bar === 0) this.pad([130.81, 196.0], bar * beat * 1.02, this.next);
        this.next += n[1] * beat;
        this.step++;
      }
    }
  };
  // 《Jingle Bells》主句（音高 Hz，时值 拍）
  var E4 = 329.63, F4 = 349.23, G4 = 392.0, C5 = 523.25, D5 = 587.33;
  var MELODY = [
    [E4, 1], [E4, 1], [E4, 2],
    [E4, 1], [E4, 1], [E4, 2],
    [E4, 1], [G4, 1], [C5, 1.5], [D5, 0.5], [E4, 4],
    [F4, 1], [F4, 1], [F4, 1.5], [F4, 0.5],
    [F4, 1], [E4, 1], [E4, 1], [E4, 0.5], [E4, 0.5],
    [E4, 1], [D5, 1], [D5, 1], [E4, 1],
    [D5, 2], [G4, 2],
    [0, 2]
  ];

  /* ---------------- 顶栏按钮 ---------------- */
  function syncHud() {
    var m = $('#x-hud-music'), s = $('#x-hud-snow');
    if (m) m.setAttribute('aria-pressed', S.mood.music ? 'true' : 'false');
    if (s) s.setAttribute('aria-pressed', S.mood.snow > 0 ? 'true' : 'false');
    var w = $('#x-warm');
    if (w) w.style.opacity = (S.mood.warm / 100 * 0.85).toFixed(2);
  }
  function buildHud() {
    var host = $('.top-actions');
    if (!host) return;
    var wrap = document.createElement('div');
    wrap.className = 'x-hud';
    wrap.innerHTML =
      '<button id="x-hud-prev" title="上一首">≪</button>' +
      '<button id="x-hud-music" aria-pressed="false" title="背景音乐（网页合成或你自己的曲子）">♫</button>' +
      '<button id="x-hud-next" title="下一首">≫</button>' +
      '<button id="x-hud-snow" aria-pressed="true" title="飘雪开关">❄</button>' +
      '<button id="x-hud-studio" title="卡片工坊：来信 / 树牌 / 许愿 / 氛围">✉</button>';
    host.insertBefore(wrap, host.firstChild);
    $('#x-hud-prev').addEventListener('click', function () { BGM.next(-1); });
    $('#x-hud-music').addEventListener('click', function () { Music.toggle(); });
    $('#x-hud-next').addEventListener('click', function () { BGM.next(1); });
    $('#x-hud-snow').addEventListener('click', function () {
      S.mood.snow = S.mood.snow > 0 ? 0 : 62; save(); syncHud();
    });
    $('#x-hud-studio').addEventListener('click', function () { Studio.open('letter'); });
  }

  /* ---------------- 树牌 ---------------- */
  function renderPlaque() {
    var p = $('#x-plaque');
    if (!p) return;
    var folded = !!S.plaqueFold;
    p.hidden = !S.plaque.show;
    p.classList.toggle('x-fold', folded);
    p.setAttribute('data-style', S.plaque.style);
    $('.x-pl-eyebrow', p).textContent = S.plaque.eyebrow;
    $('.x-pl-en', p).innerHTML = esc(S.plaque.en1) + '<br>' + esc(S.plaque.en2);
    $('.x-pl-cn1', p).textContent = S.plaque.cn1;
    $('.x-pl-cn2', p).textContent = S.plaque.cn2;
    $('.x-pl-year', p).textContent = S.plaque.year;
    var tab = $('#x-pl-tab');
    if (tab) {
      tab.hidden = !(!S.plaque.show || folded);
      tab.setAttribute('data-style', S.plaque.style);
    }
  }
  /* 收起 / 拉回：收起后右侧留一枚竖标签，点了就回来 */
  function foldPlaque(on) {
    S.plaqueFold = !!on;
    if (!on && !S.plaque.show) S.plaque.show = true;
    save(); renderPlaque();
    toast(on ? '树牌收起来了 · 右边「❖」能拉回来' : '树牌回来了');
  }
  function buildPlaque() {
    if ($('#x-plaque')) return;
    var d = document.createElement('div');
    d.id = 'x-plaque';
    d.innerHTML =
      '<div class="x-plaque-inner">' +
      '<div class="x-pl-eyebrow"></div>' +
      '<div class="x-pl-en"></div>' +
      '<div class="x-pl-rule"></div>' +
      '<div class="x-pl-cn1"></div>' +
      '<div class="x-pl-cn2"></div>' +
      '<div class="x-pl-year"></div>' +
      '</div>' +
      '<button class="x-pl-fold" title="收起树牌" aria-label="收起树牌">›</button>' +
      '<button class="x-pl-edit" title="编辑树牌" aria-label="编辑树牌">✎</button>';
    document.body.appendChild(d);
    $('.x-pl-edit', d).addEventListener('click', function () { Studio.open('plaque'); });
    $('.x-pl-fold', d).addEventListener('click', function () { foldPlaque(true); });

    var t = document.createElement('button');
    t.id = 'x-pl-tab';
    t.type = 'button';
    t.hidden = true;
    t.title = '展开树牌';
    t.setAttribute('aria-label', '展开树牌');
    t.innerHTML = '<span class="x-pt-star" aria-hidden="true">❖</span>' +
                  '<span class="x-pt-txt">树牌</span>' +
                  '<span class="x-pt-dot" aria-hidden="true"></span>';
    t.addEventListener('click', function () { foldPlaque(false); });
    document.body.appendChild(t);

    renderPlaque();
  }

  /* ---------------- 逐句字幕 ---------------- */
  var SUBLINES = [
    '灯亮着，雪落着，你来了就好',
    '把想说的话，折成一树星光',
    '雪落下来的声音，替我说了那句没说出口的话',
    '往后的每一场雪，都想和你一起看',
    '我的爱像圣诞树顶的星星，一直都在那儿',
    '远方的烟囱冒着烟，我把祝福寄给风',
    '愿你在冬夜里，也有一盏为你留的灯',
    '如果许愿有用，我希望明年还下雪',
    'Merry Christmas，愿眉目舒展，顺问冬安',
    '这一场雪，只属于你'
  ];
  var Sub = {
    el: null, i: 0, t1: 0, t2: 0, running: false,
    init: function () {
      if (this.el) return;
      this.el = document.createElement('div');
      this.el.id = 'x-sub';
      this.el.setAttribute('aria-live', 'off');
      document.body.appendChild(this.el);
    },
    start: function (delay) {
      if (!S.mood.subs) return;
      this.init();
      if (this.running) return;
      this.running = true;
      var self = this;
      clearTimeout(this.t1); clearTimeout(this.t2);
      this.t1 = setTimeout(function () { self.next(); }, delay == null ? 2200 : delay);
    },
    next: function () {
      var self = this;
      this.el.classList.remove('on');
      this.t2 = setTimeout(function () {
        self.el.textContent = SUBLINES[self.i % SUBLINES.length];
        self.el.classList.add('on');
        self.i++;
        self.t1 = setTimeout(function () {
          self.el.classList.remove('on');
          self.t2 = setTimeout(function () { self.next(); }, 1700);
        }, 4600);
      }, 1200);
    },
    stop: function () {
      this.running = false;
      clearTimeout(this.t1); clearTimeout(this.t2);
      if (this.el) this.el.classList.remove('on');
    },
    // 立刻换一句（氛围面板「换一句雪话」用）
    jump: function () {
      this.init();
      clearTimeout(this.t1); clearTimeout(this.t2);
      this.running = true;
      this.el.classList.remove('on');
      this.el.textContent = SUBLINES[this.i % SUBLINES.length];
      this.i++;
      this.el.classList.add('on');
      var self = this;
      this.t2 = setTimeout(function () {
        self.el.classList.remove('on');
        self.t2 = setTimeout(function () { self.next(); }, 900);
      }, 4200);
    }
  };

  /* ---------------- 工具：base64 ---------------- */
  function b64e(str) {
    return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64d(str) {
    var s = str.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return decodeURIComponent(escape(atob(s)));
  }
  function readHash() {
    var m = location.hash.match(/card=([^&]+)/);
    if (!m) return null;
    try { return JSON.parse(b64d(decodeURIComponent(m[1]))); } catch (e) { return null; }
  }

  /* ---------------- 火漆信封 ---------------- */
  var Gate = {
    el: null, shared: null, opened: false,
    show: function (shared) {
      if (this.el) return;
      this.shared = shared || null;
      var card = shared || S.letter;
      var g = document.createElement('div');
      g.id = 'x-gate';
      g.className = 'x-gate';
      var stars = '';
      for (var i = 0; i < 46; i++) {
        stars += '<i style="left:' + (Math.random() * 100).toFixed(2) + '%;top:' + (Math.random() * 100).toFixed(2) +
          '%;animation-delay:' + (Math.random() * 4).toFixed(2) + 's;opacity:' + (0.3 + Math.random() * 0.7).toFixed(2) + '"></i>';
      }
      var hint = shared ? '轻触火漆印 · TA 给你留了一封信' : '轻触火漆印 · 拆开你的圣诞夜';
      g.innerHTML =
        '<div class="x-gate-stars">' + stars + '</div>' +
        '<div class="x-stage">' +
        '<div class="x-env" role="button" tabindex="0" aria-label="轻触火漆印，拆开这封信">' +
        '<div class="x-env-back"></div>' +
        '<div class="x-env-flap"></div>' +
        '<div class="x-env-seal"><span>拾光</span></div>' +
        '<div class="x-env-hint">' + esc(hint) + '</div>' +
        '</div>' +
        '<article class="x-letter" role="article" aria-label="圣诞来信">' +
        '<div class="x-letter-eyebrow">· A little christmas letter ·</div>' +
        '<h2>' + esc(card.title) + '<small>MERRY CHRISTMAS</small></h2>' +
        '<div class="x-letter-to">' + esc(card.to) + '：</div>' +
        '<div class="x-letter-body">' + esc(card.body) + '</div>' +
        '<div class="x-letter-sign">' + esc(card.sign) + '</div>' +
        '<div class="x-letter-date">' + esc(card.date) + '</div>' +
        '<div class="x-letter-acts">' +
        '<button class="x-primary" id="x-enter">' + (shared ? '进入这棵圣诞树' : '推门进入圣诞树') + ' →</button>' +
        '<button id="x-edit">' + (shared ? '回一封信给 TA' : '改写这封信') + '</button>' +
        '</div>' +
        '</article>' +
        '</div>';
      document.body.appendChild(g);
      this.el = g;

      var env = $('.x-env', g);
      var self = this;
      var open = function () {
        if (self.opened) return;
        self.opened = true;
        env.classList.add('open');
        Music.bell(760, 0.9, 0.1);
        setTimeout(function () { g.classList.add('read'); }, 600);
      };
      env.addEventListener('click', open);
      introHintSeq();
      env.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
      $('#x-enter', g).addEventListener('click', function () {
        self.close();
        var r = $('#scene');
        if (r) {
          var rect = r.getBoundingClientRect();
          Snow.burst(rect.width / 2, rect.height * 0.42, 40, true);
        }
        Music.bell(1046, 1.1, 0.09);
        toast('Welcome · 欢迎来到这场只属于你的雪');
      });
      $('#x-edit', g).addEventListener('click', function () {
        self.close(true);
        Studio.open('letter');
      });
    },
    close: function (keepGate) {
      var self = this;
      if (!this.el) return;
      this.el.classList.add('closing');
      var el = this.el;
      this.el = null;
      if (!this.shared) { S.seen = true; save(); }
      setTimeout(function () { if (el && el.parentNode) el.parentNode.removeChild(el); }, 700);
      Sub.start(2600);
      BGM.autoPlay();
    }
  };

  /* ---------------- 卡片工坊（弹窗） ---------------- */
  var Studio = {
    el: null, tab: 'letter',
    build: function () {
      if (this.el) return;
      var m = document.createElement('div');
      m.className = 'x-modal';
      m.id = 'x-studio';
      m.innerHTML =
        '<div class="x-sheet" role="dialog" aria-modal="true" aria-label="卡片工坊">' +
        '<div class="x-sheet-hd"><h3>卡片工坊 · 把这份礼物写成你的</h3><button class="x-close" id="x-st-close" aria-label="关闭">关闭 ✕</button></div>' +
        '<div class="x-tabs" role="tablist">' +
        '<button role="tab" data-tab="letter" aria-selected="true">✉ 来信</button>' +
        '<button role="tab" data-tab="plaque" aria-selected="false">❖ 树牌</button>' +
        '<button role="tab" data-tab="wish" aria-selected="false">★ 许愿</button>' +
        '<button role="tab" data-tab="lyric" aria-selected="false">♪ 歌词</button>' +
        '<button role="tab" data-tab="mood" aria-selected="false">⚙ 氛围</button>' +
        '<button role="tab" data-tab="skin" aria-selected="false">◈ 材质</button>' +
        '</div>' +

        '<section class="x-pane on" data-pane="letter">' +
        '<div class="x-row">' +
        '<label class="x-field"><span>收信人称呼</span><input id="x-l-to" maxlength="24"></label>' +
        '<label class="x-field"><span>署名（寄信人）</span><input id="x-l-sign" maxlength="30"></label>' +
        '</div>' +
        '<label class="x-field"><span>标题</span><input id="x-l-title" maxlength="24"></label>' +
        '<label class="x-field"><span>正文（换行会被保留）</span><textarea id="x-l-body" maxlength="600"></textarea></label>' +
        '<label class="x-field"><span>落款日期</span><input id="x-l-date" maxlength="30"></label>' +
        '<div class="x-row" style="margin-top:4px">' +
        '<button class="x-btn primary" id="x-l-save">保存这封信</button>' +
        '<button class="x-btn" id="x-l-preview">预览火漆信封</button>' +
        '</div>' +
        '<label class="x-field" style="margin-top:14px"><span>专属链接（对方打开先看到信封）</span>' +
        '<textarea id="x-l-url" readonly style="min-height:64px;font-size:11.5px"></textarea></label>' +
        '<div class="x-row">' +
        '<button class="x-btn" id="x-l-link">生成并复制链接</button>' +
        '<button class="x-btn" id="x-l-png">下载贺卡 PNG</button>' +
        '</div>' +
        '<p class="x-hint">链接里只装着你写下的文字，<b>不放照片、不经服务器</b>。现在站点跑在本机的话，链接只有这台电脑打得开；想发给别人，需要把整站放到能公网访问的地方再生成一次。</p>' +
        '</section>' +

        '<section class="x-pane" data-pane="plaque">' +
        '<label class="x-field"><span>树牌上排小字（英文）</span><input id="x-p-eyebrow" maxlength="30"></label>' +
        '<div class="x-row">' +
        '<label class="x-field"><span>英文第一行</span><input id="x-p-en1" maxlength="16"></label>' +
        '<label class="x-field"><span>英文第二行</span><input id="x-p-en2" maxlength="16"></label>' +
        '</div>' +
        '<label class="x-field"><span>中文副标</span><input id="x-p-cn1" maxlength="24"></label>' +
        '<label class="x-field"><span>中文落款</span><input id="x-p-cn2" maxlength="24"></label>' +
        '<label class="x-field"><span>加刻一行（年份 / 祝福）</span><input id="x-p-year" maxlength="30"></label>' +
        '<div class="x-row">' +
        '<label class="x-field"><span>材质</span><select id="x-p-style"><option value="ivory">象牙纸</option><option value="wood">原木牌</option><option value="neon">霓虹玻璃</option></select></label>' +
        '<label class="x-field"><span>显示</span><select id="x-p-show"><option value="1">立在树旁</option><option value="0">先收起来</option></select></label>' +
        '</div>' +
        '<button class="x-btn primary" id="x-p-save">刻到树上</button>' +
        '</section>' +

        '<section class="x-pane" data-pane="wish">' +
        '<label class="x-field"><span>写下你的愿望，让它升到雪夜里去</span><textarea id="x-w-text" maxlength="80" style="min-height:74px"></textarea></label>' +
        '<div class="x-row"><button class="x-btn primary" id="x-w-send">✧ 放飞愿望</button><button class="x-btn" id="x-w-clear">清空记录</button></div>' +
        '<p class="x-hint">这棵树已经收下 <b id="x-w-count">0</b> 个愿望（只记在这台电脑上）。</p>' +
        '<ul class="x-wishlist" id="x-w-list"></ul>' +
        '</section>' +

        '<section class="x-pane" data-pane="lyric">' +
        '<p class="x-hint" style="margin-top:0;margin-bottom:8px">当前曲目：<b id="x-ly-cur">—</b></p>' +
        '<label class="x-field"><span>歌词（一行一句；前面带 [00:12.50] 时间戳就按时间走，不带时间戳会按歌曲时长自动均分）</span>' +
        '<textarea id="x-ly-text" style="min-height:168px;font-family:Consolas,Menlo,monospace;font-size:12px;line-height:1.85"></textarea></label>' +
        '<div class="x-row">' +
        '<button class="x-btn primary" id="x-ly-save">保存歌词</button>' +
        '<button class="x-btn" id="x-ly-tap">⏱ 打点：下一句记在此刻</button>' +
        '</div>' +
        '<label class="x-field"><span>导入 .lrc 文件（可选）</span><input type="file" id="x-ly-file" accept=".lrc,.txt,text/plain"></label>' +
        '<div class="x-row"><button class="x-btn" id="x-ly-clear">删除这首的歌词</button></div>' +
        '<p class="x-hint">打点用法：先点 ♫ 播放，把纯歌词一行一句贴进来，唱到哪句就点一次「打点」，它会把这句的时间戳补上；打歪了删掉那行方括号再来。也可以在 music 文件夹里放一个和曲子同名的 .lrc（bgm.mp3 ↔ bgm.lrc），进页面自动加载。歌词字幕开启时，副标题诗句会暂时让位。</p>' +
        '</section>' +
        '<section class="x-pane" data-pane="mood">' +
        '<div class="x-slider"><span style="font-size:12px;color:#c9b993;width:56px">雪量</span><input id="x-m-snow" type="range" min="0" max="200" step="1"><output id="x-m-snow-o"></output></div>' +
        '<div class="x-slider"><span style="font-size:12px;color:#c9b993;width:56px">暖光</span><input id="x-m-warm" type="range" min="0" max="100" step="1"><output id="x-m-warm-o"></output></div>' +
        '<div class="x-checks">' +
        '<label><input type="checkbox" id="x-m-subs"> 逐句字幕（右下角那几句雪话）</label>' +
        '<label><input type="checkbox" id="x-m-lyric"> 歌词字幕（左下角，带进度条）</label>' +
        '<label><input type="checkbox" id="x-m-music"> 背景音乐</label>' +
        '<label><input type="checkbox" id="x-m-sfx"> 音效（点雪花有声）</label>' +
        '</div>' +
        '<div class="x-row"><button class="x-btn" id="x-m-subs-next">换一句雪话</button></div>' +
        '<div class="x-slider"><span style="font-size:12px;color:#c9b993;width:56px">音量</span><input id="x-m-vol" type="range" min="0" max="100" step="1"><output id="x-m-vol-o"></output></div>' +
        '<label class="x-field"><span>曲库（多首，可随时换）</span><select id="x-m-track"><option value="-1">还没有音频</option></select></label>' +
        '<div class="x-row">' +
        '<button class="x-btn" id="x-m-prev">≪ 上一首</button>' +
        '<button class="x-btn" id="x-m-toggle">▶ 播放</button>' +
        '<button class="x-btn" id="x-m-next">≫ 下一首</button>' +
        '</div>' +
        '<div class="x-row"><button class="x-btn" id="x-m-audio-clear">停掉音频，听内置铃声</button></div>' +
        '<label class="x-field" style="margin-top:10px"><span>添加本机音频（可多选，只存在这台电脑）</span><input type="file" id="x-m-audio" accept="audio/*" multiple></label>' +
        '<p class="x-hint" id="x-m-audio-name">当前：网页合成铃声（Jingle Bells）</p>' +
        '<div class="x-row"><button class="x-btn" id="x-m-local-clear">移除本机添加的音频</button></div>' +
        '<p class="x-hint">站点会读 <b>music/playlist.json</b> 里列出的曲子（没有这个文件就按 bgm.mp3 / bgm.m4a / bgm.wav / bgm.ogg / bgm.flac 找一份）；' +
        'music 文件夹里的曲子会跟着整站一起发出去，这里选的只存在你这台电脑。</p>' +
        '<div class="x-row"><button class="x-btn" id="x-m-reset">恢复默认氛围</button><button class="x-btn" id="x-m-wipe">清除本机记录</button></div>' +
        '<p class="x-hint">「清除本机记录」会删掉这封信、树牌和愿望，并把开场信封恢复成第一次的样子。</p>' +
        '</section>' +

        '<section class="x-pane" data-pane="skin">' +
        '<p class="x-hint" style="margin-top:0;margin-bottom:10px">选一套材质，<b>面板和按钮一起换</b>：火漆信封、信纸、卡片工坊、顶部小按钮、歌词字幕、手势速览卡、许愿小牌。<b>右侧树牌和书签不在其中</b>，它有一套自己的材质，在「❖ 树牌」页里单独选。</p>' +
        '<div class="x-skin-grid">' +
        SKINS.map(function (k) {
          return '<button type="button" class="x-skin-card" data-skin="' + k.id + '" aria-pressed="false">' +
            '<div class="x-sk-sw"></div>' +
            '<div class="x-sk-n">' + k.name + '</div>' +
            '<div class="x-sk-d">' + k.desc + '</div></button>';
        }).join('') +
        '</div>' +
        '<p class="x-hint">树牌有自己的材质：在「❖ 树牌」页的下拉框里选象牙纸 / 原木牌 / 霓虹玻璃，只换树牌和右侧书签，不影响上面这些面板。</p>' +
        '</section>' +
        '</div>';
      document.body.appendChild(m);
      this.el = m;
      var self = this;
      $('#x-st-close', m).addEventListener('click', function () { self.close(); });
      m.addEventListener('click', function (e) { if (e.target === m) self.close(); });
      $$('.x-tabs button', m).forEach(function (b) {
        b.addEventListener('click', function () { self.open(b.getAttribute('data-tab')); });
      });
      this.wire();
    },
    wire: function () {
      var m = this.el;
      // 来信
      $('#x-l-save', m).addEventListener('click', function () {
        S.letter.to = $('#x-l-to').value.trim() || DEF.letter.to;
        S.letter.sign = $('#x-l-sign').value.trim() || DEF.letter.sign;
        S.letter.title = $('#x-l-title').value.trim() || DEF.letter.title;
        S.letter.body = $('#x-l-body').value.replace(/\s+$/, '') || DEF.letter.body;
        S.letter.date = $('#x-l-date').value.trim() || DEF.letter.date;
        save(); toast('信已保存 · 点右上角 ✉ 随时再看');
      });
      $('#x-l-preview', m).addEventListener('click', function () {
        $('#x-l-save').click();
        Studio.close();
        Gate.show(null);
      });
      $('#x-l-link', m).addEventListener('click', function () {
        var card = { to: $('#x-l-to').value.trim(), sign: $('#x-l-sign').value.trim(), title: $('#x-l-title').value.trim(), body: $('#x-l-body').value, date: $('#x-l-date').value.trim() };
        var url = location.origin + location.pathname + '#card=' + encodeURIComponent(b64e(JSON.stringify(card)));
        $('#x-l-url').value = url;
        copy(url);
        toast('链接已复制 · 打开就是这封信');
      });
      $('#x-l-png', m).addEventListener('click', function () { exportPNG(); });
      // 材质：三张卡片（全局），下拉框也跟着走
      $$('.x-skin-card', m).forEach(function (b) {
        b.addEventListener('click', function () { applySkin(b.getAttribute('data-skin')); });
      });
      var pStyle = $('#x-p-style', m);
      if (pStyle) pStyle.addEventListener('change', function () { applyPlaqueStyle(pStyle.value, true); });
      // 树牌
      $('#x-p-save', m).addEventListener('click', function () {
        S.plaque.eyebrow = $('#x-p-eyebrow').value.trim();
        S.plaque.en1 = $('#x-p-en1').value.trim();
        S.plaque.en2 = $('#x-p-en2').value.trim();
        S.plaque.cn1 = $('#x-p-cn1').value.trim();
        S.plaque.cn2 = $('#x-p-cn2').value.trim();
        S.plaque.year = $('#x-p-year').value.trim();
        S.plaque.style = $('#x-p-style').value;
        S.plaque.show = $('#x-p-show').value === '1';
        save(); renderPlaque(); toast('树牌已换字');
      });
      // 许愿
      $('#x-w-send', m).addEventListener('click', function () { sendWish(); });
      $('#x-w-clear', m).addEventListener('click', function () {
        S.wishes = []; save(); renderWishes(); toast('愿望记录已清空');
      });
      // 氛围
      $('#x-m-snow', m).addEventListener('input', function () {
        S.mood.snow = +this.value; $('#x-m-snow-o').value = Math.round(S.mood.snow / 100 * 92) + ' 片'; save(); syncHud();
      });
      $('#x-m-warm', m).addEventListener('input', function () {
        S.mood.warm = +this.value; $('#x-m-warm-o').value = this.value + '%'; save(); syncHud();
      });
      $('#x-m-subs', m).addEventListener('change', function () {
        S.mood.subs = this.checked; save();
        S.mood.subs ? Sub.start(200) : Sub.stop();
      });
      $('#x-m-music', m).addEventListener('change', function () {
        this.checked ? Music.start() : Music.stop();
      });
      $('#x-m-sfx', m).addEventListener('change', function () { S.mood.sfx = this.checked; save(); });
      $('#x-m-lyric', m).addEventListener('change', function () {
        S.mood.lyric = this.checked; save();
        if (this.checked) { Lyric.parse(); if (BGM.el && !BGM.el.paused) Lyric.onPlay(); }
        else { Lyric.stop(); }
      });
      $('#x-m-vol', m).addEventListener('input', function () {
        S.mood.volume = +this.value;
        $('#x-m-vol-o').value = this.value + '%';
        save(); Music.applyVolume(); BGM.applyVolume();
      });
      $('#x-m-track', m).addEventListener('change', function () {
        var i = parseInt(this.value, 10);
        if (!isNaN(i) && i >= 0) BGM.select(i);
      });
      $('#x-m-next', m).addEventListener('click', function () {
        BGM.next(1); setTimeout(function () { Studio.syncPlayBtn(); }, 260);
      });
      $('#x-m-prev', m).addEventListener('click', function () {
        BGM.next(-1); setTimeout(function () { Studio.syncPlayBtn(); }, 260);
      });
      $('#x-m-toggle', m).addEventListener('click', function () {
        if (!BGM.has()) { toast('还没有曲子：点下面「添加本机音频」，或往 music 文件夹放几首'); return; }
        if (BGM.el.paused) BGM.play(); else BGM.pause();
        var self = this;
        setTimeout(function () { Studio.syncPlayBtn(); }, 220);
      });
      $('#x-m-subs-next', m).addEventListener('click', function () {
        if (!S.mood.subs) { S.mood.subs = true; save(); $('#x-m-subs', m).checked = true; }
        Sub.jump();
        Studio.syncPlayBtn();
      });
      $('#x-m-audio', m).addEventListener('change', function () {
        BGM.pick(this.files);
        this.value = '';
      });
      $('#x-m-audio-clear', m).addEventListener('click', function () { BGM.clear(); });
      $('#x-m-local-clear', m).addEventListener('click', function () { BGM.clearLocal(); });
      // 歌词
      $('#x-ly-save', m).addEventListener('click', function () {
        Lyric.tapIdx = 0;
        Lyric.setText($('#x-ly-text').value);
        toast('歌词已保存 · 播放时跟着唱');
      });
      $('#x-ly-clear', m).addEventListener('click', function () {
        $('#x-ly-text').value = '';
        Lyric.tapIdx = 0;
        Lyric.clearText();
      });
      $('#x-ly-tap', m).addEventListener('click', function () { tapLyric(); });
      $('#x-ly-file', m).addEventListener('change', function () {
        var f = this.files && this.files[0]; this.value = '';
        if (!f) return;
        var self = this;
        var fr = new FileReader();
        fr.onload = function () {
          var txt = String(fr.result || '');
          $('#x-ly-text').value = txt;
          Lyric.tapIdx = 0;
          Lyric.setText(txt);
          toast('已导入 ' + f.name);
        };
        fr.readAsText(f, 'utf-8');
      });
      $('#x-m-reset', m).addEventListener('click', function () {
        S.mood = clone(DEF.mood); save(); this.syncMood();
        toast('氛围已恢复默认');
      }.bind(this));
      $('#x-m-wipe', m).addEventListener('click', function () {
        try { localStorage.removeItem(KEY); } catch (e) { }
        location.href = location.pathname;
      });
    },
    syncMood: function () {
      var m = this.el; if (!m) return;
      $('#x-m-snow', m).value = S.mood.snow; $('#x-m-snow-o').value = Math.round(S.mood.snow / 100 * 92) + ' 片';
      $('#x-m-warm', m).value = S.mood.warm; $('#x-m-warm-o').value = S.mood.warm + '%';
      $('#x-m-subs', m).checked = !!S.mood.subs;
      $('#x-m-music', m).checked = !!S.mood.music;
      $('#x-m-sfx', m).checked = !!S.mood.sfx;
      $('#x-m-lyric', m).checked = !!S.mood.lyric;
      $('#x-m-vol', m).value = S.mood.volume; $('#x-m-vol-o').value = S.mood.volume + '%';
      BGM.buildList();
      BGM.updateLabel();
    },
    // 曲库按钮的启用状态 + 播放/暂停文案
    syncPlayBtn: function () {
      var m = this.el; if (!m) return;
      var b = $('#x-m-toggle', m); if (!b) return;
      var has = !!(BGM.tracks && BGM.tracks.length);
      var playing = !!(BGM.el && BGM.has() && !BGM.el.paused);
      b.textContent = playing ? '⏸ 暂停' : '▶ 播放';
      b.disabled = !has;
      ['#x-m-prev', '#x-m-next'].forEach(function (s) {
        var el = $(s, m); if (el) el.disabled = !has;
      });
      var sx = $('#x-m-subs-next', m); if (sx) sx.disabled = !S.mood.subs;
    },
    fill: function () {
      var m = this.el; if (!m) return;
      $('#x-l-to', m).value = S.letter.to;
      $('#x-l-sign', m).value = S.letter.sign;
      $('#x-l-title', m).value = S.letter.title;
      $('#x-l-body', m).value = S.letter.body;
      $('#x-l-date', m).value = S.letter.date;
      $('#x-p-eyebrow', m).value = S.plaque.eyebrow;
      $('#x-p-en1', m).value = S.plaque.en1;
      $('#x-p-en2', m).value = S.plaque.en2;
      $('#x-p-cn1', m).value = S.plaque.cn1;
      $('#x-p-cn2', m).value = S.plaque.cn2;
      $('#x-p-year', m).value = S.plaque.year;
      $('#x-p-style', m).value = S.plaque.style;
      $('#x-p-show', m).value = S.plaque.show ? '1' : '0';
      syncSkinUi();
      this.syncMood();
      var tr = BGM.tracks[BGM.idx];
      $('#x-ly-cur', m).textContent = tr ? (tr.name + (tr.kind === 'local' ? '（本机）' : '（music 文件夹）')) : '还没选曲子';
      $('#x-ly-text', m).value = Lyric.text();
      Lyric.tapIdx = 0;
      renderWishes();
    },
    open: function (tab) {
      this.build();
      this.tab = tab || this.tab;
      $$('.x-tabs button', this.el).forEach(function (b) {
        b.setAttribute('aria-selected', b.getAttribute('data-tab') === Studio.tab ? 'true' : 'false');
      });
      $$('.x-pane', this.el).forEach(function (p) {
        p.classList.toggle('on', p.getAttribute('data-pane') === Studio.tab);
      });
      this.fill();
      this.el.classList.add('on');
    },
    close: function () {
      if (this.el) this.el.classList.remove('on');
    }
  };

  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(function () { });
    } else {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) { }
      ta.remove();
    }
  }

  /* ---------------- 许愿 ---------------- */
  function renderWishes() {
    var list = $('#x-w-list'), cnt = $('#x-w-count');
    if (!list) return;
    cnt.textContent = S.wishes.length;
    list.innerHTML = S.wishes.slice(0, 6).map(function (w) {
      var d = new Date(w.d);
      return '<li><span>' + esc(w.t) + '</span><span>' + (d.getMonth() + 1) + '/' + d.getDate() + '</span></li>';
    }).join('') || '<li><span style="color:#8fa596">还没有愿望，写下第一个吧</span><span></span></li>';
  }
  function sendWish() {
    var ta = $('#x-w-text');
    var t = (ta && ta.value || '').trim();
    if (!t) { toast('先写下一个愿望'); return; }
    S.wishes.unshift({ t: t, d: Date.now() });
    S.wishes = S.wishes.slice(0, 30);
    save(); renderWishes();
    if (ta) ta.value = '';
    // 孔明灯：升空 → 顶部停留 → 淡出
    var el = document.createElement('div');
    el.className = 'x-wish-fly';
    el.innerHTML = '<div class="x-lant"><span class="x-lant-glow"></span>' +
      '<span class="x-lant-txt">' + esc(t) + '</span>' +
      '<span class="x-lant-flame"></span></div>';
    document.body.appendChild(el);
    for (var sp = 0; sp < 7; sp++) {
      var sEl = document.createElement('div');
      sEl.className = 'x-wish-spark';
      sEl.style.left = (46 + Math.random() * 8) + '%';
      sEl.style.animationDelay = (0.1 + Math.random() * 1.8).toFixed(2) + 's';
      sEl.style.animationDuration = (7.5 + Math.random() * 3).toFixed(1) + 's';
      document.body.appendChild(sEl);
      (function (node) { setTimeout(function () { node.remove(); }, 12000); })(sEl);
    }
    Studio.close();
    Music.bell(880, 1.2, 0.09);
    setTimeout(function () {
      var r = el.getBoundingClientRect();
      Snow.burst(r.left + r.width / 2, Math.max(r.top, 70), 34, true);
    }, 10200);
    setTimeout(function () { el.remove(); }, 11500);
    setTimeout(function () { toast('愿望已寄往北方的雪夜'); }, 400);
  }

  /* ---------------- 贺卡 PNG 导出 ---------------- */
  function exportPNG() {
    var W = 900, H = 1200;
    var card = {
      to: $('#x-l-to').value.trim() || DEF.letter.to,
      sign: $('#x-l-sign').value.trim() || DEF.letter.sign,
      title: $('#x-l-title').value.trim() || DEF.letter.title,
      body: $('#x-l-body').value || DEF.letter.body,
      date: $('#x-l-date').value.trim() || DEF.letter.date
    };
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var x = c.getContext('2d');
    var bg = x.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#fffdf6'); bg.addColorStop(.45, '#f7efdd'); bg.addColorStop(1, '#eee1c6');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    // 外框
    x.strokeStyle = '#b89355'; x.lineWidth = 2;
    x.strokeRect(38, 38, W - 76, H - 76);
    x.strokeStyle = 'rgba(184,147,85,.45)'; x.lineWidth = 1;
    x.strokeRect(48, 48, W - 96, H - 96);
    // 顶部小字
    x.textAlign = 'center'; x.fillStyle = '#a08961';
    x.font = '600 15px Georgia, serif';
    x.fillText('·  A  L I T T L E  C H R I S T M A S  L E T T E R  ·', W / 2, 118);
    // 标题
    x.fillStyle = '#2b2820';
    x.font = '400 54px "Songti SC","SimSun",Georgia,serif';
    x.fillText(card.title, W / 2, 196);
    x.fillStyle = '#a08961';
    x.font = 'italic 400 16px Georgia, serif';
    x.fillText('M E R R Y   C H R I S T M A S', W / 2, 228);
    // 分隔线
    var lg = x.createLinearGradient(200, 0, 700, 0);
    lg.addColorStop(0, 'rgba(184,147,85,0)'); lg.addColorStop(.5, '#b89355'); lg.addColorStop(1, 'rgba(184,147,85,0)');
    x.fillStyle = lg; x.fillRect(200, 258, 500, 1);
    // 称呼
    x.textAlign = 'left'; x.fillStyle = '#3a3428';
    x.font = '400 27px "Songti SC","SimSun",serif';
    x.fillText(card.to + '：', 96, 330);
    // 正文自动换行
    var body = String(card.body).replace(/\r/g, '');
    var maxW = W - 192, lineH = 47, y = 388;
    x.font = '400 25px "Songti SC","SimSun",serif';
    body.split('\n').forEach(function (para) {
      if (!para.trim()) { y += lineH * 0.7; return; }
      var line = '';
      for (var i = 0; i < para.length; i++) {
        var t = line + para[i];
        if (x.measureText(t).width > maxW && line) {
          x.fillText(line, 96, y); y += lineH; line = para[i];
        } else line = t;
      }
      if (line) { x.fillText(line, 96, y); y += lineH; }
      y += 6;
    });
    // 署名
    x.textAlign = 'right'; x.fillStyle = '#5d5340';
    x.font = '400 24px "Songti SC","SimSun",serif';
    x.fillText(card.sign, W - 96, Math.min(y + 46, H - 210));
    x.fillStyle = '#a08961';
    x.font = '400 15px Georgia, serif';
    x.fillText(card.date, W - 96, Math.min(y + 82, H - 176));
    // 底部小树
    var bx = W / 2, by = H - 118;
    x.save();
    x.strokeStyle = 'rgba(184,147,85,.9)'; x.lineWidth = 1.4;
    var grd = x.createLinearGradient(bx - 60, by - 120, bx + 60, by);
    grd.addColorStop(0, 'rgba(184,147,85,.15)'); grd.addColorStop(1, 'rgba(184,147,85,.75)');
    x.strokeStyle = grd;
    [0, 1, 2].forEach(function (k) {
      var w = 46 - k * 13, top = by - 34 - k * 32, bot = by - k * 30;
      x.beginPath();
      x.moveTo(bx, top); x.lineTo(bx + w, bot); x.lineTo(bx - w, bot); x.closePath(); x.stroke();
    });
    x.beginPath(); x.moveTo(bx, by - 132); x.lineTo(bx + 5, by - 122); x.lineTo(bx, by - 112); x.lineTo(bx - 5, by - 122); x.closePath();
    x.fillStyle = 'rgba(184,147,85,.8)'; x.fill();
    x.restore();
    // 底部水印
    x.textAlign = 'center'; x.fillStyle = '#a08961';
    x.font = '400 13px Georgia, serif';
    x.fillText('MADE OF LIGHT & LITTLE MEMORIES', W / 2, H - 62);

    if (c.toBlob) {
      c.toBlob(function (blob) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = '圣诞夜来信.png';
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        toast('贺卡已保存到下载文件夹');
      }, 'image/png');
    } else {
      var a2 = document.createElement('a');
      a2.href = c.toDataURL('image/png');
      a2.download = '圣诞夜来信.png';
      a2.click();
    }
  }

  /* ---------------- 点击迸发星尘 ---------------- */
  function bindBurst() {
    document.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      var t = e.target;
      if (t && t.closest && t.closest('button,a,input,select,textarea,label,dialog,header,footer,.control-panel,.shape-dock,.intro,.x-gate,.x-modal,#x-plaque,#x-toast,.x-wish-fly')) return;
      Snow.burst(e.clientX, e.clientY, 14, false);
      Music.bell(1250 + Math.random() * 500, 0.5, 0.05);
    }, { passive: true });
  }

  /* ---------------- 键盘 ---------------- */
  function bindKeys() {
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if ($('#x-studio') && $('#x-studio').classList.contains('on')) { Studio.close(); return; }
      if (Gate.el) { Gate.close(); }
    });
  }

  /* ---------------- 顶部时间条 / 圣诞倒计时 ---------------- */
  function buildClock() {
    if ($('#x-clock')) return;
    var WD = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    var MO = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
    var el = document.createElement('div');
    el.id = 'x-clock';
    document.body.appendChild(el);
    function tick() {
      var d = new Date();
      var hh = ('0' + d.getHours()).slice(-2), mm = ('0' + d.getMinutes()).slice(-2);
      var today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      var xmas = new Date(d.getFullYear(), 11, 25);
      if (xmas < today) xmas = new Date(d.getFullYear() + 1, 11, 25);
      var days = Math.round((xmas - today) / 86400000);
      var tail = days > 0 ? ('距圣诞 ' + days + ' 天') : (days === 0 ? 'MERRY CHRISTMAS' : '圣诞已过 · 雪还在下');
      el.textContent = WD[d.getDay()] + ', ' + MO[d.getMonth()] + ' ' + d.getDate() + ' · ' + hh + ':' + mm + ' · ' + tail;
    }
    tick();
    setInterval(tick, 20000);
  }

  /* ---------------- 右上「设置」展开时，让树牌让位 ---------------- */
  function watchPanel() {
    var panel = document.querySelector('.control-panel');
    if (!panel) return;
    var last = null;
    function check() {
      var open = false;
      if (!document.body.classList.contains('x-panelfold')) {
        var kids = panel.querySelectorAll('div,section,form');
        for (var i = 0; i < kids.length; i++) {
          var r = kids[i].getBoundingClientRect();
          if (r.height > 180 && r.width > 140) { open = true; break; }
        }
      }
      if (open !== last) {
        last = open;
        document.body.classList.toggle('x-setopen', open);
      }
    }
    check();
    setInterval(check, 350);
  }

  /* ---------------- 左上角那颗星：包一层好让它自己翻转 ---------------- */
  function wrapBrandStar() {
    var brand = document.querySelector('.brand');
    if (!brand || brand.querySelector('.x-brand-star')) return;
    var walker = document.createTreeWalker(brand, NodeFilter.SHOW_TEXT, null, false);
    var node = walker.nextNode();
    while (node && !/✦/.test(node.nodeValue)) node = walker.nextNode();
    if (!node) return;
    var val = node.nodeValue, at = val.indexOf('✦');
    var frag = document.createDocumentFragment();
    if (at > 0) frag.appendChild(document.createTextNode(val.slice(0, at)));
    var star = document.createElement('i');
    star.className = 'x-brand-star';
    star.setAttribute('aria-hidden', 'true');
    star.textContent = '✦';
    frag.appendChild(star);
    if (at + 1 < val.length) frag.appendChild(document.createTextNode(val.slice(at + 1)));
    node.parentNode.replaceChild(frag, node);
  }

  /* ---------------- 树的调色层（暖光 / 暗角 / 微尘） ---------------- */
  function buildTint() {
    if ($('.x-vig')) return;
    var wrap = document.createElement('div');
    wrap.className = 'x-dust';
    var dots = '';
    for (var i = 0; i < 7; i++) {
      var left = (6 + Math.random() * 88).toFixed(2);
      var bottom = (Math.random() * 32).toFixed(2);
      var dur = (16 + Math.random() * 14).toFixed(1);
      var delay = (Math.random() * 14).toFixed(1);
      dots += '<i style="left:' + left + '%;bottom:' + bottom + '%;animation-duration:' + dur +
        's;animation-delay:-' + delay + 's"></i>';
    }
    wrap.innerHTML = dots;
    var bloom = document.createElement('div'); bloom.className = 'x-bloom';
    var vig = document.createElement('div'); vig.className = 'x-vig';
    document.body.appendChild(bloom);
    document.body.appendChild(vig);
    document.body.appendChild(wrap);

    /* 漂浮光斑：整棵树像浸在一层光雾里 */
    var bk = document.createElement('div');
    bk.className = 'x-bokeh';
    var bkHtml = '';
    for (var b = 0; b < 8; b++) {
      var bl = (4 + Math.random() * 88).toFixed(1);
      var bt = (16 + Math.random() * 68).toFixed(1);
      var bs = Math.round(20 + Math.random() * 56);
      var rgb = b % 3 === 0 ? '255,214,150' : (b % 3 === 1 ? '255,240,214' : '204,186,255');
      bkHtml += '<i style="left:' + bl + '%;top:' + bt + '%;width:' + bs + 'px;height:' + bs +
        'px;--bk:' + rgb + ';animation-duration:' + (15 + Math.random() * 13).toFixed(1) +
        's;animation-delay:-' + (Math.random() * 20).toFixed(1) + 's"></i>';
    }
    bk.innerHTML = bkHtml;
    document.body.appendChild(bk);
  }

  /* ---------------- 真实感调色：红绿更有光泽（精细画质下开启） ---------------- */
  function buildGrade() {
    if (document.querySelector('.x-grade')) return;
    var g = document.createElement('div');
    g.className = 'x-grade';
    document.body.appendChild(g);

    var mainCv = document.querySelector('body > div > canvas');
    if (mainCv) mainCv.classList.add('xg-main');

    var sel = document.querySelector('#quality');
    function grade() {
      var low = !!(sel && sel.value === 'low');
      document.body.classList.toggle('x-crisp', !low);
    }
    grade();
    if (sel) sel.addEventListener('change', grade);
  }

  /* ---------------- 圣诞树身上的粒子：星尘绕着锥面打转、往上飘 ---------------- */
  var PTree = (function () {
    var cv, ctx, raf = 0, running = false, W = 0, H = 0, DPR = 1;
    var cx = 0, baseY = 0, treeH = 0, maxR = 0;
    var ps = [], core = [], sparks = [], sprites = null, last = 0, lowQ = false, treeShape = true, poll = 0;

    function mkSprite(rgb) {
      var s = 48, c = document.createElement('canvas');
      c.width = c.height = s;
      var g = c.getContext('2d');
      var gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.20, 'rgba(' + rgb + ',0.88)');
      gr.addColorStop(0.55, 'rgba(' + rgb + ',0.22)');
      gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr; g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, 6.284); g.fill();
      return c;
    }

    function quality() {
      var sel = document.querySelector('footer select, select');
      return !!(sel && 'low' === String(sel.value).toLowerCase());
    }

    function shapeIsTree() {
      var nav = document.querySelector('nav');
      var sel = nav && nav.querySelector('button.selected');
      if (!sel) return true;
      return /圣诞树/.test(sel.textContent || '');
    }

    function layout() {
      if (!cv) return;
      DPR = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth || document.documentElement.clientWidth;
      H = window.innerHeight || document.documentElement.clientHeight;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      cx = W * 0.5;
      treeH = Math.min(H * 0.60, W * 0.92);
      baseY = H * 0.72;
      maxR = Math.min(W * 0.195, treeH * 0.30);
      seed();
    }

    function seed() {
      lowQ = quality();
      /* 静止的锥面星尘：树的"粒子骨架"，一直在闪 */
      var cn = lowQ ? 300 : (W < 760 ? 400 : 640);
      core = [];
      for (var c = 0; c < cn; c++) {
        var ct = Math.pow(Math.random(), 0.72);
        var cp = Math.random();
        core.push({
          t: ct,
          a: Math.random() * 6.284 + ct * 5.2,
          R: maxR * Math.pow(1 - ct, 0.95) * (0.80 + Math.random() * 0.26),
          sz: 0.6 + Math.random() * 1.35 + (1 - ct) * 0.5,
          tw: 0.6 + Math.random() * 1.9,
          ph: Math.random() * 6.284,
          col: cp < 0.56 ? '255,246,214' : (cp < 0.82 ? '196,214,255' : '255,206,150')
        });
      }
      /* 绕着锥面打转、往上飘的浮尘 */
      var n = lowQ ? 70 : (W < 760 ? 100 : 180);
      ps = [];
      for (var i = 0; i < n; i++) {
        var t = Math.pow(Math.random(), 0.8);
        var pick = Math.random();
        ps.push({
          t: t,
          a: Math.random() * Math.PI * 2,
          k: 0.72 + Math.random() * 0.46,
          sp: (0.10 + Math.random() * 0.30) * (Math.random() < 0.5 ? -1 : 1),
          rise: 0.012 + Math.random() * 0.030,
          sz: 0.7 + Math.random() * 1.5,
          ph: Math.random() * 6.284,
          tw: 0.7 + Math.random() * 1.7,
          col: pick < 0.52 ? '255,246,214' : (pick < 0.78 ? '196,214,255' : '255,206,150')
        });
      }
      sparks = [];
      for (var s = 0; s < 6; s++) {
        sparks.push({ t: Math.random(), a: Math.random() * 6.284, life: Math.random(), sp: 0.06 + Math.random() * 0.1 });
      }
    }

    function frame(ts) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (!last) last = ts;
      var dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      if (document.hidden || document.body.classList.contains('x-building')) return;

      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';

      var i, q, R, x, y, a, d;

      /* ① 三条螺旋光带，绕着树往上缠 */
      ctx.lineCap = 'round';
      for (var st = 0; st < 3; st++) {
        ctx.beginPath();
        for (var f = 0; f <= 1.0001; f += 0.02) {
          var rr = maxR * Math.pow(1 - f, 0.95);
          var aa = f * 9.4 + st * 2.094 + ts * 0.00035;
          var px2 = cx + Math.cos(aa) * rr, py2 = baseY - f * treeH;
          if (f === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
        }
        ctx.globalAlpha = 0.14;
        ctx.strokeStyle = 'rgba(255,244,214,1)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.globalAlpha = 0.07;
        ctx.strokeStyle = 'rgba(210,196,255,1)';
        ctx.lineWidth = 3.6;
        ctx.stroke();
      }

      /* ② 锥面星尘骨架：一直在轻轻闪 */
      for (i = 0; i < core.length; i++) {
        q = core[i];
        var ang = q.a + Math.sin(ts / 3200 + q.ph) * 0.06;
        x = cx + Math.cos(ang) * q.R;
        y = baseY - q.t * treeH;
        a = 0.26 + 0.52 * (0.5 + 0.5 * Math.sin(ts / 620 * q.tw + q.ph));
        d = q.sz * 2.15;
        ctx.globalAlpha = a;
        ctx.drawImage(sprites[q.col], x - d, y - d, d * 2, d * 2);
      }

      /* ③ 往上飘的浮尘 */
      for (i = 0; i < ps.length; i++) {
        q = ps[i];
        q.t += q.rise * dt;
        q.a += q.sp * dt;
        if (q.t > 1) { q.t = 0.015; q.a = Math.random() * 6.284; q.k = 0.72 + Math.random() * 0.46; }
        R = maxR * Math.pow(1 - q.t, 0.95) * q.k;
        x = cx + Math.cos(q.a) * R;
        y = baseY - q.t * treeH;
        a = (0.20 + 0.40 * (0.5 + 0.5 * Math.sin(ts / 900 * q.tw + q.ph))) * (q.t > 0.9 ? (1 - q.t) * 10 : 1);
        if (a <= 0.01) continue;
        d = q.sz * 2.6;
        ctx.globalAlpha = Math.min(0.75, a);
        ctx.drawImage(sprites[q.col], x - d, y - d, d * 2, d * 2);
      }

      /* ④ 树顶那颗会呼吸的星 */
      var ty = baseY - treeH;
      var ta = 0.55 + 0.35 * (0.5 + 0.5 * Math.sin(ts / 1100));
      var tL = Math.min(W, H) * 0.055 * (0.8 + 0.3 * ta);
      ctx.globalAlpha = ta * 0.55;
      ctx.strokeStyle = 'rgba(255,250,232,1)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - tL, ty); ctx.lineTo(cx + tL, ty);
      ctx.moveTo(cx, ty - tL * 0.95); ctx.lineTo(cx, ty + tL * 0.95);
      ctx.stroke();
      ctx.globalAlpha = ta;
      d = Math.min(W, H) * 0.020;
      ctx.drawImage(sprites['255,246,214'], cx - d, ty - d, d * 2, d * 2);

      /* 偶尔冒出的四芒亮星 */
      for (i = 0; i < sparks.length; i++) {
        var s = sparks[i];
        s.life += dt * 0.42;
        if (s.life > 1) { s.life = 0; s.t = Math.random(); s.a = Math.random() * 6.284; }
        var sr = maxR * Math.pow(1 - s.t, 0.95) * 0.95;
        var sx = cx + Math.cos(s.a) * sr, sy = baseY - s.t * treeH;
        var la = Math.sin(s.life * Math.PI) * 0.9;
        if (la <= 0.02) continue;
        var L = 7 + 9 * la;
        ctx.globalAlpha = la;
        ctx.strokeStyle = 'rgba(255,250,230,0.95)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sx - L, sy); ctx.lineTo(sx + L, sy);
        ctx.moveTo(sx, sy - L * 0.8); ctx.lineTo(sx, sy + L * 0.8);
        ctx.stroke();
        ctx.globalAlpha = la * 0.9;
        ctx.drawImage(sprites['255,246,214'], sx - 3.4, sy - 3.4, 6.8, 6.8);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    function sync() {
      treeShape = shapeIsTree();
      var show = treeShape && !document.hidden && !document.body.classList.contains('x-building');
      cv.classList.toggle('on', !!show);
      if (show && !running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
      else if (!show && running) { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
      if (show && quality() !== lowQ) seed();
    }

    function start() {
      if (cv || !document.body || window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      cv = document.createElement('canvas');
      cv.id = 'x-ptree';
      document.body.appendChild(cv);
      ctx = cv.getContext('2d');
      if (!ctx) { cv.parentNode.removeChild(cv); cv = null; return; }
      sprites = {
        '255,246,214': mkSprite('255,246,214'),
        '196,214,255': mkSprite('196,214,255'),
        '255,206,150': mkSprite('255,206,150')
      };
      layout();
      window.addEventListener('resize', layout);
      document.addEventListener('visibilitychange', sync);
      sync();
      poll = setInterval(sync, 700);
    }

    return { start: start, sync: sync };
  })();

  /* ---------------- 星河粒子模式（新创独立图层，默认开启；可一键切回原 3D 树） ---------------- */
  var Galaxy = (function () {
    var cv = null, T = null, renderer = null, scene = null, camera = null, sky = null;
    var tree = null, composer = null, bloom = null, clock = null;
    var raf = 0, running = false, startedAt = 0, loading = false, ready = false;
    var yaw = -2.70, pitch = 0.12, dist = 24.5, targetY = 5.15;
    var drag = false, lx = 0, ly = 0, bound = false;
    var FOV = 47;

    var THEME = {
      palette: [
        [2.75, 1.95, 0.72],   // 暖金流光
        [0.62, 2.35, 1.05],   // 松针绿
        [2.30, 1.95, 1.22],   // 暖白丝带
        [0.30, 1.45, 0.62],   // 深邃松绿
        [3.30, 1.55, 0.95]    // 节日金红点缀
      ],
      starBody: [3.55, 2.30, 0.76],
      starCore: [8.6, 8.0, 6.2],
      skyGlow: [0.007, 0.015, 0.008]
    };

    /* 首页仍是原来的 3D 圣诞树；粒子模式作为沉浸模式手动进入 */
    function pref() { return 'tree'; }
    function save(v) {}

    function qualityScale() {
      var sel = document.querySelector('#quality');
      var low = !!(sel && sel.value === 'low');
      var mob = window.matchMedia && window.matchMedia('(pointer:coarse)').matches;
      if (low) return mob ? 0.11 : 0.15;
      return mob ? 0.16 : 0.28;
    }

    function applyCamera() {
      var cp = Math.cos(pitch), sp = Math.sin(pitch);
      camera.position.set(dist * cp * Math.cos(yaw), targetY + dist * sp, dist * cp * Math.sin(yaw));
      camera.lookAt(0, targetY, 0);
    }

    function nebulaTexture() {
      var s = 1024;
      var c = document.createElement('canvas');
      c.width = c.height = s;
      var g = c.getContext('2d');
      g.fillStyle = '#040e0a'; g.fillRect(0, 0, s, s);
      function blob(x, y, r, rgb, a) {
        var gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
        gr.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.284); g.fill();
      }
      blob(s * 0.5, s * 0.46, s * 0.46, '38,96,64', 0.62);
      blob(s * 0.66, s * 0.3, s * 0.3, '96,120,64', 0.28);
      blob(s * 0.7, s * 0.32, s * 0.3, '40,86,96', 0.3);
      var gr = g.createRadialGradient(s * 0.5, s * 0.62, s * 0.05, s * 0.5, s * 0.55, s * 0.55);
      gr.addColorStop(0, 'rgba(255,226,170,.16)');
      gr.addColorStop(1, 'rgba(255,226,170,0)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      for (var i = 0; i < 520; i++) {
        var x = Math.random() * s, y = Math.random() * s, r = Math.random() * 1.3 + 0.3;
        g.fillStyle = 'rgba(255,248,226,' + (0.15 + Math.random() * 0.5).toFixed(3) + ')';
        g.beginPath(); g.arc(x, y, r, 0, 6.284); g.fill();
      }
      var t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      return t;
    }

    function layout() {
      if (!cv || !renderer) return;
      var W = window.innerWidth, H = window.innerHeight;
      renderer.setSize(W, H, false);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      if (composer) composer.setSize(W, H);
    }

    function frame() {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, clock.getDelta());
      var now = performance.now();
      if (!startedAt) startedAt = now;
      var ip = Math.min(1, (now - startedAt) / 4300);
      var ease = 1 - Math.pow(1 - ip, 3);
      var px = (cv.height * 0.5) / Math.tan((FOV * Math.PI) / 360);
      if (tree) tree.update(dt, clock.elapsedTime, px, 0, ease);
      if (composer) composer.render(); else renderer.render(scene, camera);
    }

    function ensure() {
      if (ready || loading) return Promise.resolve(ready);
      loading = true;
      return Promise.all([import('three'), import('./galaxy-tree/TreeParticles.js')]).then(function (mods) {
        T = mods[0];
        var TreeParticles = mods[1].TreeParticles;

        cv = document.createElement('canvas');
        cv.id = 'x-galaxy';
        document.body.appendChild(cv);
        var W = window.innerWidth, H = window.innerHeight;

        renderer = new T.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
        renderer.setSize(W, H, false);
        cv.style.width = W + 'px'; cv.style.height = H + 'px';
        renderer.setClearColor(0x040b08, 1);
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.47;
        renderer.outputColorSpace = T.SRGBColorSpace;

        scene = new T.Scene();
        camera = new T.PerspectiveCamera(FOV, W / H, 0.1, 200);
        applyCamera();

        sky = new T.Mesh(new T.SphereGeometry(72, 32, 24),
          new T.MeshBasicMaterial({ map: nebulaTexture(), side: T.BackSide, depthWrite: false }));
        sky.rotation.y = 0.6;
        scene.add(sky);

        tree = new TreeParticles(THEME);
        tree.rebuild(qualityScale(), window.matchMedia && window.matchMedia('(pointer:coarse)').matches ? 1.24 : 1.14);
        tree.group.traverse(function (o) { o.renderOrder = -1; });
        scene.add(tree.group);

        clock = new T.Clock();
        ready = true;
        loading = false;

        import('three/addons/postprocessing/EffectComposer.js').then(function (m1) {
          return Promise.all([
            m1.EffectComposer,
            import('three/addons/postprocessing/RenderPass.js'),
            import('three/addons/postprocessing/UnrealBloomPass.js'),
            import('three/addons/postprocessing/OutputPass.js')
          ]);
        }).then(function (r) {
          var E = r[0], RP = r[1].RenderPass, UB = r[2].UnrealBloomPass, OP = r[3].OutputPass;
          composer = new E(renderer);
          composer.addPass(new RP(scene, camera));
          bloom = new UB(new T.Vector2(window.innerWidth, window.innerHeight), 0.48, 0.62, 0.9);
          composer.addPass(bloom);
          composer.addPass(new OP());
          composer.setSize(window.innerWidth, window.innerHeight);
        }).catch(function () { composer = null; });

        bindGesture();
        return true;
      }).catch(function (e) {
        loading = false;
        toast('粒子模式加载失败，已切回 3D 圣诞树');
        setMode('tree', true);
        return false;
      });
    }

    function bindGesture() {
      if (bound) return;
      bound = true;
      function down(e) {
        if (!running) return;
        drag = true; lx = e.clientX; ly = e.clientY;
      }
      function move(e) {
        if (!drag || !running) return;
        yaw -= (e.clientX - lx) * 0.0055;
        pitch = Math.max(-0.16, Math.min(0.62, pitch + (e.clientY - ly) * 0.0032));
        lx = e.clientX; ly = e.clientY;
        if (camera) applyCamera();
      }
      function up() { drag = false; }
      window.addEventListener('pointerdown', down, { passive: true });
      window.addEventListener('pointermove', move, { passive: true });
      window.addEventListener('pointerup', up, { passive: true });
      window.addEventListener('wheel', function (e) {
        if (!running) return;
        dist = Math.max(14, Math.min(40, dist + e.deltaY * 0.016));
        if (camera) applyCamera();
      }, { passive: true });
      window.addEventListener('resize', layout);
      var qs = document.querySelector('#quality');
      if (qs) qs.addEventListener('change', function () {
        if (tree) tree.rebuild(qualityScale(), window.matchMedia && window.matchMedia('(pointer:coarse)').matches ? 1.24 : 1.14);
      });
    }

    function start() {
      ensure().then(function (ok) {
        if (!ok || !ready) return;
        if (running) return;
        running = true;
        startedAt = 0;
        layout();
        if (clock) clock.getDelta();
        raf = requestAnimationFrame(frame);
      });
    }

    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    function setMode(v, silent) {
      var gal = v !== 'tree';
      document.body.classList.toggle('x-galaxy', gal);
      save(gal ? 'galaxy' : 'tree');
      var wrap = document.getElementById('x-mode');
      if (wrap) {
        Array.prototype.forEach.call(wrap.querySelectorAll('button'), function (b) {
          b.classList.toggle('on', (b.getAttribute('data-mode') === 'galaxy') === gal);
        });
      }
      /* 树下那两行文字跟着模式换，跟整体版式对齐 */
      var lb = document.querySelector('#shape-label');
      var ds = document.querySelector('#shape-description');
      if (lb && ds) {
        if (gal) {
          if (!lb.getAttribute('data-prev')) {
            lb.setAttribute('data-prev', lb.textContent || '');
            ds.setAttribute('data-prev', ds.textContent || '');
          }
          lb.textContent = 'THE GALAXY TREE';
          ds.textContent = '让星光，慢慢长成一棵树';
        } else if (lb.getAttribute('data-prev') !== null) {
          lb.textContent = lb.getAttribute('data-prev');
          ds.textContent = ds.getAttribute('data-prev') || ds.textContent;
          lb.removeAttribute('data-prev');
          ds.removeAttribute('data-prev');
        }
      }
      if (gal) start(); else stop();
      /* 切模式时音乐不能断：切之前在放就接着放，被浏览器打断也补一次 */
      var au = document.querySelector('audio');
      var keepMusic = !!((au && !au.paused && au.currentTime > 0) || (S && S.mood && S.mood.music));
      if (keepMusic) {
        [260, 900, 2000].forEach(function (ms) {
          setTimeout(function () {
            try {
              if (au.paused) { au.play().catch(function () { }); }
              if (BGM && BGM.el && BGM.el.paused && S.mood.music) { BGM.play(); }
            } catch (e) { }
          }, ms);
        });
      }
      if (!silent) toast(gal ? '沉浸模式 · 右下角可切回 3D 圣诞树' : '已切回 3D 圣诞树');
    }

    function buildSwitch() {
      if (document.getElementById('x-mode')) return;
      var foot = document.querySelector('footer');
      if (!foot) return;
      var wrap = document.createElement('div');
      wrap.id = 'x-mode';
      wrap.className = 'x-mode-switch';
      wrap.innerHTML = '<button type="button" data-mode="galaxy">星河粒子</button>' +
        '<button type="button" data-mode="tree">3D 原树</button>';
      wrap.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        e.preventDefault();
        setMode(b.getAttribute('data-mode'));
      });
      var anchor = foot.querySelector('#quality');
      if (anchor && anchor.parentNode === foot) foot.insertBefore(wrap, anchor);
      else foot.appendChild(wrap);
    }

    function init() {
      buildSwitch();
      setMode(pref(), true);
    }

    return { init: init, setMode: setMode, isOn: function () { return document.body.classList.contains('x-galaxy'); } };
  })();
  window.__xGalaxy = Galaxy;

  /* ---------------- 开场：星河聚成圣诞树（画廊级粒子动画） ---------------- */
  var Build = (function () {
    function mkSprite(rgb) {
      var s = 64, c = document.createElement('canvas');
      c.width = c.height = s;
      var g = c.getContext('2d');
      var gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.22, 'rgba(' + rgb + ',0.92)');
      gr.addColorStop(0.52, 'rgba(' + rgb + ',0.28)');
      gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr; g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, 6.284); g.fill();
      return c;
    }

    function mkNebula() {
      var s = 720, c = document.createElement('canvas');
      c.width = c.height = s;
      var g = c.getContext('2d');
      g.fillStyle = '#03040a'; g.fillRect(0, 0, s, s);
      var blobs = [
        [0.50, 0.44, 0.56, '122,79,176'],
        [0.28, 0.62, 0.44, '74,63,154'],
        [0.74, 0.30, 0.42, '181,99,155'],
        [0.62, 0.68, 0.50, '143,79,156'],
        [0.40, 0.22, 0.32, '61,91,168'],
        [0.84, 0.56, 0.30, '194,129,180']
      ];
      g.globalCompositeOperation = 'lighter';
      for (var i = 0; i < blobs.length; i++) {
        var b = blobs[i], r = b[2] * s;
        var gr = g.createRadialGradient(b[0] * s, b[1] * s, 0, b[0] * s, b[1] * s, r);
        gr.addColorStop(0, 'rgba(' + b[3] + ',0.44)');
        gr.addColorStop(0.45, 'rgba(' + b[3] + ',0.17)');
        gr.addColorStop(1, 'rgba(' + b[3] + ',0)');
        g.fillStyle = gr; g.beginPath(); g.arc(b[0] * s, b[1] * s, r, 0, 6.284); g.fill();
      }
      for (var k = 0; k < 620; k++) {
        var x = Math.random() * s, y = Math.random() * s, rr = Math.random() * 1.15 + 0.2;
        g.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.5 + 0.16).toFixed(2) + ')';
        g.beginPath(); g.arc(x, y, rr, 0, 6.284); g.fill();
      }
      var vg = g.createRadialGradient(s / 2, s / 2, s * 0.22, s / 2, s / 2, s * 0.74);
      g.globalCompositeOperation = 'source-over';
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.74)');
      g.fillStyle = vg; g.fillRect(0, 0, s, s);
      return c;
    }

    var SP = null;

    function play(fast, done) {
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var total = fast ? 3400 : 6800;
      var host = document.createElement('div');
      host.id = 'x-build';
      host.className = 'x-build' + (fast ? ' fast' : '');
      document.body.classList.add('x-building');
      host.innerHTML =
        '<canvas class="xb-cv"></canvas>' +
        '<div class="xb-word"><b>Merry Christmas</b><span>' +
        (fast ? '正在点亮你的圣诞树' : '正在为你把这棵树，一点一点点亮') + '</span></div>' +
        '<button class="xb-skip" type="button">跳过 ›</button>';
      document.body.appendChild(host);

      var over = false, raf = 0, W = 0, H = 0, DPR = 1, FAST = !!fast;
      var cv = $('.xb-cv', host), ctx = cv && cv.getContext ? cv.getContext('2d') : null;
      var word = $('.xb-word', host);
      var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
      var cx = 0, baseY = 0, topY = 0, treeH = 0, maxR = 0;
      var parts = [], orbs = [], warps = [], neb = null;

      function now() { return ((window.performance && performance.now) ? performance.now() : Date.now()) - t0; }
      function c01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
      function eo(x) { return 1 - Math.pow(1 - x, 3); }

      function finish() {
        if (over) return;
        over = true;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        window.removeEventListener('resize', layout);
        host.classList.add('out');
        document.body.classList.remove('x-building');
        document.body.classList.add('x-built');
        setTimeout(function () { if (host.parentNode) host.parentNode.removeChild(host); }, 950);
        if (done) done();
      }

      function buildParts() {
        parts = []; orbs = []; warps = [];
        var n = fast ? 620 : 1080, i;
        for (i = 0; i < n; i++) {
          var t = Math.pow(Math.random(), 0.72);              // 底部更密，像真树
          var R = maxR * Math.pow(1 - t, 0.95);
          var a = Math.random() * Math.PI * 2 + t * 5.4;      // 螺旋缠绕
          var rr = R * (0.80 + Math.random() * 0.28);
          var pick = Math.random();
          var col = pick < 0.60 ? '255,255,255'
            : pick < 0.80 ? '236,196,255'
              : pick < 0.92 ? '255,214,170' : '176,204,255';
          var sa = Math.random() * Math.PI * 2;
          var sr = (0.16 + Math.random() * 0.92) * Math.min(W, H) * 0.58;
          parts.push({
            sx: cx + Math.cos(sa) * sr,
            sy: H * 0.45 + Math.sin(sa) * sr * 0.66,
            tx: cx + Math.cos(a) * rr,
            ty: baseY - t * treeH + (Math.random() - 0.5) * 5,
            t: t,
            sz: 0.75 + Math.random() * 1.55 + (1 - t) * 0.75,
            col: col,
            delay: t * 0.20 + Math.random() * 0.11,
            dur: 0.28 + Math.random() * 0.13,
            ph: Math.random() * 6.284
          });
        }
        for (i = 0; i < (fast ? 16 : 30); i++) {
          var ot = Math.random();
          var oR = maxR * Math.pow(1 - ot, 0.9) * 0.94;
          var oa = Math.random() * Math.PI * 2 + ot * 5.4;
          orbs.push({
            x: cx + Math.cos(oa) * oR,
            y: baseY - ot * treeH,
            r: 4 + Math.random() * 15,
            vy: -(3 + Math.random() * 9),
            vx: (Math.random() - 0.5) * 5,
            ph: Math.random() * 6.284,
            hue: Math.random() < 0.45 ? '255,232,246' : (Math.random() < 0.5 ? '224,176,255' : '255,206,232')
          });
        }
        for (i = 0; i < 120; i++) {
          warps.push({
            a: Math.random() * Math.PI * 2,
            r0: Math.random(),
            sp: 0.45 + Math.random() * 1.15,
            sz: 0.6 + Math.random() * 1.3
          });
        }
      }

      function layout() {
        DPR = Math.min(2, window.devicePixelRatio || 1);
        W = window.innerWidth || document.documentElement.clientWidth;
        H = window.innerHeight || document.documentElement.clientHeight;
        cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
        cv.style.width = W + 'px'; cv.style.height = H + 'px';
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        cx = W * 0.5;
        treeH = Math.min(H * 0.70, W * 1.02);
        baseY = H * 0.845;
        topY = baseY - treeH;
        maxR = Math.min(W * 0.235, treeH * 0.315);
        buildParts();
      }

      /* 十字星芒（开场那颗、树顶那颗都用它） */
      function flare(x, y, size, alpha, rot) {
        if (alpha <= 0.004) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.translate(x, y); ctx.rotate(rot || 0);
        var g1 = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.15);
        g1.addColorStop(0, 'rgba(255,255,255,1)');
        g1.addColorStop(0.16, 'rgba(255,246,255,0.86)');
        g1.addColorStop(0.40, 'rgba(226,178,255,0.34)');
        g1.addColorStop(1, 'rgba(168,110,240,0)');
        ctx.fillStyle = g1; ctx.beginPath(); ctx.arc(0, 0, size * 1.15, 0, 6.284); ctx.fill();
        var i, lg;
        for (i = 0; i < 4; i++) {
          ctx.save(); ctx.rotate(i * Math.PI / 2);
          lg = ctx.createLinearGradient(0, 0, size * 3.1, 0);
          lg.addColorStop(0, 'rgba(255,255,255,0.9)');
          lg.addColorStop(0.3, 'rgba(255,236,255,0.30)');
          lg.addColorStop(1, 'rgba(214,170,255,0)');
          ctx.fillStyle = lg;
          ctx.beginPath(); ctx.moveTo(0, -size * 0.11); ctx.lineTo(size * 3.1, 0);
          ctx.lineTo(0, size * 0.11); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        for (i = 0; i < 4; i++) {
          ctx.save(); ctx.rotate(Math.PI / 4 + i * Math.PI / 2);
          lg = ctx.createLinearGradient(0, 0, size * 1.45, 0);
          lg.addColorStop(0, 'rgba(255,255,255,0.6)');
          lg.addColorStop(1, 'rgba(226,186,255,0)');
          ctx.fillStyle = lg;
          ctx.beginPath(); ctx.moveTo(0, -size * 0.05); ctx.lineTo(size * 1.45, 0);
          ctx.lineTo(0, size * 0.05); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      function drawNebula(p) {
        var sc = 1.04 + 0.24 * c01(p / 0.46);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.74 * c01(p / 0.15) * (1 - c01((p - 0.62) / 0.12) * 0.5);
        var w = Math.max(W, H) * 1.28 * sc;
        ctx.translate(cx, H * 0.45);
        ctx.rotate(0.05 * p);
        if (neb) ctx.drawImage(neb, -w / 2, -w / 2, w, w);
        ctx.restore();
      }

      function drawWarp(p) {
        var a = c01((p - 0.14) / 0.10) * (1 - c01((p - 0.40) / 0.15)) * (FAST ? 0.55 : 1);
        if (a <= 0.004) return;
        var prog = c01((p - 0.14) / 0.28);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a;
        for (var i = 0; i < warps.length; i++) {
          var s = warps[i];
          var r1 = Math.pow(s.r0, 1.55) * (0.12 + prog * 1.3) * Math.max(W, H) * 0.44 * s.sp;
          var r2 = r1 * (0.84 - 0.12 * prog);
          ctx.strokeStyle = 'rgba(228,232,255,' + (0.04 + 0.11 * s.sz).toFixed(3) + ')';
          ctx.lineWidth = s.sz * 0.9;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(s.a) * r2, H * 0.45 + Math.sin(s.a) * r2 * 0.8);
          ctx.lineTo(cx + Math.cos(s.a) * r1, H * 0.45 + Math.sin(s.a) * r1 * 0.8);
          ctx.stroke();
        }
        ctx.restore();
      }

      function drawBody(p) {
        var a = c01((p - 0.30) / 0.34);
        if (a <= 0.004) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.34;
        var gy = baseY - treeH * 0.38;
        var gr = ctx.createRadialGradient(cx, gy, 4, cx, gy, maxR * 2.3);
        gr.addColorStop(0, 'rgba(214,178,255,0.40)');
        gr.addColorStop(0.42, 'rgba(146,106,220,0.16)');
        gr.addColorStop(1, 'rgba(60,30,120,0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.ellipse(cx, gy, maxR * 2.0, treeH * 0.62, 0, 0, 6.284);
        ctx.fill();
        /* 底部一圈地平线光，像银河在树下 */
        var gb = ctx.createRadialGradient(cx, baseY, 2, cx, baseY, maxR * 2.6);
        gb.addColorStop(0, 'rgba(255,244,255,0.42)');
        gb.addColorStop(0.30, 'rgba(206,166,255,0.18)');
        gb.addColorStop(1, 'rgba(120,80,200,0)');
        ctx.globalAlpha = a * 0.34;
        ctx.fillStyle = gb;
        ctx.beginPath();
        ctx.ellipse(cx, baseY, maxR * 2.0, Math.max(30, treeH * 0.13), 0, 0, 6.284);
        ctx.fill();
        ctx.restore();
      }

      function drawTree(p) {
        var sp = SP;
        if (!sp) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var i = 0; i < parts.length; i++) {
          var q = parts[i];
          var k = c01((p - 0.30 - q.delay) / q.dur);
          var x, y, al, sc;
          if (k <= 0) {
            var ph = q.ph + p * 3.2;
            x = q.sx + Math.cos(ph) * 9;
            y = q.sy + Math.sin(ph * 0.8) * 7;
            al = 0.08 * c01((p - 0.17) / 0.13);
            sc = 0.55;
          } else {
            var e = eo(k);
            x = q.sx + (q.tx - q.sx) * e;
            y = q.sy + (q.ty - q.sy) * e;
            if (k < 0.97 && (i & 1) === 0) {
              var e2 = eo(Math.max(0, k - 0.14));
              var x2 = q.sx + (q.tx - q.sx) * e2, y2 = q.sy + (q.ty - q.sy) * e2;
              ctx.globalAlpha = 0.30 * (1 - k);
              ctx.strokeStyle = 'rgba(' + q.col + ',1)';
              ctx.lineWidth = Math.max(0.6, q.sz * 0.75);
              ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x, y); ctx.stroke();
            }
            al = 0.40 + 0.38 * c01((k - 0.35) / 0.65);
            sc = 0.6 + 0.5 * k;
          }
          if (al <= 0.002) continue;
          var br = 0.86 + 0.14 * Math.sin(p * 130 + q.ph);
          var d = q.sz * sc * 2.55;
          ctx.globalAlpha = al * br;
          ctx.drawImage(sp[q.col] || sp['255,255,255'], x - d, y - d, d * 2, d * 2);
        }
        ctx.restore();
      }

      function drawRibbons(p) {
        var g = c01((p - 0.34) / 0.30);
        if (g <= 0.004) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (var s = 0; s < 3; s++) {
          ctx.beginPath();
          var first = true;
          for (var f = 0; f <= g + 0.0001; f += 0.01) {
            var R = maxR * Math.pow(1 - f, 0.95);
            var a = f * 9.4 + s * 2.094 + p * 2.4;
            var x = cx + Math.cos(a) * R, y = baseY - f * treeH;
            if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = 'rgba(255,240,252,0.42)';
          ctx.lineWidth = 1.3; ctx.stroke();
          ctx.strokeStyle = 'rgba(214,166,255,0.20)';
          ctx.lineWidth = 4.2; ctx.stroke();
        }
        ctx.restore();
      }

      function drawOrbs(p) {
        var a = c01((p - 0.48) / 0.24);
        if (a <= 0.004) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var i = 0; i < orbs.length; i++) {
          var o = orbs[i];
          o.x += o.vx * 0.5; o.y += o.vy * 0.5; o.ph += 0.03;
          if (o.y < topY - 26) { o.y = baseY - 6; o.x = cx + (Math.random() - 0.5) * maxR * 1.8; }
          var pulse = 0.72 + 0.28 * Math.sin(o.ph * 2.1);
          var r = o.r * (0.85 + 0.3 * pulse) * 2.1;
          var g2 = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, r);
          g2.addColorStop(0, 'rgba(255,255,255,' + (0.78 * a).toFixed(3) + ')');
          g2.addColorStop(0.34, 'rgba(' + o.hue + ',' + (0.40 * a).toFixed(3) + ')');
          g2.addColorStop(1, 'rgba(' + o.hue + ',0)');
          ctx.fillStyle = g2;
          ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, 6.284); ctx.fill();
        }
        ctx.restore();
      }

      function frame() {
        if (over) return;
        var p = c01(now() / total);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#03040a';
        ctx.fillRect(0, 0, W, H);

        drawNebula(p);
        drawWarp(p);
        drawBody(p);

        /* 开场那颗星：先亮，再被"吸"进树里 */
        var coreA = c01((p - 0.02) / 0.09) * (1 - c01((p - 0.28) / 0.16));
        if (coreA > 0.004) {
          var cs = Math.min(W, H) * 0.05 * (0.45 + 1.0 * c01(p / 0.13));
          flare(cx, H * 0.45, cs, coreA, 0);
        }

        drawTree(p);
        drawRibbons(p);
        drawOrbs(p);

        /* 树顶星爆 */
        var topA = c01((p - 0.52) / 0.13);
        if (topA > 0.004) {
          var ts = Math.min(W, H) * 0.045 * (0.5 + 0.75 * topA);
          flare(cx, topY + treeH * 0.015, ts, topA * 0.98, p * 5.0);
        }

        if (cv) cv.style.transform = 'scale(' + (1 + 0.05 * (1 - p)).toFixed(4) + ')';
        if (word) {
          if (p > 0.14 && p < 0.80) word.classList.add('on');
          else word.classList.remove('on');
        }
        raf = requestAnimationFrame(frame);
      }

      if (!ctx || reduce) {
        setTimeout(finish, fast ? 600 : 1200);
        return;
      }
      try {
        SP = SP || {
          '255,255,255': mkSprite('255,255,255'),
          '236,196,255': mkSprite('236,196,255'),
          '255,214,170': mkSprite('255,214,170'),
          '176,204,255': mkSprite('176,204,255')
        };
        neb = neb || mkNebula();
      } catch (e) { console.error('[x-build] canvas init failed', e); setTimeout(finish, 900); return; }

      layout();
      window.addEventListener('resize', layout);
      var skip = $('.xb-skip', host);
      if (skip) skip.addEventListener('click', function (e) { e.stopPropagation(); finish(); });
      raf = requestAnimationFrame(frame);
      setTimeout(finish, total + 40);
    }

    return { play: play };
  })();

  /* ---------------- 手势助手：实时反馈 + 速览卡 ---------------- */
  var Gest = (function () {
    var hud, stateEl, pinchEl, fpsEl, dot, frameEl, card;
    var sample = document.createElement('canvas');
    sample.width = 48; sample.height = 36;
    var sctx = sample.getContext('2d', { willReadFrequently: true });
    var lastLive = false, lastSignalAt = 0, timer = 0, lastOverlayCheck = 0, lastCamH = 0;

    function txt(sel) {
      var el = $(sel);
      return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
    }
    function skeletonSeen() {
      var oc = $('#overlay');
      if (!oc || !oc.width || !oc.height) return false;
      try {
        sctx.clearRect(0, 0, 48, 36);
        sctx.drawImage(oc, 0, 0, 48, 36);
        var d = sctx.getImageData(0, 0, 48, 36).data, n = 0;
        for (var i = 3; i < d.length; i += 4) {
          if (d[i] > 20 && ++n > 10) return true;
        }
      } catch (e) { }
      return false;
    }
    function cursorSeen() {
      var hc = $('#hand-cursor');
      if (!hc) return false;
      var cs = getComputedStyle(hc);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.2;
    }
    function build() {
      var inset = $('#camera-inset');
      if (!inset || $('#x-chud')) return false;
      hud = document.createElement('div');
      hud.id = 'x-chud';
      hud.innerHTML =
        '<span class="x-ch-dot"></span>' +
        '<span class="x-ch-state">摄像头未开</span>' +
        '<span class="x-ch-pinch">捏合 <b>—</b></span>' +
        '<span class="x-ch-fps">—</span>' +
        '<button class="x-ch-q" type="button" title="手势怎么用" aria-label="手势怎么用">?</button>';
      inset.appendChild(hud);
      stateEl = $('.x-ch-state', hud);
      pinchEl = $('.x-ch-pinch b', hud);
      fpsEl = $('.x-ch-fps', hud);
      dot = $('.x-ch-dot', hud);

      frameEl = document.createElement('div');
      frameEl.className = 'x-camframe';
      frameEl.innerHTML = '<span>整只手放进框里</span>';
      inset.appendChild(frameEl);

      $('.x-ch-q', hud).addEventListener('click', function (e) {
        e.stopPropagation(); openCard(true);
      });
      return true;
    }

    function tick() {
      var inset = $('#camera-inset');
      if (!inset) return;
      if (inset.hidden) {
        if (lastLive) { lastLive = false; document.body.classList.remove('x-camlive'); }
        return;
      }
      var rect = inset.getBoundingClientRect();
      document.body.classList.add('x-camlive');
      var ch = Math.round(rect.height);
      if (ch !== lastCamH) {
        lastCamH = ch;
        document.body.style.setProperty('--x-camh', ch + 'px');
        document.body.style.setProperty('--x-camw', Math.round(rect.width) + 'px');
      }
      lastLive = true;

      var g = txt('#gesture');
      var ratio = parseFloat(txt('#ratio'));
      var fps = txt('#fps');
      var thEl = $('#threshold');
      var th = thEl ? parseFloat(thEl.value) : 0.28;

      /* 先看便宜信号；都没有时每 1.6s 才去读一次 overlay 像素，
         避免频繁 getImageData 把 WebGL 管线打断造成卡顿 */
      var seen = cursorSeen() || (!!g && g !== '等待手势' && !/等待|未/.test(g));
      if (!seen && Date.now() - lastOverlayCheck > 1600) {
        lastOverlayCheck = Date.now();
        if (skeletonSeen()) { seen = true; lastOverlayCheck = 0; }
      }
      if (seen) lastSignalAt = Date.now();

      var st = g && g !== '等待手势' ? g : (seen ? '已看到手' : '没看到手');
      if (!seen) st = '没看到手';
      hud.classList.toggle('live', seen);
      if (stateEl.textContent !== st) stateEl.textContent = st;

      var ptxt;
      if (isFinite(ratio)) {
        ptxt = ratio.toFixed(2) + '/' + th.toFixed(2);
        hud.classList.toggle('pinch', ratio <= th);
        hud.classList.toggle('near', ratio > th && ratio <= th * 1.5);
      } else {
        ptxt = '—';
        hud.classList.remove('pinch', 'near');
      }
      if (pinchEl.textContent !== ptxt) pinchEl.textContent = ptxt;
      var fm = /(\d+(?:\.\d+)?)/.exec(fps || '');
      var ftxt = fm ? fm[1] + 'fps' : '—';
      if (fpsEl.textContent !== ftxt) fpsEl.textContent = ftxt;

      if (seen) frameEl.classList.add('gone');
      else if (lastSignalAt && Date.now() - lastSignalAt > 6000) frameEl.classList.remove('gone');
    }

    function slider(label, inputSel, min, max, fmt, onSync) {
      var src = $(inputSel);
      if (!src) return '';
      var v = parseFloat(src.value);
      return '<label class="x-gh-row"><span>' + label + '</span>' +
        '<input type="range" min="' + min + '" max="' + max + '" step="0.01" value="' + v + '">' +
        '<b>' + fmt(v) + '</b></label>';
    }

    function openCard(force) {
      if (card) return;
      var inset = $('#camera-inset');
      if (!inset || inset.hidden) { toast('先点「开启手势」允许摄像头'); return; }
      card = document.createElement('div');
      card.id = 'x-ghand';
      card.innerHTML =
        '<button class="x-gh-x" type="button" aria-label="关闭">×</button>' +
        '<h4>手势 · 三句话说完</h4>' +
        '<ul>' +
        '<li><b>张开手掌</b>先散星光，手掌左右滑，星云跟着走<span>右手入画</span></li>' +
        '<li><b>右手伸 1–4 指</b>换形态：树 / 云 / 环 / 心<span>食指起数</span></li>' +
        '<li><b>左手捏住</b>看照片，松开归位；再捏一次看下一张<span>捏合越紧越灵</span></li>' +
        '<li><b>双手合十</b>把星光收回圣诞树<span>两掌相对稍停</span></li>' +
        '</ul>' +
        '<p class="x-gh-tip">手背光、离摄像头 40–70cm、整只手进框最稳；<b>伸错手</b>就到「设置 · 手势识别设置」勾上「交换左右手标签」。</p>' +
        '<div class="x-gh-sl">' +
        slider('捏合灵敏度', '#threshold', 0.15, 0.5, function (v) { return v.toFixed(2); }) +
        slider('小窗大小', '#camera-scale', 120, 360, function (v) { return Math.round(v) + 'px'; }) +
        '</div>' +
        '<div class="x-gh-btns">' +
        '<button class="x-gh-more" type="button">看完整手势指南</button>' +
        '<button class="x-gh-ok" type="button">知道了</button>' +
        '</div>';
      document.body.appendChild(card);
      document.body.classList.add('x-guideopen');

      var r = inset.getBoundingClientRect();
      card.style.bottom = Math.max(16, window.innerHeight - r.top + 12) + 'px';

      var rows = card.querySelectorAll('.x-gh-row input');
      [[rows[0], '#threshold', 2], [rows[1], '#camera-scale', 0]].forEach(function (it) {
        var rng = it[0], target = $(it[1]), dec = it[2];
        if (!rng || !target) return;
        rng.addEventListener('input', function () {
          target.value = rng.value;
          target.dispatchEvent(new Event('input', { bubbles: true }));
          target.dispatchEvent(new Event('change', { bubbles: true }));
          rng.parentNode.querySelector('b').textContent =
            dec ? parseFloat(rng.value).toFixed(2) : Math.round(rng.value) + 'px';
        });
      });

      $('.x-gh-x', card).addEventListener('click', closeCard);
      $('.x-gh-ok', card).addEventListener('click', closeCard);
      $('.x-gh-more', card).addEventListener('click', function () {
        closeCard();
        var tg = $('#guide-toggle');
        if (tg) tg.click();
      });
    }
    function closeCard() {
      if (!card) return;
      card.remove(); card = null;
      document.body.classList.remove('x-guideopen');
      S.camGuide = true; save();
    }

    function init() {
      if (!build()) {
        setTimeout(function () { if (build() && !timer) timer = setInterval(tick, 450); }, 800);
        return;
      }
      timer = setInterval(tick, 450);
      var btn = $('#start');
      if (btn) btn.addEventListener('click', function () {
        setTimeout(function () {
          var inset = $('#camera-inset');
          if (inset && !inset.hidden && !S.camGuide) openCard(true);
        }, 2800);
      });
    }

    return { init: init, open: openCard, tick: tick };
  })();

  /* ---------------- 切换形态 / 开照片时，让氛围层先让一让 ---------------- */
  function watchMorph() {
    var dock = $('.shape-dock'), dlg = $('#photo-dialog'), timer = 0, morphing = false;
    function apply() {
      document.body.classList.toggle('x-morphing', morphing || !!(dlg && dlg.open));
    }
    if (dock) {
      dock.addEventListener('click', function (e) {
        if (!e.target.closest || !e.target.closest('button')) return;
        morphing = true; apply();
        clearTimeout(timer);
        timer = setTimeout(function () { morphing = false; apply(); }, 1100);
      });
    }
    if (dlg) {
      new MutationObserver(apply).observe(dlg, { attributes: true, attributeFilter: ['open'] });
    }
  }

  /* ---------------- 「把回忆，藏进一树星光」→ 点标题直接许愿 ---------------- */
  function bindDreamCta() {
    var h1 = $('.intro h1');
    if (!h1 || h1.getAttribute('data-cta')) return;
    h1.setAttribute('data-cta', '1');
    h1.classList.add('x-cta');
    h1.setAttribute('role', 'button');
    h1.setAttribute('tabindex', '0');
    h1.setAttribute('title', '点一下，写下你的愿望');
    /* 标题末尾挂一颗小星：常显着暗一点，hover 时亮起来，不挤压排版 */
    var tail = document.createElement('i');
    tail.className = 'x-cta-tail';
    tail.setAttribute('aria-hidden', 'true');
    tail.textContent = '✦';
    h1.appendChild(tail);
    /* 在第一行「把回忆，」的行末挂一个零宽锚点，让「点这里 · 许个愿」贴着这一行 */
    var first = h1.firstChild;
    if (first && first.nodeType === 3) {
      var anchor = document.createElement('span');
      anchor.className = 'x-cta-anchor';
      anchor.setAttribute('aria-hidden', 'true');
      h1.insertBefore(anchor, first.nextSibling);
    }
    function fire(e) {
      if (e) e.preventDefault();
      var r = h1.getBoundingClientRect();
      Snow.burst(r.left + r.width * 0.34, r.top + r.height * 0.55, 20, true);
      Music.bell(880, 0.9, 0.07);
      Studio.open('wish');
      setTimeout(function () {
        var ta = $('#x-w-text');
        if (ta) { try { ta.focus(); } catch (err) { } }
      }, 430);
    }
    h1.addEventListener('click', fire);
    h1.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') fire(e);
    });
  }

  /* ---------------- 右上角面板：展开后点别处自动收起 ---------------- */
  function watchOutsideClose() {
    var panel = document.querySelector('.control-panel');
    if (!panel) return;
    var GUIDE = $('#gesture-guide'), DRAW = $('#settings-drawer');
    var G_BTN = $('#guide-toggle'), D_BTN = $('#settings-toggle');

    function closeAll() {
      var did = false;
      if (GUIDE && !GUIDE.hidden && G_BTN) { G_BTN.click(); did = true; }
      if (DRAW && !DRAW.hidden && D_BTN) { D_BTN.click(); did = true; }
      if (did) document.body.classList.remove('x-setopen');
      return did;
    }

    /* 点面板以外的任何地方（含场景、树牌、底部、空白夜空）都收起 */
    document.addEventListener('pointerdown', function (e) {
      if (panel.contains(e.target)) return;
      var t = e.target;
      /* 我的浮层自身在操作时先不打断 */
      if (t && t.closest && t.closest('.x-modal, #x-gate, #x-studio, #x-ghand, .x-share')) return;
      closeAll();
    }, true);

    /* 触屏上 pointerdown 之后可能没 click，补一层兜底 */
    document.addEventListener('click', function (e) {
      if (panel.contains(e.target)) return;
      closeAll();
    }, true);

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (closeAll()) e.stopPropagation();
    }, true);

    window.__xgiftClosePanel = closeAll;
  }

  /* ---------------- 右上那一排手势按钮：加一个「收起」，留把手再展开 ---------------- */
  function buildPanelFold() {
    var panel = document.querySelector('.control-panel');
    if (!panel || document.getElementById('x-panel-fold')) return;
    var acts = panel.querySelector('.panel-actions');
    if (!acts) return;

    var foldBtn = document.createElement('button');
    foldBtn.type = 'button';
    foldBtn.id = 'x-panel-fold';
    foldBtn.className = 'x-panel-fold';
    acts.appendChild(foldBtn);

    function set(fold) {
      var on = !!fold;
      document.body.classList.toggle('x-panelfold', on);
      foldBtn.innerHTML = on
        ? '手势 <span class="x-pf-arrow x-pf-open">⌄</span>'
        : '收起 <span class="x-pf-arrow">›</span>';
      foldBtn.setAttribute('aria-expanded', on ? 'false' : 'true');
      foldBtn.title = on ? '展开手势与设置按钮' : '把这排按钮收起来';
      S.panelFold = on;
      save();
    }
    foldBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      set(!document.body.classList.contains('x-panelfold'));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.body.classList.contains('x-panelfold')) set(false);
    });
    set(S.panelFold);
    window.__xgiftPanelFold = set;
  }

  /* ---------------- 第五种形态：圣诞小屋（自己画的一间粒子小屋） ---------------- */
  var House = (function () {
    var cv = null, ctx = null, gGold = null, gWhite = null;
    var on = false, raf = 0, W = 0, H = 0, T = 0, last = 0;
    var parts = [], puffs = [], geo = null, capOld = null, puffAt = 0;
    var S = 400;

    function makeSprite(a, b, c) {
      var s = document.createElement('canvas'); s.width = s.height = 32;
      var x = s.getContext('2d');
      var g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, a); g.addColorStop(.3, b); g.addColorStop(1, c);
      x.fillStyle = g; x.beginPath(); x.arc(16, 16, 16, 0, 6.2832); x.fill();
      return s;
    }

    function solid(c) {
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(200, 104); c.lineTo(352, 206); c.lineTo(48, 206); c.closePath(); c.fill();
      c.fillRect(120, 206, 160, 134);
      c.fillRect(268, 138, 28, 68);
      /* 门窗先挖空，留出灯光 */
      c.globalCompositeOperation = 'destination-out';
      c.fillRect(146, 224, 42, 40);
      c.fillRect(212, 224, 42, 40);
      c.fillRect(183, 274, 34, 66);
      c.globalCompositeOperation = 'source-over';
    }

    function outline(c) {
      c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(200, 104); c.lineTo(352, 206); c.lineTo(48, 206); c.closePath();
      c.moveTo(120, 206); c.lineTo(120, 340); c.lineTo(280, 340); c.lineTo(280, 206);
      c.moveTo(268, 138); c.lineTo(296, 138); c.lineTo(296, 206);
      c.moveTo(268, 138); c.lineTo(268, 206);
      c.stroke();
    }

    function pick(painter, count, out) {
      var off = document.createElement('canvas');
      off.width = off.height = S;
      var c = off.getContext('2d');
      painter(c);
      var d = c.getImageData(0, 0, S, S).data, pool = [], i;
      for (i = 3; i < d.length; i += 4) if (d[i] > 200) pool.push((i - 3) / 4);
      if (!pool.length) return out;
      for (i = 0; i < count; i++) {
        var p = pool[(Math.random() * pool.length) | 0];
        out.push({ u: (p % S) / S, v: Math.floor(p / S) / S });
      }
      return out;
    }

    function mapX(u) { return geo.cx + (u - .5) * geo.span; }
    function mapY(v) { return geo.baseY - (0.85 - v) * geo.span; }
    function box(u1, v1, u2, v2) {
      return [mapX(u1), mapY(v1), (u2 - u1) * geo.span, (v2 - v1) * geo.span];
    }

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth || window.innerWidth;
      H = cv.clientHeight || window.innerHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var span = Math.min(W * .5, H * .62);
      geo = { cx: W * .5, baseY: H * .5 + span * .30, span: span };
      parts.forEach(function (p) { p.tx = mapX(p.u); p.ty = mapY(p.v); });
    }

    function build() {
      parts = []; puffs = []; puffAt = 0;
      var inner = pick(solid, 520, []);
      var edge = pick(outline, 300, []);
      var cx = geo.cx, sy = geo.baseY - geo.span * .30;
      function seed(p, kind, r) {
        return {
          u: p.u, v: p.v, kind: kind,
          x: cx + (Math.random() - .5) * W * .34,
          y: sy - geo.span * .18 + (Math.random() - .5) * H * .26,
          r: r, ph: Math.random() * 6.2832, sp: .55 + Math.random() * 1.2,
          t0: Math.random() * 460, dur: 640 + Math.random() * 560
        };
      }
      inner.forEach(function (p) { parts.push(seed(p, 'in', .8 + Math.random() * .85)); });
      edge.forEach(function (p) {
        var snow = p.v < .505;
        parts.push(seed(p, snow ? 'snow' : 'edge', snow ? .95 + Math.random() * .7 : 1.1 + Math.random() * .75));
      });
      parts.forEach(function (p) { p.tx = mapX(p.u); p.ty = mapY(p.v); });
    }

    function glowWin(r, br) {
      var mx = r[0] + r[2] / 2, my = r[1] + r[3] / 2;
      var g = ctx.createRadialGradient(mx, my, 1, mx, my, r[2] * 1.7);
      g.addColorStop(0, 'rgba(255,228,172,' + (.9 * br) + ')');
      g.addColorStop(.42, 'rgba(255,180,100,' + (.34 * br) + ')');
      g.addColorStop(1, 'rgba(255,160,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(r[0] - r[2] * .7, r[1] - r[3] * .7, r[2] * 2.4, r[3] * 2.4);
      ctx.fillStyle = 'rgba(255,238,199,' + (.92 * br) + ')';
      ctx.fillRect(r[0], r[1], r[2], r[3]);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      var cx = geo.cx, by = geo.baseY, sp = geo.span;
      var g = ctx.createRadialGradient(cx, by + sp * .03, sp * .02, cx, by + sp * .03, sp * .66);
      g.addColorStop(0, 'rgba(255,206,146,.18)');
      g.addColorStop(.42, 'rgba(255,176,106,.06)');
      g.addColorStop(1, 'rgba(255,170,100,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - sp * .74, by - sp * .34, sp * 1.48, sp * .6);

      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(224,240,226,.045)';
      ctx.beginPath();
      ctx.ellipse(cx, by + 1, sp * .57, sp * .021, 0, 0, 6.2832);
      ctx.fill();

      var p, i, prog, e, x, y, a, tw;
      for (i = 0; i < parts.length; i++) {
        p = parts[i];
        prog = (T - p.t0) / p.dur;
        prog = prog < 0 ? 0 : prog > 1 ? 1 : prog;
        e = 1 - Math.pow(1 - prog, 3);
        x = p.x + (p.tx - p.x) * e + Math.sin(T * .0009 * p.sp + p.ph) * (p.kind === 'in' ? 1.3 : .65);
        y = p.y + (p.ty - p.y) * e + Math.cos(T * .0011 * p.sp + p.ph) * 1.1;
        tw = .55 + .45 * Math.sin(T * .0021 * p.sp + p.ph * 2.1);
        a = e * (.45 + .55 * tw) * (p.kind === 'in' ? .52 : 1);
        if (a <= .01) continue;
        ctx.globalAlpha = a;
        ctx.drawImage(p.kind === 'snow' ? gWhite : gGold, x - p.r * 2.3, y - p.r * 2.3, p.r * 4.6, p.r * 4.6);
      }
      ctx.globalAlpha = 1;

      var br = .58 + .22 * Math.sin(T / 820);
      glowWin(box(.375, .565, .462, .66), br);
      glowWin(box(.538, .565, .625, .66), br);

      var d = box(.4575, .685, .5425, .85);
      ctx.strokeStyle = 'rgba(238,204,148,' + (.30 * br) + ')';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(d[0] + .5, d[1] + .5, d[2] - 1, d[3] - 1);
      var gd = ctx.createLinearGradient(0, d[1], 0, d[1] + d[3]);
      gd.addColorStop(0, 'rgba(255,198,124,' + (.22 * br) + ')');
      gd.addColorStop(1, 'rgba(255,150,70,0)');
      ctx.fillStyle = gd;
      ctx.fillRect(d[0] + d[2] * .44, d[1], d[2] * .16, d[3]);

      for (i = 0; i < puffs.length; i++) {
        p = puffs[i];
        var k = p.life / p.max;
        ctx.globalAlpha = Math.max(0, (1 - k) * .26 * Math.min(1, p.life / 420));
        ctx.drawImage(gWhite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    function frame(ts) {
      if (!on) return;
      raf = requestAnimationFrame(frame);
      var dt = last ? Math.min(52, ts - last) : 16;
      last = ts; T += dt;
      if (T - puffAt > 200) {
        puffAt = T;
        puffs.push({
          x: mapX(282 / S) + (Math.random() - .5) * 4,
          y: mapY(134 / S),
          r: 1.2 + Math.random() * 1.1,
          vx: (Math.random() - .5) * 6, vy: -12 - Math.random() * 8,
          life: 0, max: 2900 + Math.random() * 1400
        });
      }
      for (var i = puffs.length - 1; i >= 0; i--) {
        var q = puffs[i];
        q.life += dt;
        q.x += q.vx * dt / 1000 * 1.4;
        q.y += q.vy * dt / 1000;
        q.vy *= .9975; q.vx += (Math.random() - .5) * .02;
        q.r += dt * .0045;
        if (q.life > q.max) puffs.splice(i, 1);
      }
      draw();
    }

    function caption(on2) {
      var l = $('#shape-label'), d = $('#shape-description');
      if (on2) {
        if (capOld === null) capOld = [l ? l.textContent : '', d ? d.textContent : ''];
        if (l) l.textContent = 'THE CHRISTMAS COTTAGE';
        if (d) d.textContent = '屋檐下，替你留了一盏灯';
      } else if (capOld) {
        /* 若是点了别的形态，作者已经把标题换成新的了，就别往回覆盖 */
        if (l && l.textContent === 'THE CHRISTMAS COTTAGE') {
          l.textContent = capOld[0];
          if (d) d.textContent = capOld[1];
        }
        capOld = null;
      }
    }

    function enter() {
      if (on) return;
      on = true;
      cv.style.display = 'block';
      if (!geo || !parts.length) { resize(); build(); }
      document.body.classList.add('x-cottage');
      var btns = document.querySelectorAll('.shape-dock button');
      for (var i = 0; i < btns.length; i++) btns[i].classList.remove('selected');
      if (dock5) dock5.classList.add('selected');
      caption(true);
      T = 0; last = 0;
      raf = requestAnimationFrame(frame);
      try { Music.bell(659.3, .7, .05); } catch (e) { }
    }

    function exit() {
      if (!on) return;
      on = false;
      cancelAnimationFrame(raf); raf = 0;
      document.body.classList.remove('x-cottage');
      cv.style.display = 'none';
      if (dock5) dock5.classList.remove('selected');
      caption(false);
      var tree = document.querySelector('.shape-dock button[data-shape="tree"]');
      if (tree) tree.classList.add('selected');
    }

    var dock5 = null, dock6 = null;

    function init() {
      var dock = $('.shape-dock');
      if (!dock || dock.querySelector('[data-x-house]')) return;
      gGold = makeSprite('rgba(255,250,238,1)', 'rgba(255,224,166,.95)', 'rgba(224,172,104,0)');
      gWhite = makeSprite('rgba(255,255,255,1)', 'rgba(232,244,255,.9)', 'rgba(200,222,255,0)');

      cv = document.createElement('canvas');
      cv.id = 'x-house';
      cv.setAttribute('aria-hidden', 'true');
      cv.style.display = 'none';
      ctx = cv.getContext('2d');
      document.body.insertBefore(cv, $('#x-warm'));

      dock5 = document.createElement('button');
      dock5.type = 'button';
      dock5.setAttribute('data-x-house', '1');
      dock5.title = '小屋的灯，替你亮着';
      dock5.innerHTML = '<span class="x-ico"><svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">' +
        '<path d="M12 3.1 2.9 11.2h2.4v9.2h5.2v-5.1h3v5.1h5.2v-9.2h2.4z" fill="none" stroke="currentColor" ' +
        'stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round"/></svg></span>圣诞小屋';
      dock.appendChild(dock5);

      dock6 = document.createElement('button');
      dock6.type = 'button';
      dock6.setAttribute('data-x-wonder', '1');
      dock6.title = '圣诞奇境：极光穹顶、冰晶宫殿与照片爱心墙';
      dock6.innerHTML = '<span class="x-ico"><svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">' +
        '<path d="M2.6 19.4c2.9-6.2 5.9-8.4 9.4-8.4s6.5 2.2 9.4 8.4" fill="none" stroke="currentColor" ' +
        'stroke-width="1.35" stroke-linecap="round"/>' +
        '<path d="M12 2.9l1.45 4.05L17.5 8.4l-4.05 1.45L12 13.9l-1.45-4.05L6.5 8.4l4.05-1.45z" ' +
        'fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg></span>圣诞奇境';
      dock.appendChild(dock6);

      dock.addEventListener('click', function (e) {
        var t = e.target.closest ? e.target.closest('[data-x-house]') : null;
        if (!t) return;
        e.preventDefault(); e.stopPropagation();
        if (Cottage.isOn()) Cottage.hide(); else Cottage.show();
      }, true);

      dock.addEventListener('click', function (e) {
        var t = e.target.closest ? e.target.closest('[data-x-wonder]') : null;
        if (!t) return;
        e.preventDefault(); e.stopPropagation();
        if (Wonder.isOn()) Wonder.hide(); else Wonder.show();
      }, true);
      dock.addEventListener('click', function (e) {
        if (!e.target.closest) return;
        if (e.target.closest('[data-x-house]')) return;
        if (e.target.closest('button') && on) exit();
      });

      window.addEventListener('resize', function () { if (cv) { resize(); if (parts.length) build(); } });
    }

    return { init: init, enter: enter, exit: exit, isOn: function () { return on; } };
  })();

  /* ---------------- 独立小屋界面（三维，cottage.html） ---------------- */
  var Cottage = (function () {
    var layer = null, ifr = null, on2 = false, first = true;

    function build() {
      layer = document.createElement('div');
      layer.id = 'x-cottage-layer';
      ifr = document.createElement('iframe');
      ifr.id = 'x-cottage-iframe';
      ifr.title = '圣诞小屋';
      ifr.setAttribute('allow', 'autoplay; fullscreen; xr-spatial-tracking');
      ifr.src = 'cottage.html';
      layer.appendChild(ifr);
      document.body.appendChild(layer);
    }

    function marksel(v) {
      var dock = document.querySelector('.shape-dock');
      if (!dock) return;
      var b = dock.querySelector('[data-x-house]');
      if (b) b.classList.toggle('selected', v);
      if (v) {
        var others = dock.querySelectorAll('button');
        for (var i = 0; i < others.length; i++) if (others[i] !== b) others[i].classList.remove('selected');
      } else {
        var tree = dock.querySelector('button[data-shape="tree"]');
        if (tree) tree.classList.add('selected');
      }
      var l = document.querySelector('#shape-label'), d = document.querySelector('#shape-description');
      if (l) l.textContent = v ? 'THE CHRISTMAS COTTAGE' : 'THE CHRISTMAS TREE';
      if (d) d.textContent = v ? '屋檐下，替你留了一盏灯' : '点一下试试，它会让星光落下';
    }

    function show() {
      if (on2) return;
      if (!layer) build();
      on2 = true;
      if (first) { first = false; }
      layer.classList.add('on');
      document.body.classList.add('x-cottage-open');
      marksel(true);
      try { if (ifr && ifr.contentWindow) ifr.contentWindow.focus(); } catch (e) { }
    }

    function hide() {
      if (!on2) return;
      on2 = false;
      layer.classList.remove('on');
      document.body.classList.remove('x-cottage-open');
      marksel(false);
    }

    window.addEventListener('message', function (e) {
      if (e && e.data && e.data.type === 'cottage-close') hide();
    });
    document.addEventListener('keydown', function (e) {
      if (on2 && (e.key === 'Escape' || e.key === 'Esc')) hide();
    });

    return { show: show, hide: hide, isOn: function () { return on2; } };
  })();
  window.__xCottage = Cottage;

  /* ---------------- 独立奇境界面（三维开放世界，wonderland/index.html） ---------------- */
  var Wonder = (function () {
    var layer = null, ifr = null, on3 = false, first = true;

    function makeFrame() {
      ifr = document.createElement('iframe');
      ifr.id = 'x-wonder-iframe';
      ifr.title = '圣诞奇境';
      ifr.setAttribute('allow', 'autoplay; fullscreen; camera; microphone; xr-spatial-tracking');
      ifr.src = 'wonderland/index.html?v=' + Date.now();
      layer.insertBefore(ifr, layer.firstChild);
    }

    function build() {
      layer = document.createElement('div');
      layer.id = 'x-wonder-layer';

      var back = document.createElement('button');
      back.type = 'button';
      back.id = 'x-wonder-back';
      back.innerHTML = '<span aria-hidden="true">↑</span><em>回到拾光圣诞树</em>';
      back.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation(); hide();
      });
      layer.appendChild(back);
      document.body.appendChild(layer);
      makeFrame();
    }

    function marksel(v) {
      var dock = document.querySelector('.shape-dock');
      if (!dock) return;
      var b = dock.querySelector('[data-x-wonder]');
      if (b) b.classList.toggle('selected', v);
      if (v) {
        var others = dock.querySelectorAll('button');
        for (var i = 0; i < others.length; i++) if (others[i] !== b) others[i].classList.remove('selected');
      } else {
        var tree = dock.querySelector('button[data-shape="tree"]');
        if (tree) tree.classList.add('selected');
      }
      var l = document.querySelector('#shape-label'), d = document.querySelector('#shape-description');
      if (l) l.textContent = v ? 'THE CHRISTMAS WONDERLAND' : 'THE CHRISTMAS TREE';
      if (d) d.textContent = v ? '极光、冰晶宫殿，和一整片会发光的星海' : '点一下试试，它会让星光落下';
    }

    function show() {
      if (on3) return;
      if (!layer) build();
      else if (!ifr) makeFrame();
      on3 = true;
      first = false;
      layer.classList.add('on');
      document.body.classList.add('x-wonder-open');
      marksel(true);
      try { if (ifr && ifr.contentWindow) ifr.contentWindow.focus(); } catch (e) { }
    }

    function hide() {
      if (!on3) return;
      on3 = false;
      layer.classList.remove('on');
      document.body.classList.remove('x-wonder-open');
      marksel(false);
      // 关掉就把奇境卸载，别让它在后台继续吃显卡
      setTimeout(function () {
        if (on3) return;
        if (ifr && ifr.parentNode) ifr.parentNode.removeChild(ifr);
        ifr = null;
      }, 480);
    }

    window.addEventListener('message', function (e) {
      if (e && e.data && e.data.type === 'wonder-close') hide();
    });
    document.addEventListener('keydown', function (e) {
      if (on3 && (e.key === 'Escape' || e.key === 'Esc')) hide();
    });

    return { show: show, hide: hide, isOn: function () { return on3; } };
  })();
  window.__xWonder = Wonder;

  /* ---------------- 启动 ---------------- */
  function init() {
    var warm = document.createElement('div');
    warm.id = 'x-warm';
    document.body.appendChild(warm);

    Snow.init();
    applySkin(S.skin, true);
    buildHud();
    buildPlaque();
    buildClock();
    BGM.init();
    bindBurst();
    bindKeys();
    syncHud();
    Sub.init();
    if (S.mood.subs) Sub.start(6000);
    Lyric.refresh();
    buildTint();
    PTree.start();
    Galaxy.init();
    buildGrade();
    wrapBrandStar();
    House.init();
    watchPanel();
    buildPanelFold();
    watchOutsideClose();
    watchMorph();
    Gest.init();
    bindDreamCta();

    /* 手机通常用局域网 IP 打开，http 下浏览器会直接禁掉摄像头，先提醒一句 */
    if (window.isSecureContext === false && window.matchMedia && window.matchMedia('(pointer:coarse)').matches) {
      setTimeout(function () { toast('手机上要用 https 地址才给开摄像头，电脑本机打开没这个问题'); }, 6500);
    }

    var shared = readHash();
    if (shared) {
      document.title = (shared.title || '圣诞夜来信') + ' · 拾光圣诞';
      Build.play(false, function () { Gate.show(shared); });
    } else if (!S.seen) {
      // 第一次来：先看树一点一点点亮，再拆信
      Build.play(false, function () { Gate.show(null); });
    } else {
      // 老访客：快速点亮一遍，然后直接进屋；提示也等建树结束再排队弹
      Build.play(true, function () { setTimeout(introHintSeq, 500); });
    }
    // 浏览器要求先有一次交互才允许出声：任意点击/按键即补播
    var unlocked = false;
    function unlockAudio() {
      if (unlocked) return;
      unlocked = true;
      BGM.autoPlay();
    }
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      document.addEventListener(ev, unlockAudio, { once: true, passive: true });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // 调试/自检用只读入口（不影响正常使用）
  window.__xgift = { S: S, BGM: BGM, Lyric: Lyric, Studio: Studio, Build: Build, Gest: Gest, Snow: Snow, House: House, Galaxy: Galaxy };
})();
