/* まなびノート ゲーム(横スクロールアクション)
   アプリ(index.html)と管理者サイト(admin.html)で共有します。
   画像は使わず、すべて図形で描きます。 */
(function () {
  "use strict";

  var TS = 32, ROWS = 12, MINW = 16, MAXW = 300, JUMP_MAX = 40;
  // ジャンプ力(1〜40)から、ジャンプの初速をきめる。9までは、これまでと同じ。10からは、1レベルごとに、高さが約7pxずつ増える。
  function jumpVel(lv) {
    if (lv <= 9) return 9.6 * (0.8 + 0.04 * lv);
    var h9 = Math.pow(9.6 * 1.16, 2) / (2 * 0.55);
    return Math.sqrt(2 * 0.55 * (h9 + 7 * (lv - 9)));
  }

  // パレットに出すタイル(「x」は、たたいたあとのブロックで、ステージには置きません)
  var TILES = [
    { c: ".", n: "消しゴム" },
    { c: "#", n: "じめん" },
    { c: "B", n: "ブロック" },
    { c: "?", n: "はてなブロック" },
    { c: "o", n: "コイン" },
    { c: "^", n: "トゲ" },
    { c: "e", n: "てき" },
    { c: "S", n: "スタート" },
    { c: "G", n: "ゴール" }
  ];
  var VALID = ".#B?oxx^eSG12345678";

  var THEMES = {
    day:   { n: "昼",       sky: ["#8fd3ff", "#e6f6ff"], hill: "#9fe3a1", hill2: "#7ccf88", cloud: "#ffffff", hud: "#16324f" },
    dusk:  { n: "夕方",     sky: ["#ff9a8b", "#ffe0b2"], hill: "#b58fbf", hill2: "#8e6aa5", cloud: "#ffd9c9", hud: "#3a1f4a" },
    night: { n: "夜",       sky: ["#0b1633", "#2b3a6e"], hill: "#2c4a6b", hill2: "#1f3550", cloud: "#44507f", hud: "#ffffff" },
    cave:  { n: "どうくつ", sky: ["#1c1a24", "#37323f"], hill: "#4a4357", hill2: "#3a3446", cloud: "#554d63", hud: "#ffffff" }
  };

  // 個性(キャラごとの特技)
  var ABILITIES = [
    { t: "", n: "なし" },
    { t: "coin_heal", n: "コインでHP回復" },
    { t: "ghost", n: "透明になる(ボタン)" },
    { t: "double_jump", n: "2段ジャンプ" },
    { t: "magnet", n: "コインを引き寄せる" }
  ];
  function abilityText(ab) {
    if (!ab || !ab.type) return "なし";
    if (ab.type === "coin_heal") return "コインを" + (ab.every || 10) + "枚ひろうごとに、HPが1回復する";
    if (ab.type === "ghost") return "ボタンで" + (ab.sec || 5) + "秒間、透明になる(てきやトゲのダメージを受けない)。つぎに使えるまで" + (ab.cd || 12) + "秒";
    if (ab.type === "double_jump") return "空中で、もう1回ジャンプできる";
    if (ab.type === "magnet") return "近くのコインを、自動でひろう";
    return "なし";
  }

  function solid(ch) { return ch === "#" || ch === "B" || ch === "?" || ch === "x"; }
  function clamp(v, a, b) { return Math.min(Math.max(v, a), b); }

  // ステージの形がただしいか調べる
  function validate(st) {
    var errs = [];
    if (!st || !Array.isArray(st.rows)) return { ok: false, errors: ["ステージのデータがありません"] };
    if (st.rows.length !== ROWS) errs.push("高さは" + ROWS + "段にしてください");
    var w = st.rows[0] ? String(st.rows[0]).length : 0;
    if (w < MINW || w > MAXW) errs.push("はばは" + MINW + "〜" + MAXW + "マスにしてください");
    var s = 0, g = 0, bad = false, uneven = false;
    st.rows.forEach(function (r) {
      r = String(r);
      if (r.length !== w) uneven = true;
      for (var i = 0; i < r.length; i++) {
        var c = r[i];
        if (VALID.indexOf(c) < 0) bad = true;
        if (c === "S") s++;
        if (c === "G") g++;
      }
    });
    if (uneven) errs.push("各段のはばがそろっていません");
    if (bad) errs.push("使えない文字が入っています");
    if (s !== 1) errs.push("スタートは、ちょうど1つ置いてください");
    if (g < 1) errs.push("ゴールを1つ以上置いてください");
    return { ok: errs.length === 0, errors: errs };
  }

  // サンプルのステージ(管理者サイトの「新しいステージ」のもとにも使います)
  function sample() {
    var W = 64, g = [], y, x, i;
    for (y = 0; y < ROWS; y++) { g.push([]); for (x = 0; x < W; x++) g[y].push("."); }
    for (x = 0; x < W; x++) { g[10][x] = "#"; g[11][x] = "#"; }
    [22, 23, 24, 40, 41].forEach(function (px) { g[10][px] = "."; g[11][px] = "."; });
    g[9][2] = "S";
    for (i = 8; i <= 11; i++) g[8][i] = "o";
    g[7][14] = "?"; g[7][15] = "B"; g[7][16] = "?"; g[7][17] = "B";
    g[9][19] = "e";
    for (i = 21; i <= 25; i++) g[7][i] = "B";
    g[6][23] = "o";
    g[9][30] = "^"; g[9][31] = "^";
    for (i = 28; i <= 33; i++) g[8][i] = "o";
    g[9][36] = "e";
    for (i = 38; i <= 43; i++) g[7][i] = "B";
    g[6][40] = "?"; g[6][41] = "o";
    g[9][46] = "e"; g[9][49] = "e";
    for (i = 0; i < 4; i++) { var h = i + 1; for (var k = 0; k < h; k++) g[9 - k][52 + i] = "B"; }
    for (i = 7; i <= 9; i++) g[i][W - 5] = "G";
    return { rows: g.map(function (r) { return r.join(""); }), theme: "day" };
  }

  /* ---------- 絵 ---------- */
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }

  function dot(ctx, x, y, r) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }

  function drawEnemy(ctx, x, y, w, h, t, squash, img, face) {
    if (img && img.naturalWidth) {
      var ih = Math.max(h + 10, 30), iw = Math.min(56, ih * img.naturalWidth / img.naturalHeight);
      ctx.save(); ctx.translate(x + w / 2, y + h + 1);
      if (face > 0) ctx.scale(-1, 1);
      if (squash) ctx.scale(1, 0.3);
      ctx.drawImage(img, -iw / 2, -ih, iw, ih); ctx.restore();
      return;
    }
    ctx.save();
    if (squash) {
      ctx.fillStyle = "#d94a4a"; rr(ctx, x, y + h - 8, w, 8, 4); ctx.fill();
      ctx.restore(); return;
    }
    ctx.fillStyle = "#d94a4a"; rr(ctx, x, y, w, h - 4, 10); ctx.fill();
    ctx.fillStyle = "#8f2a2a";
    var fo = Math.floor(t / 8) % 2 ? 2 : -2;
    rr(ctx, x + 2 + fo, y + h - 6, 8, 6, 3); ctx.fill();
    rr(ctx, x + w - 10 - fo, y + h - 6, 8, 6, 3); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); dot(ctx, x + w * 0.32, y + h * 0.36, 4.2); dot(ctx, x + w * 0.68, y + h * 0.36, 4.2); ctx.fill();
    ctx.fillStyle = "#222";
    ctx.beginPath(); dot(ctx, x + w * 0.32, y + h * 0.4, 1.9); dot(ctx, x + w * 0.68, y + h * 0.4, 1.9); ctx.fill();
    ctx.strokeStyle = "#5a1414"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + w * 0.2, y + h * 0.2); ctx.lineTo(x + w * 0.4, y + h * 0.27);
    ctx.moveTo(x + w * 0.8, y + h * 0.2); ctx.lineTo(x + w * 0.6, y + h * 0.27); ctx.stroke();
    ctx.restore();
  }

  function drawHero(ctx, x, y, w, h, face, t, onGround, vx, color) {
    ctx.save();
    var run = onGround && Math.abs(vx) > 0.3 ? Math.floor(t / 5) % 2 : 0;
    var col = color || "#2250d8";
    ctx.fillStyle = col;
    rr(ctx, x + 3 + (run ? 3 : 0), y + h - 7, 8, 7, 3); ctx.fill();
    rr(ctx, x + w - 11 - (run ? 3 : 0), y + h - 7, 8, 7, 3); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.28)";
    rr(ctx, x + 3 + (run ? 3 : 0), y + h - 7, 8, 7, 3); ctx.fill();
    rr(ctx, x + w - 11 - (run ? 3 : 0), y + h - 7, 8, 7, 3); ctx.fill();
    ctx.fillStyle = col; rr(ctx, x, y, w, h - 4, 9); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.28)"; rr(ctx, x + 3, y + 3, w - 6, 6, 3); ctx.fill();
    var ex = face > 0 ? 2 : -2;
    ctx.fillStyle = "#fff";
    ctx.beginPath(); dot(ctx, x + w * 0.33 + ex, y + h * 0.36, 4.6); dot(ctx, x + w * 0.67 + ex, y + h * 0.36, 4.6); ctx.fill();
    ctx.fillStyle = "#14203f";
    ctx.beginPath(); dot(ctx, x + w * 0.33 + ex * 1.6, y + h * 0.38, 2.2); dot(ctx, x + w * 0.67 + ex * 1.6, y + h * 0.38, 2.2); ctx.fill();
    ctx.restore();
  }

  function drawTile(ctx, ch, x, y, s, theme, o) {
    o = o || {};
    var k = s / TS;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    if (ch === "#") {
      ctx.fillStyle = "#8b5e3c"; ctx.fillRect(0, 0, TS, TS);
      ctx.fillStyle = "#74492b";
      ctx.fillRect(5, 12, 6, 5); ctx.fillRect(19, 20, 7, 5); ctx.fillRect(10, 25, 5, 4);
      if (o.top !== false) {
        ctx.fillStyle = "#58c45a"; ctx.fillRect(0, 0, TS, 8);
        ctx.fillStyle = "#3fa844"; ctx.fillRect(0, 8, TS, 2);
      }
    } else if (ch === "B") {
      ctx.fillStyle = "#e08a3c"; ctx.fillRect(0, 0, TS, TS);
      ctx.fillStyle = "#b3601f";
      ctx.fillRect(0, 10, TS, 2); ctx.fillRect(0, 21, TS, 2);
      ctx.fillRect(15, 0, 2, 10); ctx.fillRect(7, 12, 2, 9); ctx.fillRect(23, 12, 2, 9); ctx.fillRect(15, 23, 2, 9);
      ctx.strokeStyle = "#8c4a14"; ctx.lineWidth = 2; ctx.strokeRect(1, 1, TS - 2, TS - 2);
    } else if (ch === "?") {
      ctx.fillStyle = "#ffd23f"; ctx.fillRect(0, 0, TS, TS);
      ctx.strokeStyle = "#c99100"; ctx.lineWidth = 2; ctx.strokeRect(1, 1, TS - 2, TS - 2);
      ctx.fillStyle = "#a86f00"; ctx.font = "bold 20px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("?", TS / 2, TS / 2 + 1);
    } else if (ch === "x") {
      ctx.fillStyle = "#b9a27a"; ctx.fillRect(0, 0, TS, TS);
      ctx.strokeStyle = "#8c7a58"; ctx.lineWidth = 2; ctx.strokeRect(1, 1, TS - 2, TS - 2);
    } else if (ch === "o") {
      var sc = o.t != null ? Math.max(0.25, Math.abs(Math.cos(o.t / 14 + (o.ph || 0)))) : 1;
      ctx.translate(TS / 2, TS / 2); ctx.scale(sc, 1);
      ctx.fillStyle = "#f5b800"; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill();
      ctx.fillStyle = "#ffe066"; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, 7); ctx.fill();
    } else if (ch === "^") {
      ctx.fillStyle = "#9aa3b2";
      for (var i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(i * 10.7 + 1, TS); ctx.lineTo(i * 10.7 + 5.3, 14); ctx.lineTo(i * 10.7 + 9.7, TS); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = "#6b7383"; ctx.lineWidth = 1; ctx.stroke();
    } else if (ch === "G") {
      ctx.fillStyle = "#c7ccd6"; ctx.fillRect(14, 0, 4, TS);
      if (o.flag !== false) {
        ctx.fillStyle = "#e5484d"; ctx.beginPath(); ctx.moveTo(18, 3); ctx.lineTo(31, 9); ctx.lineTo(18, 15); ctx.closePath(); ctx.fill();
      }
    } else if (ch === "S") {
      ctx.fillStyle = "rgba(34,80,216,.18)"; ctx.fillRect(1, 1, TS - 2, TS - 2);
      if (o.heroImg && o.heroImg.naturalWidth) {
        var hh = 30, hw = Math.min(TS - 2, hh * o.heroImg.naturalWidth / o.heroImg.naturalHeight);
        ctx.drawImage(o.heroImg, (TS - hw) / 2, TS - hh - 1, hw, hh);
      } else drawHero(ctx, 4, 2, 24, 28, 1, 0, true, 0);
    } else if (ch === "e") {
      drawEnemy(ctx, 3, 8, 26, 22, 0, false);
    } else if (ch >= "1" && ch <= "8") {
      var ed = o.enemies && o.enemies[ch];
      if (ed && ed.imgEl && ed.imgEl.naturalWidth) {
        var eh = 28, ew = Math.min(TS - 2, eh * ed.imgEl.naturalWidth / ed.imgEl.naturalHeight);
        ctx.drawImage(ed.imgEl, (TS - ew) / 2, TS - eh - 1, ew, eh);
      } else drawEnemy(ctx, 3, 8, 26, 22, 0, false);
    } else if (ch === ".") {
      // 消しゴム(エディタのパレットだけ)
      if (o.eraser) {
        ctx.strokeStyle = "#99a"; ctx.lineWidth = 2; ctx.strokeRect(5, 5, TS - 10, TS - 10);
        ctx.beginPath(); ctx.moveTo(8, 24); ctx.lineTo(24, 8); ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* ---------- ゲーム本体 ---------- */
  var cssDone = false;
  function injectCss() {
    if (cssDone) return; cssDone = true;
    var st = document.createElement("style");
    st.textContent =
      ".mg-root{position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);background:#8fd3ff;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;font-family:system-ui,-apple-system,'Hiragino Sans',sans-serif}" +
      ".mg-root.mg-abs{position:absolute}" +
      ".mg-stage{position:relative;flex:1 1 auto;min-height:0}" +
      ".mg-cv{position:absolute;left:0;top:0;display:block}" +
      ".mg-pause{position:absolute;top:8px;right:calc(10px + env(safe-area-inset-right,0px));width:44px;height:44px;border-radius:50%;border:0;background:rgba(15,22,40,.55);color:#fff;display:grid;place-items:center;z-index:3}" +
      ".mg-ctl{flex:0 0 auto;display:flex;justify-content:space-between;align-items:center;padding:12px calc(18px + env(safe-area-inset-right,0px)) calc(14px + env(safe-area-inset-bottom,0px)) calc(18px + env(safe-area-inset-left,0px));background:#0f1628}" +
      ".mg-land .mg-ctl{position:absolute;left:0;right:0;bottom:0;background:transparent;pointer-events:none;padding-bottom:calc(10px + env(safe-area-inset-bottom,0px))}" +
      ".mg-land .mg-ctl button{pointer-events:auto}" +
      ".mg-dpad{display:flex;gap:clamp(6px,2vw,14px)}" +
      ".mg-act{display:flex;align-items:center;gap:clamp(6px,2vw,14px)}" +
      ".mg-b.skill{position:relative;overflow:hidden;width:clamp(50px,15vw,72px);height:clamp(50px,15vw,72px);background:rgba(124,77,214,.72);border-color:rgba(255,255,255,.8);font-weight:800;font-size:12px;color:#fff;--cd:0}" +
      ".mg-b.skill:after{content:'';position:absolute;left:0;right:0;bottom:0;height:calc(var(--cd) * 100%);background:rgba(0,0,0,.55);pointer-events:none}" +
      ".mg-b.skill span{position:relative;z-index:1;white-space:nowrap;font-size:clamp(9px,2.9vw,12px)}" +
      ".mg-b.skill.on{background:rgba(170,120,255,.95);box-shadow:0 0 0 3px rgba(255,255,255,.7)}" +
      ".mg-b{width:clamp(48px,15vw,68px);height:clamp(48px,15vw,68px);border-radius:50%;border:2px solid rgba(255,255,255,.55);background:rgba(255,255,255,.22);color:#fff;display:grid;place-items:center;touch-action:none;-webkit-tap-highlight-color:transparent}" +
      ".mg-b.on{background:rgba(255,255,255,.5)}" +
      ".mg-b.jump{width:clamp(64px,22vw,92px);height:clamp(64px,22vw,92px);background:rgba(34,80,216,.7);border-color:rgba(255,255,255,.8);font-weight:800;font-size:13px;gap:2px}" +
      ".mg-b.jump.on{background:rgba(75,120,238,.95)}" +
      ".mg-b.hip{width:clamp(44px,14vw,60px);height:clamp(44px,14vw,60px);background:rgba(214,84,56,.74);border-color:rgba(255,255,255,.8);font-weight:800;font-size:9px;gap:0;line-height:1.1}" +
      ".mg-b.hip.on{background:rgba(245,130,100,.95)}" +
      ".mg-b.hip svg{width:22px;height:22px}" +
      ".mg-b svg{display:block}" +
      ".mg-ov{position:absolute;inset:0;z-index:5;display:grid;place-items:center;background:rgba(10,16,32,.55);padding:20px}" +
      ".mg-card{background:#fff;color:#16213b;border-radius:20px;padding:22px 20px;width:min(340px,100%);text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.35)}" +
      ".mg-card h2{margin:0 0 6px;font-size:24px}" +
      ".mg-card p{margin:0 0 14px;color:#56607a;line-height:1.7;font-size:15px}" +
      ".mg-card button{display:block;width:100%;margin-top:8px;padding:13px;border-radius:14px;border:1px solid #d5dbea;background:#fff;color:#16213b;font-size:16px;font-weight:700}" +
      ".mg-card button.pri{background:#2250d8;border-color:#2250d8;color:#fff}";
    document.head.appendChild(st);
  }

  var svgArrow = function (d) {
    return '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  };

  function play(parent, stage, opts) {
    opts = opts || {};
    var v = validate(stage);
    if (!v.ok) throw new Error(v.errors[0]);
    injectCss();

    var theme = THEMES[stage.theme] || THEMES.day;
    var W = String(stage.rows[0]).length;
    var hero = opts.hero || null, heroImg = null, heroOk = false, heroCol = hero && hero.color || "#2250d8";
    if (hero && hero.img) {
      heroImg = new Image();
      heroImg.onload = function () { heroOk = true; };
      heroImg.onerror = function () { heroImg = null; };
      heroImg.src = hero.img;
    }
    var enemyDefs = stage.enemies && typeof stage.enemies === "object" ? stage.enemies : {}, enemyImgs = {};
    Object.keys(enemyDefs).forEach(function (dg) {
      var df = enemyDefs[dg];
      if (df && df.img) {
        var im = new Image();
        im.onerror = function () { delete enemyImgs[dg]; };
        im.src = opts.imgUrl ? opts.imgUrl(df.img) : df.img;
        enemyImgs[dg] = im;
      }
    });
    var maxLives = clamp(Math.round(opts.lives || 3), 1, 9);
    var spdLv = clamp(Math.round(hero && hero.speed || 5), 1, 9), jmpLv = clamp(Math.round(hero && hero.jump || 5), 1, JUMP_MAX);
    var sMul = 0.7 + 0.06 * spdLv, jVel = jumpVel(jmpLv), jMul = jVel / 9.6;
    var ab = hero && hero.ability && typeof hero.ability === "object" ? hero.ability : {}, abType = ab.type || "";
    var gSec = clamp(ab.sec || 5, 1, 15), gCd = clamp(ab.cd || 12, gSec, 60), hEvery = clamp(Math.round(ab.every || 10), 1, 100), mRad = clamp(ab.radius || 2.5, 1, 5) * TS;
    var GRAV = 0.55, MAXFALL = 11, RUNMAX = 2.7 * sMul, ACC = sMul, JUMP = -jVel, STOMP = -6.8, CUT = -3.2;

    var root = document.createElement("div");
    root.className = "mg-root" + (opts.fixed === false ? " mg-abs" : "");
    root.style.background = theme.sky[0];
    root.innerHTML =
      '<div class="mg-stage"><canvas class="mg-cv"></canvas>' +
      '<button class="mg-pause" aria-label="ポーズ"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button></div>' +
      '<div class="mg-ctl"><div class="mg-dpad">' +
      '<button class="mg-b" data-k="left" aria-label="左へ">' + svgArrow("M15 5l-7 7 7 7") + '</button>' +
      '<button class="mg-b" data-k="right" aria-label="右へ">' + svgArrow("M9 5l7 7-7 7") + '</button></div>' +
      '<div class="mg-act">' + (abType === "ghost" ? '<button class="mg-b skill" data-k="skill" aria-label="とくぎ"><span class="sk-t">' + (hero && hero.skillLabel || "とうめい") + '</span></button>' : "") +
      '<button class="mg-b hip" data-k="hip" aria-label="ヒップドロップ">' + svgArrow("M6 7l6 6 6-6M6 14l6 6 6-6") + '<span>ドロップ</span></button>' +
      '<button class="mg-b jump" data-k="jump" aria-label="ジャンプ">' + svgArrow("M6 14l6-6 6 6") + '<span>ジャンプ</span></button></div></div>';
    parent.appendChild(root);
    var stageEl = root.querySelector(".mg-stage"), cv = root.querySelector(".mg-cv"), ctx = cv.getContext("2d");

    var inp = { left: false, right: false, jump: false, jp: false, skill: false, sk: false, hip: false, hp: false };
    var shake = 0;
    var ghostT = 0, abCd = 0, skillBtn = root.querySelector(".mg-b.skill"), skillTxt = skillBtn && skillBtn.querySelector(".sk-t");
    var S = {};            // 外から見える状態
    var grid, enemies, fx, cam, p, frames, coins, totalCoins, lives, deaths, state, deadT, clearT, result, startPt, paused = false;
    var scale = 1, viewW = 400, viewH = ROWS * 32, dpr = 1;
    var raf = 0, last = 0, acc = 0, destroyed = false, overlay = null;

    function build() {
      grid = stage.rows.map(function (r) { return String(r).split(""); });
      enemies = []; fx = []; coins = 0; totalCoins = 0; frames = 0;
      for (var y = 0; y < ROWS; y++) for (var x = 0; x < W; x++) {
        var c = grid[y][x];
        if (c === "S") { startPt = { x: x * TS + (TS - 24) / 2, y: y * TS + TS - 28 }; grid[y][x] = "."; }
        else if (c === "e" || (c >= "1" && c <= "8")) {
          var edf = c === "e" ? null : enemyDefs[c], esp = clamp(Math.round(edf && edf.speed || 5), 1, 9);
          enemies.push({ x: x * TS + 3, y: y * TS + TS - 22, w: 26, h: 22, vx: -0.8 * (0.6 + 0.08 * esp), vy: 0, dead: 0, ground: false, ch: c === "e" ? "" : c });
          grid[y][x] = ".";
        }
        else if (c === "o" || c === "?") totalCoins++;
      }
      p = { x: startPt.x, y: startPt.y, w: 24, h: 28, vx: 0, vy: 0, ground: false, face: 1, coyote: 0, jbuf: 0, jumping: false, hip: 0, hipT: 0, wallDir: 0, wallCo: 0, lastKick: 0, wallLock: 0 };
      inp.hp = false; inp.sk = false;
      state = "play"; deadT = 0; clearT = 0; ghostT = 0; abCd = 0;
      cam = { x: clamp(p.x - viewW * 0.3, 0, Math.max(0, W * TS - viewW)), y: Math.min(0, ROWS * TS - viewH) };
    }

    function tile(tx, ty) {
      if (tx < 0 || tx >= W) return "#";
      if (ty < 0 || ty >= ROWS) return ".";
      return grid[ty][tx];
    }

    function resolveX(b) {
      var l = Math.floor(b.x / TS), r = Math.floor((b.x + b.w - 1) / TS), t = Math.floor(b.y / TS), bt = Math.floor((b.y + b.h - 1) / TS), hit = false;
      for (var ty = t; ty <= bt; ty++) for (var tx = l; tx <= r; tx++) {
        if (solid(tile(tx, ty))) {
          if (b.vx > 0) b.x = tx * TS - b.w; else if (b.vx < 0) b.x = (tx + 1) * TS;
          hit = true; l = Math.floor(b.x / TS); r = Math.floor((b.x + b.w - 1) / TS);
        }
      }
      return hit;
    }
    function resolveY(b, isPlayer) {
      var l = Math.floor(b.x / TS), r = Math.floor((b.x + b.w - 1) / TS), t = Math.floor(b.y / TS), bt = Math.floor((b.y + b.h - 1) / TS), heads = [];
      for (var ty = t; ty <= bt; ty++) for (var tx = l; tx <= r; tx++) {
        if (solid(tile(tx, ty))) {
          if (b.vy > 0) { b.y = ty * TS - b.h; b.vy = 0; b.ground = true; if (isPlayer) b.jumping = false; }
          else if (b.vy < 0) { b.y = (ty + 1) * TS; b.vy = 0; heads.push([tx, ty]); }
        }
      }
      if (isPlayer && heads.length) {
        var cx = (b.x + b.w / 2) / TS, best = heads[0], bd = 99;
        heads.forEach(function (h) { var d = Math.abs(h[0] + 0.5 - cx); if (d < bd) { bd = d; best = h; } });
        bump(best[0], best[1]);
      }
    }
    function bump(tx, ty) {
      fx.push({ k: "bump", x: tx, y: ty, t: 0 });
      if (grid[ty][tx] === "?") {
        grid[ty][tx] = "x"; gainCoin(tx * TS + TS / 2, ty * TS - 4);
      }
    }

    function gainCoin(x, y) {
      coins++; fx.push({ k: "coin", x: x, y: y, t: 0 });
      if (abType === "coin_heal" && coins % hEvery === 0 && lives < maxLives) { lives++; fx.push({ k: "heal", x: p.x + p.w / 2, y: p.y, t: 0 }); }
    }
    function useAbility() {
      if (state !== "play" || abType !== "ghost" || abCd > 0) return;
      ghostT = Math.round(gSec * 60); abCd = Math.round(gCd * 60);
      fx.push({ k: "pop", x: p.x + p.w / 2, y: p.y + p.h / 2 - 8, t: 0 });
    }

    function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

    function die() {
      if (state !== "play") return;
      deaths++; lives--; state = "dead"; deadT = 70; p.vy = -8; p.vx = 0;
      if (opts.onMiss) opts.onMiss({ lives: lives });
    }
    function clear() {
      if (state !== "play") return;
      state = "clear"; clearT = 0; p.vx = 0;
      result = { time: frames / 60, coins: coins, total: totalCoins, deaths: deaths, lives: lives };
    }

    function wallDir() {
      var t1 = Math.floor((p.y + 4) / TS), t2 = Math.floor((p.y + p.h - 4) / TS), lx = Math.floor((p.x - 1) / TS), rx = Math.floor((p.x + p.w) / TS);
      if (solid(tile(lx, t1)) || solid(tile(lx, t2))) return -1;
      if (solid(tile(rx, t1)) || solid(tile(rx, t2))) return 1;
      return 0;
    }
    function hipImpact() {
      p.hip = 0; shake = 10;
      fx.push({ k: "quake", x: p.x + p.w / 2, y: p.y + p.h, t: 0 });
      enemies.forEach(function (e) {
        if (e.dead) return;
        var dx = Math.abs(e.x + e.w / 2 - (p.x + p.w / 2));
        if (dx <= TS * 2 && Math.abs(e.y + e.h - (p.y + p.h)) <= 24) { e.dead = 22; fx.push({ k: "pop", x: e.x + e.w / 2, y: e.y, t: 0 }); }
      });
    }

    function stepPlayer() {
      if (ghostT > 0) ghostT--;
      if (abCd > 0) abCd--;
      if (inp.sk) { inp.sk = false; useAbility(); }
      if (inp.hp) { inp.hp = false; if (!p.ground && !p.hip && state === "play") { p.hip = 1; p.hipT = 10; p.vx = 0; p.vy = 0; p.jumping = false; } }
      if (p.hip === 1) { p.hipT--; if (p.hipT <= 0) { p.hip = 2; p.vy = 14; } }
      var L = inp.left, R = inp.right;
      var ax = (p.ground ? 0.34 : 0.24) * ACC;
      if (p.hip) { p.vx = 0; }
      else if (p.wallLock > 0) { p.wallLock--; }
      else if (L && !R) { p.vx -= ax; p.face = -1; }
      else if (R && !L) { p.vx += ax; p.face = 1; }
      else { var f = p.ground ? 0.32 : 0.08; p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f; }
      var vlim = p.wallLock > 0 ? 4.6 * sMul : RUNMAX;
      p.vx = clamp(p.vx, -vlim, vlim);

      if (inp.jp) { p.jbuf = 7; inp.jp = false; }
      if (p.jbuf > 0) p.jbuf--;
      if (p.hip) p.jbuf = 0;
      if (p.ground) { p.coyote = 7; p.air2 = false; p.lastKick = 0; } else if (p.coyote > 0) p.coyote--;
      var wd = !p.ground && !p.hip ? wallDir() : 0;
      if (wd) { p.wallDir = wd; p.wallCo = 6; } else if (p.wallCo > 0) p.wallCo--;
      if (p.jbuf > 0 && p.coyote > 0) { p.vy = JUMP; p.ground = false; p.coyote = 0; p.jbuf = 0; p.jumping = true; }
      else if (p.jbuf > 0 && !p.ground && p.wallCo > 0 && p.wallDir !== p.lastKick) {
        p.vy = JUMP * 0.95; p.vx = -p.wallDir * 4.4 * sMul; p.face = -p.wallDir; p.wallLock = 10; p.lastKick = p.wallDir;
        p.jbuf = 0; p.wallCo = 0; p.jumping = true; p.air2 = false;
        fx.push({ k: "pop", x: p.x + (p.wallDir > 0 ? p.w : 0), y: p.y + p.h / 2 - 6, t: 0 });
      }
      else if (p.jbuf > 0 && abType === "double_jump" && !p.ground && !p.air2) { p.vy = JUMP * 0.92; p.air2 = true; p.jbuf = 0; p.jumping = true; fx.push({ k: "pop", x: p.x + p.w / 2, y: p.y + p.h, t: 0 }); }
      if (!inp.jump && p.jumping && p.vy < CUT) p.vy = CUT;
      p.vy = Math.min(p.vy + GRAV, MAXFALL);
      if (p.hip === 1) p.vy = 0; else if (p.hip === 2) p.vy = Math.max(p.vy, 14);
      if (wd && !p.hip && p.vy > 2.2 && ((wd < 0 && L) || (wd > 0 && R))) p.vy = 2.2;

      p.x += p.vx; resolveX(p);
      p.ground = false;
      p.y += p.vy; resolveY(p, true);
      if (p.vy < 0) p.ground = false;
      if (p.hip === 2 && p.ground) hipImpact();
      if (p.x < 0) p.x = 0;
      if (p.x > W * TS - p.w) p.x = W * TS - p.w;
      if (p.y > ROWS * TS + 40) { die(); return; }

      // コインを引き寄せる
      if (abType === "magnet") {
        var pcx = p.x + p.w / 2, pcy = p.y + p.h / 2, rr2 = Math.ceil(mRad / TS) + 1, tx0 = Math.floor(pcx / TS) - rr2, ty0 = Math.floor(pcy / TS) - rr2;
        for (var my = ty0; my <= ty0 + 2 * rr2; my++) for (var mx = tx0; mx <= tx0 + 2 * rr2; mx++) {
          if (tile(mx, my) === "o") {
            var ddx = mx * TS + TS / 2 - pcx, ddy = my * TS + TS / 2 - pcy;
            if (ddx * ddx + ddy * ddy <= mRad * mRad) { grid[my][mx] = "."; gainCoin(mx * TS + TS / 2, my * TS + TS / 2); }
          }
        }
      }
      // ひろう・ふれる
      var l = Math.floor(p.x / TS), r = Math.floor((p.x + p.w - 1) / TS), t = Math.floor(p.y / TS), b = Math.floor((p.y + p.h - 1) / TS);
      for (var ty = t; ty <= b; ty++) for (var tx = l; tx <= r; tx++) {
        var c = tile(tx, ty);
        if (c === "o") { grid[ty][tx] = "."; gainCoin(tx * TS + TS / 2, ty * TS + TS / 2); }
        else if (c === "^") {
          var sp = { x: tx * TS + 5, y: ty * TS + 16, w: TS - 10, h: TS - 16 };
          if (ghostT <= 0 && overlap({ x: p.x + 3, y: p.y + 3, w: p.w - 6, h: p.h - 3 }, sp)) { die(); return; }
        }
        else if (c === "G") { clear(); return; }
      }
    }

    function stepEnemies() {
      for (var i = enemies.length - 1; i >= 0; i--) {
        var e = enemies[i];
        if (e.dead) { e.dead--; if (e.dead <= 0) enemies.splice(i, 1); continue; }
        e.vy = Math.min(e.vy + GRAV, MAXFALL);
        e.x += e.vx;
        if (resolveX(e)) e.vx = -e.vx;
        else if (e.ground) {
          var fxp = e.vx > 0 ? e.x + e.w + 1 : e.x - 1;
          if (!solid(tile(Math.floor(fxp / TS), Math.floor((e.y + e.h + 1) / TS)))) e.vx = -e.vx;
        }
        e.ground = false;
        e.y += e.vy; resolveY(e, false);
        if (e.y > ROWS * TS + 100) { enemies.splice(i, 1); continue; }
        if (state === "play" && ghostT <= 0 && overlap(p, e)) {
          if (p.vy > 0.5 && (p.y + p.h - e.y) <= (p.hip === 2 ? 34 : 14)) {
            e.dead = 22; if (p.hip === 2) { hipImpact(); p.vy = -5.5; } else p.vy = inp.jump ? -9 : STOMP; p.jumping = true;
            fx.push({ k: "pop", x: e.x + e.w / 2, y: e.y, t: 0 });
          } else die();
        }
      }
    }

    function step() {
      if (paused || destroyed) return;
      if (state === "play") {
        frames++;
        stepPlayer();
        if (state === "play") stepEnemies();
      } else if (state === "dead") {
        p.vy = Math.min(p.vy + GRAV, MAXFALL); p.y += p.vy;
        if (--deadT <= 0) { if (lives <= 0) { state = "over"; showOver(); } else build(); }
      } else if (state === "clear") {
        clearT++;
        if (clearT === 45) showClear();
      }
      for (var i = fx.length - 1; i >= 0; i--) { fx[i].t++; if (fx[i].t > 30) fx.splice(i, 1); }
      var target = clamp(p.x + p.w / 2 - viewW * 0.4, 0, Math.max(0, W * TS - viewW));
      cam.x += (target - cam.x) * 0.18;
      if (Math.abs(target - cam.x) < 0.2) cam.x = target;
      var baseY = Math.min(0, ROWS * TS - viewH), tgtY = Math.min(baseY, p.y - 60);
      cam.y += (tgtY - cam.y) * (tgtY < cam.y ? 0.4 : 0.14);
      if (Math.abs(tgtY - cam.y) < 0.2) cam.y = tgtY;
      if (shake > 0) shake--;
    }

    /* ---------- 描く ---------- */
    function fmt(sec) { sec = Math.floor(sec); return String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0"); }

    function draw() {
      var H = ROWS * TS, y0 = Math.max(0, viewH - H);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      var g = ctx.createLinearGradient(0, 0, 0, viewH); g.addColorStop(0, theme.sky[0]); g.addColorStop(1, theme.sky[1]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, viewW + 2, viewH + 2);
      // 雲
      ctx.fillStyle = theme.cloud;
      for (var i = 0; i < 8; i++) {
        var cx = ((i * 190 - cam.x * 0.35) % (viewW + 260) + (viewW + 260)) % (viewW + 260) - 100, cy = 30 + (i * 53) % 90 + y0 * 0.45;
        ctx.globalAlpha = 0.85;
        ctx.beginPath(); dot(ctx, cx, cy, 16); dot(ctx, cx + 18, cy + 4, 20); dot(ctx, cx + 40, cy, 15); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(shake > 0 ? (Math.random() - 0.5) * shake * 0.7 : 0, -cam.y + (shake > 0 ? (Math.random() - 0.5) * shake * 0.7 : 0));
      // 丘
      [[theme.hill2, 0.25, 90, 150], [theme.hill, 0.5, 60, 110]].forEach(function (h) {
        ctx.fillStyle = h[0]; ctx.beginPath(); ctx.moveTo(0, H);
        for (var x = 0; x <= viewW + 20; x += 20) ctx.lineTo(x, H - 70 - h[2] * 0.4 - Math.sin((x + cam.x * h[1]) / h[3] * 3) * 22);
        ctx.lineTo(viewW + 20, H); ctx.closePath(); ctx.fill();
      });
      // タイル
      ctx.save(); ctx.translate(-Math.round(cam.x), 0);
      var x0 = Math.floor(cam.x / TS), x1 = Math.min(W - 1, x0 + Math.ceil(viewW / TS) + 1);
      var bumpOf = function (tx, ty) { for (var q = 0; q < fx.length; q++) if (fx[q].k === "bump" && fx[q].x === tx && fx[q].y === ty) return fx[q].t; return -1; };
      for (var ty = 0; ty < ROWS; ty++) for (var tx = x0; tx <= x1; tx++) {
        var ch = grid[ty][tx];
        if (ch === ".") continue;
        var yo = 0, bt = bumpOf(tx, ty);
        if (bt >= 0) yo = -Math.sin(bt / 30 * Math.PI) * 7;
        drawTile(ctx, ch, tx * TS, ty * TS + yo, TS, theme, { top: !solid(tile(tx, ty - 1)), t: frames, ph: tx, flag: !(ch === "G" && tile(tx, ty - 1) === "G") });
      }
      // てき
      enemies.forEach(function (e) { drawEnemy(ctx, e.x, e.y, e.w, e.h, frames + e.x, e.dead > 0, e.ch && enemyImgs[e.ch], e.vx > 0 ? 1 : -1); });
      // 主人公
      if (state === "dead" || state === "clear" || state === "play" || state === "over") {
        var py = p.y;
        if (state === "dead") { ctx.globalAlpha = 0.95; }
        else if (ghostT > 0) ctx.globalAlpha = ghostT < 60 && Math.floor(ghostT / 6) % 2 ? 0.7 : 0.3;
        if (abType === "magnet" && state === "play") { ctx.save(); ctx.globalAlpha = 0.13; ctx.fillStyle = "#f5b800"; ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, mRad, 0, 7); ctx.fill(); ctx.restore(); }
        var rot = p.hip === 1 ? (10 - p.hipT) / 10 * Math.PI * 2 : 0;
        if (rot) { ctx.save(); ctx.translate(p.x + p.w / 2, py + p.h / 2); ctx.rotate(rot * p.face); ctx.translate(-(p.x + p.w / 2), -(py + p.h / 2)); }
        if (heroImg && heroOk && heroImg.naturalWidth) {
          var ih = 44, iw = Math.min(56, ih * heroImg.naturalWidth / heroImg.naturalHeight);
          var run2 = p.ground && Math.abs(p.vx) > 0.3 ? Math.sin(frames / 2.5) * 1.6 : 0;
          ctx.save(); ctx.translate(p.x + p.w / 2, py + p.h + 2 + (run2 > 0 ? -run2 : 0)); if (p.face < 0) ctx.scale(-1, 1);
          ctx.drawImage(heroImg, -iw / 2, -ih, iw, ih); ctx.restore();
        } else drawHero(ctx, p.x, py, p.w, p.h, p.face, frames, p.ground, p.vx, heroCol);
        if (rot) ctx.restore();
        ctx.globalAlpha = 1;
      }
      // コインのとびだし・つぶれた煙
      fx.forEach(function (f) {
        if (f.k === "coin") { ctx.fillStyle = "rgba(245,184,0," + (1 - f.t / 30) + ")"; ctx.beginPath(); ctx.arc(f.x, f.y - f.t * 1.4, 7, 0, 7); ctx.fill(); }
        else if (f.k === "heal") { ctx.fillStyle = "rgba(46,204,113," + (1 - f.t / 30) + ")"; ctx.font = "800 14px system-ui,-apple-system,sans-serif"; ctx.textAlign = "center"; ctx.fillText("HP +1", f.x, f.y - 8 - f.t * 1.2); }
        else if (f.k === "quake") { ctx.strokeStyle = "rgba(255,255,255," + (1 - f.t / 30) + ")"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x - 6 - f.t * 2, f.y); ctx.lineTo(f.x - 20 - f.t * 3.5, f.y); ctx.moveTo(f.x + 6 + f.t * 2, f.y); ctx.lineTo(f.x + 20 + f.t * 3.5, f.y); ctx.stroke(); }
        else if (f.k === "pop") { ctx.strokeStyle = "rgba(255,255,255," + (1 - f.t / 30) + ")"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y + 8, 4 + f.t * 0.7, 0, 7); ctx.stroke(); }
      });
      ctx.restore();
      ctx.restore();
      // HUD
      ctx.fillStyle = theme.hud; ctx.font = "800 15px system-ui,-apple-system,sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
      ctx.fillStyle = "#f5b800"; ctx.beginPath(); ctx.arc(20, 24, 8, 0, 7); ctx.fill();
      ctx.fillStyle = theme.hud; ctx.fillText(coins + " / " + totalCoins, 34, 25);
      for (var h = 0; h < maxLives; h++) {
        ctx.globalAlpha = h < lives ? 1 : 0.25;
        ctx.fillStyle = heroCol; ctx.beginPath(); ctx.arc(20 + h * 20, 50, 7, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = theme.hud; ctx.textAlign = "center"; ctx.fillText(fmt(frames / 60), Math.min(viewW / 2, viewW - 110), 25);
      if (skillBtn) {
        skillBtn.style.setProperty("--cd", abCd > 0 ? (abCd / (gCd * 60)).toFixed(3) : "0");
        skillBtn.classList.toggle("on", ghostT > 0);
        var tx2 = ghostT > 0 ? Math.ceil(ghostT / 60) + "秒" : abCd > 0 ? Math.ceil(abCd / 60) : (hero && hero.skillLabel || "とうめい");
        if (skillTxt && skillTxt.textContent !== String(tx2)) skillTxt.textContent = tx2;
      }
    }

    /* ---------- 画面の大きさ ---------- */
    function layout() {
      var rb = root.getBoundingClientRect();
      var land = rb.width > rb.height * 1.1;
      root.classList.toggle("mg-land", land);
      var ar = stageEl.getBoundingClientRect(), aw = Math.max(1, ar.width), ah = Math.max(1, ar.height);
      scale = Math.min(ah / (ROWS * TS), aw / (10 * TS));
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      viewW = aw / scale; viewH = ah / scale;
      var cw = Math.round(aw), ch = Math.round(ah);
      cv.style.width = cw + "px"; cv.style.height = ch + "px";
      cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
      if (cam && p) { cam.x = clamp(cam.x, 0, Math.max(0, W * TS - viewW)); cam.y = Math.min(cam.y, Math.min(0, ROWS * TS - viewH)); }
    }

    /* ---------- 画面の上にのせるもの ---------- */
    function closeOverlay() { if (overlay) { overlay.remove(); overlay = null; } }
    function showCard(html) {
      closeOverlay();
      overlay = document.createElement("div"); overlay.className = "mg-ov";
      overlay.innerHTML = '<div class="mg-card">' + html + "</div>";
      stageEl.appendChild(overlay);
      return overlay;
    }
    function bindBtns(ov, map) {
      Object.keys(map).forEach(function (k) {
        var b = ov.querySelector('[data-a="' + k + '"]'); if (b) b.onclick = map[k];
      });
    }
    function exit() { api.destroy(); opts.onExit && opts.onExit(); }
    function retry() { lives = maxLives; deaths = 0; closeOverlay(); build(); paused = false; }

    function showClear() {
      var r = result, best = opts.best;
      var ov = showCard(
        "<h2>ステージクリア!</h2><p>タイム " + fmt(r.time) + (best && best.time != null ? "(これまでのベスト " + fmt(best.time) + ")" : "") +
        "<br>コイン " + r.coins + " / " + r.total + "<br>ミス " + r.deaths + "回</p>" +
        (opts.hasNext ? '<button class="pri" data-a="next">つぎのステージへ</button>' : "") +
        '<button data-a="again"' + (opts.hasNext ? "" : ' class="pri"') + '>もう一度あそぶ</button><button data-a="back">もどる</button>');
      opts.onClear && opts.onClear(r);
      bindBtns(ov, {
        next: function () { api.destroy(); opts.onNext && opts.onNext(); },
        again: retry,
        back: exit
      });
    }
    function showOver() {
      var ov = showCard('<h2>ゲームオーバー</h2><p>ミスが' + maxLives + '回になりました。もう一度、ちょうせんしよう。</p><button class="pri" data-a="again">もう一度あそぶ</button><button data-a="back">もどる</button>');
      opts.onOver && opts.onOver({ deaths: deaths });
      bindBtns(ov, { again: retry, back: exit });
    }
    function doPause() {
      if (paused || state === "clear" || state === "over") return;
      paused = true;
      var ov = showCard('<h2>ポーズ</h2><p>ひと休みしますか?</p><button class="pri" data-a="go">つづける</button><button data-a="back">やめて、もどる</button>');
      bindBtns(ov, { go: doResume, back: exit });
    }
    function doResume() { if (!paused) return; paused = false; closeOverlay(); last = 0; }

    /* ---------- 入力 ---------- */
    var keymap = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", ArrowUp: "jump", ArrowDown: "hip", s: "hip", S: "hip", w: "jump", W: "jump", " ": "jump", z: "jump", Z: "jump", k: "jump", K: "jump", x: "skill", X: "skill", e: "skill", E: "skill", Shift: "skill" };
    function setKey(k, down) { if (k === "jump") { if (down && !inp.jump) inp.jp = true; inp.jump = down; } else if (k === "skill") { if (down && !inp.skill) inp.sk = true; inp.skill = down; } else if (k === "hip") { if (down && !inp.hip) inp.hp = true; inp.hip = down; } else inp[k] = down; }
    function onKey(e, down) {
      var k = keymap[e.key];
      if (k) { e.preventDefault(); setKey(k, down); }
      else if (down && (e.key === "p" || e.key === "P" || e.key === "Escape")) { e.preventDefault(); paused ? doResume() : doPause(); }
    }
    var kd = function (e) { onKey(e, true); }, ku = function (e) { onKey(e, false); };
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);

    var btns = [].slice.call(root.querySelectorAll(".mg-b"));
    btns.forEach(function (b) {
      var k = b.dataset.k;
      b.addEventListener("pointerdown", function (e) { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { } setKey(k, true); b.classList.add("on"); });
      var up = function () { setKey(k, false); b.classList.remove("on"); };
      b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up); b.addEventListener("lostpointercapture", up);
      b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    });
    root.querySelector(".mg-pause").addEventListener("click", doPause);
    root.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    var onResize = function () { layout(); draw(); };
    window.addEventListener("resize", onResize);
    var onVis = function () { if (document.hidden) doPause(); };
    document.addEventListener("visibilitychange", onVis);

    /* ---------- ループ ---------- */
    function loop(ts) {
      if (destroyed) return;
      raf = requestAnimationFrame(loop);
      if (!last) last = ts;
      acc += Math.min(100, ts - last); last = ts;
      while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
      draw();
    }

    lives = maxLives; deaths = 0;
    layout(); build();
    draw();
    if (!opts.manual) raf = requestAnimationFrame(loop);

    var api = {
      destroy: function () {
        if (destroyed) return; destroyed = true;
        cancelAnimationFrame(raf);
        window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku);
        window.removeEventListener("resize", onResize); document.removeEventListener("visibilitychange", onVis);
        root.remove();
      },
      pause: doPause, resume: doResume,
      // テスト用
      step: function (n) { for (var i = 0; i < (n || 1); i++) step(); draw(); },
      input: function (o) { Object.keys(o).forEach(function (k) { setKey(k, !!o[k]); }); },
      get state() { return { player: p, enemies: enemies, coins: coins, total: totalCoins, lives: lives, deaths: deaths, state: state, frames: frames, cam: cam.x, grid: grid, paused: paused, viewW: viewW, scale: scale, result: result, maxLives: maxLives, ghost: ghostT > 0, ghostT: ghostT, abCd: abCd, sMul: sMul, jMul: jMul, ability: abType, hasSkillBtn: !!skillBtn, hip: p.hip, wallLock: p.wallLock, camY: cam.y, viewH: viewH, jVel: jVel }; }
    };
    return api;
  }

  window.ManabiGame = { JUMP_MAX: JUMP_MAX, jumpVel: jumpVel, ABILITIES: ABILITIES, abilityText: abilityText, STAT_MAX: 9, TS: TS, ROWS: ROWS, MINW: MINW, MAXW: MAXW, TILES: TILES, THEMES: THEMES, validate: validate, sample: sample, drawTile: drawTile, play: play };
})();
