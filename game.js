/* まなびノート ゲーム(横スクロールアクション)
   アプリ(index.html)と管理者サイト(admin.html)で共有します。
   画像は使わず、すべて図形で描きます。 */
(function () {
  "use strict";

  var TS = 32, ROWS = 12, MAXROWS = 32, MINW = 16, MAXW = 300, JUMP_MAX = 40;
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
    { c: "b", n: "コイン入りブロック" },
    { c: "R", n: "岩ブロック(どうくつ)" },
    { c: "?", n: "はてなブロック" },
    { c: "o", n: "コイン" },
    { c: "^", n: "トゲ" },
    { c: "e", n: "てき" },
    { c: "f", n: "とぶてき" },
    { c: "h", n: "はねるてき" },
    { c: "S", n: "スタート" },
    { c: "F", n: "中間ポイントの旗" },
    { c: "P", n: "ワープ土管" },
    { c: "G", n: "ゴール" }
  ];
  var VALID = ".#Bb?oxx^eSGFfhPR12345678";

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
    { t: "magnet", n: "コインを引き寄せる" },
    { t: "invincible", n: "無敵(ボタン)" },
    { t: "slow", n: "遅延(ボタンで、まわりのてきを遅くする)" },
    { t: "dash", n: "ダッシュ(減速しないと、速度ゲージがたまる)" },
    { t: "approach", n: "接近(ボタンで前へ素早く進む)" },
    { t: "hip_wave", n: "ヒップドロップの衝撃波(横のてきもたおす)" },
    { t: "grenade", n: "手りゅう弾(ボタンで前に転がす)" },
    { t: "sleep", n: "睡眠(ボタンで、まわりのてきをねむらせる)" }
  ];
  function abilityText(ab) {
    if (!ab || !ab.type) return "なし";
    if (ab.type === "coin_heal") return "コインを" + (ab.every || 10) + "枚ひろうごとに、HPが1回復する";
    if (ab.type === "ghost") return "ボタンで" + (ab.sec || 5) + "秒間、透明になる(てきやトゲのダメージを受けない)。つぎに使えるまで" + (ab.cd || 12) + "秒";
    if (ab.type === "double_jump") return "空中で、もう1回ジャンプできる";
    if (ab.type === "magnet") return "近くのコインを、自動でひろう";
    if (ab.type === "invincible") return "ボタンで" + (ab.sec || 3) + "秒間、半透明になって、てきをすり抜けられる。つぎに使えるまで" + (ab.cd || 12) + "秒";
    if (ab.type === "slow") return "ボタンで" + (ab.sec || 4) + "秒間、まわり" + (ab.radius || 4) + "マスのてきの速さが、" + (ab.pct || 50) + "%になる。つぎに使えるまで" + (ab.cd || 10) + "秒";
    if (ab.type === "dash") return "走って、速さが出ると、速度ゲージがたまりはじめる(減速しなければ、たまり続ける)。満タンで、速さが" + (ab.mul || 180) + "%。満タンまで" + (ab.fill || 3) + "秒";
    if (ab.type === "approach") return "ボタンで、進む向きに" + (ab.tiles || 3) + "マス、素早く進む(空中でも使える)。つぎに使えるまで" + (ab.cd || 4) + "秒";
    if (ab.type === "sleep") return "ボタンで、まわり" + (ab.radius || 4) + "マスのてきを、" + (ab.sec || 4) + "秒間、ねむらせる(ねむったてきは、うごかず、さわっても安全)。つぎに使えるまで" + (ab.cd || 10) + "秒";
    if (ab.type === "grenade") return "ボタンで、前に手りゅう弾を転がす(約" + (ab.dist || 5) + "マス進む)。" + (ab.fuse || 2) + "秒後に爆発して、まわり" + (ab.radius || 2) + "マスのてきをたおす。つぎに使えるまで" + (ab.cd || 6) + "秒";
    if (ab.type === "hip_wave") return "ヒップドロップで、横" + (ab.radius || 2) + "マスのてきも、たおせる";
    return "なし";
  }

  function solid(ch) { return ch === "#" || ch === "B" || ch === "b" || ch === "?" || ch === "x" || ch === "P" || ch === "R"; }
  function clamp(v, a, b) { return Math.min(Math.max(v, a), b); }

  // ワープ先の書き方: "x,y"(同じ空間) または "空間の番号:x,y"
  function parseWK(k) { var m = /^(?:(\d+):)?(\d+),(\d+)$/.exec(String(k || "")); return m ? { a: m[1] == null ? null : +m[1], x: +m[2], y: +m[3] } : null; }

  // ステージの形がただしいか調べる
  function validate(st) {
    var errs = [];
    if (!st || !Array.isArray(st.rows)) return { ok: false, errors: ["ステージのデータがありません"] };
    var areas = Array.isArray(st.areas) ? st.areas : [];
    if (areas.length > 6) errs.push("空間は、6つまでです");
    var s = 0, g = 0, bad = false, uneven = false;
    function chkRows(rows, isMain) {
      if (!Array.isArray(rows) || rows.length < ROWS || rows.length > MAXROWS) { errs.push("高さは" + ROWS + "〜" + MAXROWS + "段にしてください"); return; }
      var w = rows[0] ? String(rows[0]).length : 0;
      if (w < MINW || w > MAXW) errs.push("はばは" + MINW + "〜" + MAXW + "マスにしてください");
      rows.forEach(function (r) {
        r = String(r);
        if (r.length !== w) uneven = true;
        for (var i = 0; i < r.length; i++) {
          var c = r[i];
          if (VALID.indexOf(c) < 0) bad = true;
          if (c === "S") s += isMain ? 1 : 100;
          if (c === "G") g++;
        }
      });
    }
    chkRows(st.rows, true);
    areas.forEach(function (a) { chkRows(a && a.rows, false); });
    if (uneven) errs.push("各段のはばがそろっていません");
    if (bad) errs.push("使えない文字が入っています");
    if (s !== 1) errs.push("スタートは、メインの空間に、ちょうど1つ置いてください");
    if (g < 1) errs.push("ゴールを1つ以上置いてください");
    function rowsOf(i) { return i === 0 ? st.rows : (areas[i - 1] && areas[i - 1].rows); }
    function cell(i, x, y) { var r = rowsOf(i); return r && r[y] ? String(r[y])[x] : undefined; }
    function chkWarps(wm, ai) {
      if (!wm || typeof wm !== "object") return;
      Object.keys(wm).forEach(function (k) {
        var m = parseWK(k), wp = wm[k];
        if (!m || m.a != null || cell(ai, m.x, m.y) !== "P") { errs.push("ワープの設定が、土管のないマスについています"); return; }
        var d = wp && typeof wp.to === "string" ? parseWK(wp.to) : null;
        if (!d) { errs.push("ワープ先が正しくありません"); return; }
        if (!wp.stage) { var da = d.a == null ? ai : d.a; if (cell(da, d.x, d.y) !== "P") errs.push("ワープ先の土管が見つかりません"); }
      });
    }
    chkWarps(st.warps, 0);
    areas.forEach(function (a, i) { chkWarps(a && a.warps, i + 1); });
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

  function heartPath(ctx, x, y, s) {
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.6, y - s * 0.1, x - s * 0.9, y - s * 1.2, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.9, y - s * 1.2, x + s * 1.6, y - s * 0.1, x, y + s * 0.9);
    ctx.closePath();
  }
  function dot(ctx, x, y, r) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }

  function drawEnemy(ctx, x, y, w, h, t, squash, img, face, kind) {
    if (img && img.naturalWidth) {
      var ih = Math.max(h + 10, 30), iw = Math.min(56, ih * img.naturalWidth / img.naturalHeight);
      ctx.save(); ctx.translate(x + w / 2, y + h + 1);
      if (face > 0) ctx.scale(-1, 1);
      if (squash) ctx.scale(1, 0.3);
      ctx.drawImage(img, -iw / 2, -ih, iw, ih); ctx.restore();
      return;
    }
    ctx.save();
    var bc = kind === "fly" ? "#7a5cd6" : kind === "hop" ? "#3aa35a" : "#d94a4a", dc = kind === "fly" ? "#4b3699" : kind === "hop" ? "#1f6b36" : "#8f2a2a";
    if (squash) {
      ctx.fillStyle = bc; rr(ctx, x, y + h - 8, w, 8, 4); ctx.fill();
      ctx.restore(); return;
    }
    if (kind === "fly") {
      var fl = Math.sin(t / 3) * 5;
      ctx.fillStyle = "#fff"; ctx.strokeStyle = "#b9b0e8"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(x - 1, y + h * 0.3 - fl, 8, 4.5, -0.5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x + w + 1, y + h * 0.3 - fl, 8, 4.5, 0.5, 0, 7); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = bc; rr(ctx, x, y, w, h - 4, 10); ctx.fill();
    ctx.fillStyle = dc;
    var fo = Math.floor(t / 8) % 2 ? 2 : -2;
    rr(ctx, x + 2 + fo, y + h - 6, 8, 6, 3); ctx.fill();
    rr(ctx, x + w - 10 - fo, y + h - 6, 8, 6, 3); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); dot(ctx, x + w * 0.32, y + h * 0.36, 4.2); dot(ctx, x + w * 0.68, y + h * 0.36, 4.2); ctx.fill();
    ctx.fillStyle = "#222";
    ctx.beginPath(); dot(ctx, x + w * 0.32, y + h * 0.4, 1.9); dot(ctx, x + w * 0.68, y + h * 0.4, 1.9); ctx.fill();
    ctx.strokeStyle = dc; ctx.lineWidth = 1.6;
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
    } else if (ch === "B" || ch === "b") {
      ctx.fillStyle = "#e08a3c"; ctx.fillRect(0, 0, TS, TS);
      ctx.fillStyle = "#b3601f";
      ctx.fillRect(0, 10, TS, 2); ctx.fillRect(0, 21, TS, 2);
      ctx.fillRect(15, 0, 2, 10); ctx.fillRect(7, 12, 2, 9); ctx.fillRect(23, 12, 2, 9); ctx.fillRect(15, 23, 2, 9);
      ctx.strokeStyle = "#8c4a14"; ctx.lineWidth = 2; ctx.strokeRect(1, 1, TS - 2, TS - 2);
      if (ch === "b" && (o.eraser || o.edit)) {
        ctx.fillStyle = "#f5b800"; ctx.beginPath(); ctx.arc(TS - 9, 9, 5, 0, 7); ctx.fill();
        ctx.strokeStyle = "#8c4a14"; ctx.lineWidth = 1; ctx.stroke();
      }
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
    } else if (ch === "R") {
      ctx.fillStyle = "#4a4855"; ctx.fillRect(0, 0, TS, TS);
      [[[[0, 0], [15, 0], [11, 11], [0, 15]], "#6d6b7a"], [[[15, 0], [32, 0], [32, 13], [21, 9], [11, 11]], "#5b5967"], [[[0, 15], [11, 11], [21, 9], [32, 13], [32, 32], [0, 32]], "#4a4855"], [[[13, 32], [18, 21], [32, 25], [32, 32]], "#3d3b48"], [[[0, 20], [8, 18], [10, 32], [0, 32]], "#403e4b"]].forEach(function (f) {
        ctx.fillStyle = f[1]; ctx.beginPath(); f[0].forEach(function (q, i) { i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); ctx.fill();
      });
      ctx.strokeStyle = "#8e8c9c"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(13, 2); ctx.moveTo(17, 2); ctx.lineTo(29, 2); ctx.moveTo(2, 15); ctx.lineTo(10, 12); ctx.stroke();
      ctx.strokeStyle = "#2b2934"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(11, 11); ctx.lineTo(14, 19); ctx.lineTo(10, 26); ctx.moveTo(21, 9); ctx.lineTo(25, 17); ctx.lineTo(23, 22); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(6, 24, 3, 2); ctx.fillRect(24, 5, 3, 2);
      if (o.top) { ctx.fillStyle = "#5b9a55"; for (var mi = 0; mi < 6; mi++) { ctx.beginPath(); ctx.arc(3 + mi * 5.6 + (mi % 2) * 1.5, 2.5, 2.6 + (mi % 3) * 0.6, Math.PI, 0); ctx.fill(); } }
      ctx.strokeStyle = "#2b2934"; ctx.lineWidth = 2; ctx.strokeRect(1, 1, TS - 2, TS - 2);
    } else if (ch === "P") {
      var pg = ctx.createLinearGradient(0, 0, TS, 0); pg.addColorStop(0, "#1f9d4a"); pg.addColorStop(0.5, "#5ee08a"); pg.addColorStop(1, "#17803a");
      ctx.fillStyle = pg; ctx.fillRect(3, 9, TS - 6, TS - 9); ctx.fillRect(0, 0, TS, 11);
      ctx.strokeStyle = "#0f5f2a"; ctx.lineWidth = 2; ctx.strokeRect(1, 1, TS - 2, 9); ctx.strokeRect(4, 10, TS - 8, TS - 11);
      if (o.warpTo) { ctx.fillStyle = "#fff"; ctx.font = "800 9px sans-serif"; ctx.textAlign = "center"; ctx.fillText(o.warpTo, TS / 2, 9); }
    } else if (ch === "F") {
      ctx.fillStyle = "#c7ccd6"; ctx.fillRect(14, 0, 4, TS);
      ctx.fillStyle = "#8b93a5"; ctx.fillRect(10, TS - 4, 12, 4);
      var wv = o.cpOn && o.t != null ? Math.sin(o.t / 6) * 2 : 0;
      ctx.fillStyle = o.cpOn ? "#2fb36d" : "#eef1f7"; ctx.strokeStyle = o.cpOn ? "#1f7d4b" : "#9aa3b2"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(18, 3); ctx.lineTo(31 + wv, 9); ctx.lineTo(18, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (ch === "S") {
      ctx.fillStyle = "rgba(34,80,216,.18)"; ctx.fillRect(1, 1, TS - 2, TS - 2);
      if (o.heroImg && o.heroImg.naturalWidth) {
        var hh = 30, hw = Math.min(TS - 2, hh * o.heroImg.naturalWidth / o.heroImg.naturalHeight);
        ctx.drawImage(o.heroImg, (TS - hw) / 2, TS - hh - 1, hw, hh);
      } else drawHero(ctx, 4, 2, 24, 28, 1, 0, true, 0);
    } else if (ch === "e") {
      drawEnemy(ctx, 3, 8, 26, 22, 0, false);
    } else if (ch === "f" || ch === "h") {
      drawEnemy(ctx, 3, 8, 26, 22, 0, false, null, 1, ch === "f" ? "fly" : "hop");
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
      ".mg-land .mg-ctl button,.mg-land .mg-ctl .mg-stick{pointer-events:auto}" +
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
      ".mg-card button.pri{background:#2250d8;border-color:#2250d8;color:#fff}" +
      ".mg-stick{position:relative;flex:0 0 auto;width:clamp(104px,30vw,132px);height:clamp(104px,30vw,132px);border-radius:50%;background:rgba(255,255,255,.16);border:2px solid rgba(255,255,255,.5);touch-action:none;-webkit-tap-highlight-color:transparent}" +
      ".mg-knob{position:absolute;left:50%;top:50%;width:44%;height:44%;margin:-22% 0 0 -22%;border-radius:50%;background:rgba(255,255,255,.6);border:2px solid #fff;pointer-events:none;box-shadow:0 2px 6px rgba(0,0,0,.25)}" +
      ".mg-land .mg-stick{width:clamp(92px,38vh,126px);height:clamp(92px,38vh,126px)}" +
      ".mg-snd{position:absolute;top:8px;right:calc(62px + env(safe-area-inset-right,0px));width:44px;height:44px;border-radius:50%;border:0;background:rgba(15,22,40,.55);color:#fff;display:grid;place-items:center;cursor:pointer;z-index:5}.mg-snd .mg-snd-x{display:none}.mg-snd.off .mg-snd-x{display:block}.mg-snd.off .mg-snd-w{display:none}.mg-vol{display:grid;gap:8px;margin:6px 0 10px;text-align:left;font-size:13px}.mg-vol label{display:flex;align-items:center;gap:8px;justify-content:space-between}.mg-vol input{flex:1;max-width:60%}" +
      ".mg-probe{position:absolute;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px)}" +
      ".mg-land .mg-ctl{padding-left:calc(22px + env(safe-area-inset-left,0px));padding-right:calc(22px + env(safe-area-inset-right,0px))}" +
      ".mg-land .mg-b{width:clamp(44px,17vh,62px);height:clamp(44px,17vh,62px)}" +
      ".mg-land .mg-b.jump{width:clamp(58px,23vh,84px);height:clamp(58px,23vh,84px)}" +
      ".mg-land .mg-b.hip{width:clamp(42px,15vh,56px);height:clamp(42px,15vh,56px)}" +
      ".mg-land .mg-b.skill{width:clamp(46px,16vh,64px);height:clamp(46px,16vh,64px)}" +
      ".mg-land .mg-ov{padding:8px}" +
      ".mg-land .mg-card{max-height:100%;overflow:auto;padding:12px 18px;width:min(380px,100%)}" +
      ".mg-land .mg-card h2{font-size:20px}.mg-land .mg-card p{margin-bottom:8px;font-size:14px;line-height:1.5}" +
      ".mg-land .mg-card button{padding:9px;margin-top:6px}";
    document.head.appendChild(st);
  }

  var svgArrow = function (d) {
    return '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  };

  /* ---------- おと(BGM・効果音)---------- */
  var AUD = (function () {
    var EVENTS = [
      { k: "start", n: "ステージのはじまり", g: "ゲーム" }, { k: "jump", n: "ジャンプ", g: "ゲーム" }, { k: "coin", n: "コインをとる", g: "ゲーム" },
      { k: "stomp", n: "てきをふむ", g: "ゲーム" }, { k: "hurt", n: "やられる(ミス)", g: "ゲーム" }, { k: "bump", n: "ブロックをたたく", g: "ゲーム" },
      { k: "hip", n: "ヒップドロップで着地", g: "ゲーム" }, { k: "warp", n: "ワープ土管に入る", g: "ゲーム" }, { k: "checkpoint", n: "中間ポイントにふれる", g: "ゲーム" },
      { k: "clear", n: "ステージクリア", g: "ゲーム" }, { k: "gameover", n: "ゲームオーバー", g: "ゲーム" },
      { k: "skill_ghost", n: "個性: とうめい", g: "個性" }, { k: "skill_invincible", n: "個性: 無敵", g: "個性" }, { k: "skill_slow", n: "個性: 遅延", g: "個性" },
      { k: "skill_sleep", n: "個性: 睡眠", g: "個性" }, { k: "skill_approach", n: "個性: 接近", g: "個性" }, { k: "skill_grenade", n: "個性: 手りゅう弾を投げる", g: "個性" },
      { k: "boom", n: "手りゅう弾の爆発", g: "個性" }, { k: "dash_max", n: "ダッシュのゲージが満タン", g: "個性" },
      { k: "gacha_pull", n: "ガチャ: オーブをひっぱる", g: "ガチャ" }, { k: "gacha_shot", n: "ガチャ: オーブを放つ", g: "ガチャ" }, { k: "gacha_spin", n: "ガチャ: 回転", g: "ガチャ" },
      { k: "gacha_drop", n: "ガチャ: 卵が出る", g: "ガチャ" }, { k: "gacha_crack", n: "ガチャ: 卵がわれる", g: "ガチャ" }, { k: "gacha_reveal", n: "ガチャ: キャラ登場(ふつう)", g: "ガチャ" },
      { k: "gacha_reveal2", n: "ガチャ: キャラ登場(高い段階)", g: "ガチャ" }, { k: "gacha_reveal3", n: "ガチャ: キャラ登場(最高の段階)", g: "ガチャ" },
      { k: "gacha_promo", n: "ガチャ: 昇格・逆転", g: "ガチャ" }, { k: "gacha_again", n: "ガチャ: もう一回(巻きもどし)", g: "ガチャ" }, { k: "gacha_shout", n: "ガチャ: ナイスショット", g: "ガチャ" },
      { k: "gacha_lever", n: "スロット: レバーをひく", g: "ガチャ" }, { k: "gacha_reel", n: "スロット: リールが回る", g: "ガチャ" }, { k: "gacha_stop", n: "スロット: リールが止まる", g: "ガチャ" },
      { k: "gacha_reach", n: "スロット: リーチ", g: "ガチャ" }, { k: "gacha_jackpot", n: "スロット: 777・SR確定", g: "ガチャ" }, { k: "gacha_dark", n: "スロット: 暗転(逆転ムービーの前)", g: "ガチャ" }
    ];
    var BGM_EVENTS = [{ k: "bgm_gacha", n: "ガチャ画面のBGM", g: "ガチャ" }];
    var cfg = { sounds: {}, map: {}, urlOf: function (p) { return p; }, loaded: 0 };
    var ctx = null, seG = null, bgG = null, bufCache = {}, bufOrder = [], voices = 0, lastAt = {}, cur = null, pending = null, prevBgm = null, preview = null, duckOn = false;
    function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
    var st = { mute: lsGet("manabi.audio.mute", "0") === "1", bgm: +lsGet("manabi.audio.bgm", "0.7"), se: +lsGet("manabi.audio.se", "0.9") };
    if (!(st.bgm >= 0 && st.bgm <= 1)) st.bgm = 0.7; if (!(st.se >= 0 && st.se <= 1)) st.se = 0.9;
    function ensure() {
      if (ctx) return ctx;
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      try { ctx = new AC(); seG = ctx.createGain(); bgG = ctx.createGain(); seG.connect(ctx.destination); bgG.connect(ctx.destination); applyVol(); } catch (e) { ctx = null; }
      return ctx;
    }
    function bgScale() { return (st.mute ? 0 : 1) * st.bgm * (duckOn ? 0.35 : 1); }
    function applyVol() {
      if (ctx) { seG.gain.value = st.mute ? 0 : st.se; bgG.gain.value = bgScale(); }
      [cur, preview].forEach(function (t) { if (t && t.plain && t.a) t.a.volume = Math.max(0, Math.min(1, level(t) * bgScale())); });
    }
    function level(t) { return t.snd && t.snd.vol >= 0 ? +t.snd.vol : 1; }
    function unlock() {
      var c = ensure(); if (c && c.state === "suspended") { try { c.resume(); } catch (e) { } }
      if (pending) { var p = pending; pending = null; try { var pr = p.a.play(); pr && pr.catch && pr.catch(function () { }); } catch (e) { } }
    }
    ["pointerdown", "touchend", "keydown", "click"].forEach(function (ev) { window.addEventListener(ev, unlock, { passive: true, capture: true }); });
    function loadBuf(snd) {
      if (bufCache[snd.id]) return bufCache[snd.id];
      var c = ensure(); if (!c) return Promise.resolve(null);
      var p = fetch(cfg.urlOf(snd.path)).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (ab) {
        return new Promise(function (ok, ng) { var r = c.decodeAudioData(ab, ok, ng); if (r && r.then) r.then(ok, ng); });
      }).catch(function () { delete bufCache[snd.id]; return null; });
      bufCache[snd.id] = p; bufOrder.push(snd.id); if (bufOrder.length > 32) delete bufCache[bufOrder.shift()];
      return p;
    }
    function playSnd(snd, vol) {
      var c = ensure(); if (!c) return false;
      var now = Date.now(); if (voices >= 10) return true;
      loadBuf(snd).then(function (b) {
        if (!b || st.mute) return;
        var s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(seG); voices++; s.onended = function () { voices--; }; s.start(0);
      });
      return true;
    }
    function se(ev) {
      if (st.mute) return false;
      var e = cfg.map[ev]; if (!e || !e.id) return false;
      var snd = cfg.sounds[e.id]; if (!snd) return false;
      var now = Date.now(); if (lastAt[ev] && now - lastAt[ev] < 40) return true; lastAt[ev] = now;
      return playSnd(snd, (e.vol >= 0 ? +e.vol : 1) * (snd.vol >= 0 ? +snd.vol : 1));
    }
    function has(ev) { var e = cfg.map[ev]; return !!(e && e.id && cfg.sounds[e.id]); }
    function fadeGain(t, to, ms) { if (t.g && ctx) { try { t.g.gain.cancelScheduledValues(ctx.currentTime); t.g.gain.setTargetAtTime(to, ctx.currentTime, Math.max(0.05, ms / 3000)); } catch (e) { } } }
    function plainFade(t, to, ms, done) { clearInterval(t.iv); var a = t.a, from = a.volume, n = 12, i = 0; t.iv = setInterval(function () { i++; a.volume = Math.max(0, Math.min(1, from + (to - from) * i / n)); if (i >= n) { clearInterval(t.iv); done && done(); } }, Math.max(20, ms / n)); }
    function mk(snd) {
      var a = new Audio(), t = { id: snd.id, snd: snd, a: a, g: null, plain: false };
      a.loop = snd.loop !== false; a.preload = "auto"; a.crossOrigin = "anonymous"; a.src = cfg.urlOf(snd.path);
      var c = ensure();
      if (c) { try { var ms = c.createMediaElementSource(a); t.g = c.createGain(); t.g.gain.value = 0; ms.connect(t.g); t.g.connect(bgG); } catch (e) { t.g = null; } }
      if (!t.g) { t.plain = true; a.volume = 0; }
      a.addEventListener("error", function () {
        if (t.retried || !(cur === t || preview === t)) return; t.retried = true;
        var a2 = new Audio(); a2.loop = a.loop; a2.src = cfg.urlOf(snd.path); a2.volume = 0; t.a = a2; t.g = null; t.plain = true;
        var pr = a2.play(); pr && pr.catch && pr.catch(function () { pending = t; }); plainFade(t, level(t) * bgScale(), 600);
      });
      return t;
    }
    function begin(t) {
      var pr; try { pr = t.a.play(); } catch (e) { }
      pr && pr.catch && pr.catch(function () { pending = t; });
      if (t.g) fadeGain(t, level(t), 700); else plainFade(t, level(t) * bgScale(), 700);
    }
    function endT(t, ms) {
      if (!t) return; if (pending === t) pending = null;
      var kill = function () { try { t.a.pause(); t.a.removeAttribute("src"); t.a.load(); } catch (e) { } };
      if (t.g) { fadeGain(t, 0, ms || 500); setTimeout(kill, (ms || 500) + 350); } else plainFade(t, 0, ms || 500, kill);
    }
    function bgm(id) {
      var snd = id ? cfg.sounds[id] : null;
      if (!snd) { stopBgm(500); return false; }
      if (cur && cur.id === id) return true;
      stopBgm(600); stopPreview();
      cur = mk(snd); if (st.mute) { return true; } begin(cur); return true;
    }
    function stopBgm(ms) { var t = cur; cur = null; endT(t, ms); }
    function previewBgm(snd) { stopPreview(); stopBgm(200); preview = mk(snd); begin(preview); }
    function previewSe(snd) { stopPreview(); unlock(); playSnd(snd, (snd.vol >= 0 ? +snd.vol : 1)); }
    function stopPreview() { var t = preview; preview = null; endT(t, 150); }
    function setMute(b) {
      st.mute = !!b; lsSet("manabi.audio.mute", b ? "1" : "0"); if (!b) lsSet("manabi.gcfx.mute", "0"); applyVol();
      if (cur) { if (b) { try { cur.a.pause(); } catch (e) { } } else { unlock(); begin(cur); } }
    }
    function setVol(kind, v) { v = Math.max(0, Math.min(1, +v || 0)); st[kind] = v; lsSet("manabi.audio." + kind, String(v)); applyVol(); }
    function duck(on) { duckOn = !!on; applyVol(); }
    document.addEventListener("visibilitychange", function () {
      [cur, preview].forEach(function (t) { if (!t) return; try { if (document.hidden) t.a.pause(); else if (!st.mute) { var pr = t.a.play(); pr && pr.catch && pr.catch(function () { }); } } catch (e) { } });
    });
    function setConfig(sounds, map, urlOf) { var s = {}; (sounds || []).forEach(function (x) { s[x.id] = x; }); cfg.sounds = s; cfg.map = map || {}; if (urlOf) cfg.urlOf = urlOf; cfg.loaded = Date.now(); }
    function load(sb, urlOf, ttl) {
      if (cfg.loaded && Date.now() - cfg.loaded < (ttl == null ? 600000 : ttl)) return Promise.resolve(true);
      if (urlOf) cfg.urlOf = urlOf;
      return Promise.all([sb.from("game_sounds").select("*").eq("active", true), sb.from("game_sound_map").select("map").eq("key", "all").maybeSingle()]).then(function (r) {
        if (r[0].error) return false;
        var s = {}; (r[0].data || []).forEach(function (x) { s[x.id] = x; }); cfg.sounds = s; cfg.map = r[1] && r[1].data && r[1].data.map || {}; cfg.loaded = Date.now(); return true;
      }).catch(function () { return false; });
    }
    return {
      EVENTS: EVENTS, BGM_EVENTS: BGM_EVENTS, load: load, setConfig: setConfig, se: se, has: has, bgm: bgm, stopBgm: stopBgm, previewBgm: previewBgm, previewSe: previewSe, stopPreview: stopPreview,
      duck: duck, setMute: setMute, muted: function () { return st.mute; }, vol: function (k) { return st[k]; }, setVol: setVol, unlock: unlock,
      sounds: function () { return cfg.sounds; }, map: function () { return cfg.map; }, current: function () { return cur ? cur.id : null; }, bgmOf: function (ev) { var e = cfg.map[ev]; return e && e.id && cfg.sounds[e.id] ? e.id : null; }
    };
  })();
  window.ManabiAudio = AUD;

  function play(parent, stage, opts) {
    opts = opts || {};
    var v = validate(stage);
    if (!v.ok) throw new Error(v.errors[0]);
    injectCss();

    var theme = THEMES[stage.theme] || THEMES.day;
    var W = String(stage.rows[0]).length, HN = stage.rows.length, vis = 0;
    var hero = opts.hero || null, heroImg = null, heroOk = false, heroCol = hero && hero.color || "#2250d8";
    if (hero && hero.img) {
      heroImg = new Image();
      heroImg.onload = function () { heroOk = true; };
      heroImg.onerror = function () { heroImg = null; };
      heroImg.src = hero.img;
    }
    var areasDef = [{ rows: stage.rows, theme: stage.theme, warps: stage.warps, vision: stage.vision, bgm: stage.bgm }].concat((Array.isArray(stage.areas) ? stage.areas : []).map(function (a) { return { rows: a.rows, theme: a.theme, warps: a.warps, vision: a.vision, bgm: a.bgm }; }));
    var AS = [], ca = 0;
    var warps = {}, warp = null, warpCool = 0;
    function nzIns(q) {
      q = q || {};
      var o2 = { l: clamp(Math.round(q.l || 0), 0, 24), r: clamp(Math.round(q.r || 0), 0, 24), t: clamp(Math.round(q.t || 0), 0, 24), b: clamp(Math.round(q.b || 0), 0, 24) };
      if (o2.l + o2.r > TS - 6) { var kx = (TS - 6) / (o2.l + o2.r); o2.l = Math.floor(o2.l * kx); o2.r = Math.floor(o2.r * kx); }
      if (o2.t + o2.b > TS - 6) { var ky = (TS - 6) / (o2.t + o2.b); o2.t = Math.floor(o2.t * ky); o2.b = Math.floor(o2.b * ky); }
      return o2;
    }
    var TD = { ground: nzIns(), block: nzIns(), rock: nzIns(), coinblock: nzIns(), qblock: nzIns(), usedblock: nzIns(), pipe: nzIns(), coin: nzIns(), spike: nzIns({ l: 5, r: 5, t: 16, b: 0 }), goal: nzIns(), flag: nzIns() };
    var THs = opts.tileHit && typeof opts.tileHit === "object" ? opts.tileHit : {};
    Object.keys(TD).forEach(function (k) { if (THs[k] && typeof THs[k] === "object") TD[k] = nzIns(THs[k]); });
    var CHK = { "#": "ground", R: "rock", B: "block", b: "coinblock", "?": "qblock", x: "usedblock", P: "pipe", o: "coin", "^": "spike", G: "goal", F: "flag" };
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
    var maxLives = clamp(Math.round(opts.lives || 3), 1, 9), startPipe = opts.startPipe || null;
    var AUDIO = opts.audio || null, dashMaxed = false;
    function sfx(ev) { if (AUDIO) { try { AUDIO.se(ev); } catch (e) { } } }
    var spdLv = clamp(Math.round(hero && hero.speed || 5), 1, 9), jmpLv = clamp(Math.round(hero && hero.jump || 5), 1, JUMP_MAX);
    var sMul = 0.7 + 0.06 * spdLv, jVel = jumpVel(jmpLv), jMul = jVel / 9.6;
    var ab = hero && hero.ability && typeof hero.ability === "object" ? hero.ability : {}, abType = ab.type || "";
    var gSec = clamp(ab.sec || (abType === "invincible" ? 3 : 5), 1, 15), gCd = clamp(ab.cd || 12, gSec, 60), hEvery = clamp(Math.round(ab.every || 10), 1, 100), mRad = clamp(ab.radius || 2.5, 1, 5) * TS;
    var isGh = abType === "ghost" || abType === "invincible", isBtn = isGh || abType === "approach" || abType === "slow" || abType === "grenade" || abType === "sleep";
    var slpR = clamp(ab.radius || 4, 1, 8) * TS, slpSec = clamp(ab.sec || 4, 1, 15), slpCd = clamp(ab.cd || 10, slpSec, 60);
    var gDist = clamp(ab.dist || 5, 2, 12) * TS, gFuse = Math.round(clamp(ab.fuse || 2, 0.5, 5) * 60), gRad = clamp(ab.radius || 2, 1, 5) * TS, gCdv = Math.round(clamp(ab.cd || 6, 1, 60) * 60);
    var slowPct = abType === "slow" ? clamp(ab.pct || 50, 10, 90) / 100 : 1, slowR = clamp(ab.radius || 4, 1, 8) * TS, slowSec = clamp(ab.sec || 4, 1, 15), slowCd = clamp(ab.cd || 10, slowSec, 60);
    var dFill = clamp(ab.fill || 3, 1, 10) * 60, dMul = clamp(ab.mul || 180, 120, 300) / 100;
    var hitW = clamp(Math.round(hero && hero.hitW || 24), 8, 48), hitH = clamp(Math.round(hero && hero.hitH || 28), 8, 48), hox = clamp(Math.round(hero && hero.hitX || 0), -32, 32), hoy = clamp(Math.round(hero && hero.hitY || 0), -32, 32);
    var aTiles = clamp(ab.tiles || 3, 1, 8), aCd = clamp(ab.cd || 4, 1, 30) * 60, hWave = abType === "hip_wave" ? clamp(ab.radius || 2, 1, 5) : 0;
    var skillCd = isGh ? gCd * 60 : abType === "slow" ? slowCd * 60 : abType === "grenade" ? gCdv : abType === "sleep" ? slpCd * 60 : aCd, skLabel = hero && hero.skillLabel || (abType === "ghost" ? "とうめい" : abType === "invincible" ? "むてき" : abType === "slow" ? "ちえん" : abType === "grenade" ? "手りゅう弾" : abType === "sleep" ? "ねむり" : "せっきん");
    var GRAV = 0.55, MAXFALL = 11, RUNMAX = 2.7 * sMul, ACC = sMul, JUMP = -jVel, STOMP = -6.8, CUT = -3.2;

    var root = document.createElement("div");
    root.className = "mg-root" + (opts.fixed === false ? " mg-abs" : "");
    root.style.background = theme.sky[0];
    root.innerHTML =
      '<div class="mg-stage"><canvas class="mg-cv"></canvas>' +
      (opts.audio ? '<button class="mg-snd" aria-label="おと"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path class="mg-snd-w" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="mg-snd-x" d="M15 9l6 6M21 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>' : '') + '<button class="mg-pause" aria-label="ポーズ"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button></div>' +
      '<div class="mg-probe"></div><div class="mg-ctl"><div class="mg-stick" aria-label="スティック"><div class="mg-knob"></div></div>' +
      '<div class="mg-act">' + (isBtn ? '<button class="mg-b skill" data-k="skill" aria-label="とくぎ"><span class="sk-t"' + (skLabel.length > 4 ? ' style="font-size:10px"' : "") + '>' + skLabel + '</span></button>' : "") +
      '<button class="mg-b hip" data-k="hip" aria-label="ヒップドロップ">' + svgArrow("M6 7l6 6 6-6M6 14l6 6 6-6") + '<span>ドロップ</span></button>' +
      '<button class="mg-b jump" data-k="jump" aria-label="ジャンプ">' + svgArrow("M6 14l6-6 6 6") + '<span>ジャンプ</span></button></div></div>';
    parent.appendChild(root);
    var stageEl = root.querySelector(".mg-stage"), cv = root.querySelector(".mg-cv"), ctx = cv.getContext("2d");

    var inp = { left: false, right: false, jump: false, jp: false, skill: false, sk: false, hip: false, hp: false, dn: false };
    var shake = 0;
    var ghostT = 0, abCd = 0, blinkT = 0, blinkV = 0, stompG = 0, sleepRing = 0, grenades = [], trailA = 0, slowT = 0, dashG = 0, dashDir = 0, cp = null, cpKeys = {}, safeL = 0, probeEl = root.querySelector(".mg-probe"), skillBtn = root.querySelector(".mg-b.skill"), skillTxt = skillBtn && skillBtn.querySelector(".sk-t");
    var S = {};            // 外から見える状態
    var grid, enemies, fx, cam, p, frames, coins, totalCoins, lives, deaths, state, deadT, clearT, result, startPt, paused = false;
    var scale = 1, viewW = 400, viewH = ROWS * 32, dpr = 1;
    var raf = 0, last = 0, acc = 0, destroyed = false, overlay = null;

    function parseArea(i) {
      var d0 = areasDef[i], g2 = d0.rows.map(function (r) { return String(r).split(""); }), w2 = g2[0].length, en = [], sp = null, tc = 0;
      for (var y = 0; y < g2.length; y++) for (var x = 0; x < w2; x++) {
        var c = g2[y][x];
        if (c === "S") { if (i === 0) sp = { x: x * TS + (TS - 24) / 2, y: y * TS + TS - 28 }; g2[y][x] = "."; }
        else if (c === "e" || c === "f" || c === "h" || (c >= "1" && c <= "8")) {
          var plain = c === "e" || c === "f" || c === "h", edf = plain ? null : enemyDefs[c], esp = clamp(Math.round(edf && edf.speed || 5), 1, 9);
          var ew = clamp(Math.round(edf && edf.hw || 26), 8, 56), eh = clamp(Math.round(edf && edf.hh || 22), 8, 56), ex0 = x * TS + TS / 2 - ew / 2, ey0 = y * TS + TS - eh;
          en.push({ x: ex0, y: ey0, w: ew, h: eh, vx: -0.8 * (0.6 + 0.08 * esp), vy: 0, dead: 0, ground: false, ch: plain ? "" : c, hx: clamp(Math.round(edf && edf.hx || 0), -32, 32), hy: clamp(Math.round(edf && edf.hy || 0), -32, 32),
            kind: c === "f" ? "fly" : c === "h" ? "hop" : (edf && (edf.kind === "fly" || edf.kind === "hop" || edf.kind === "still") ? edf.kind : ""), ox: ex0, by: ey0, ph: x * 0.7, jt: 40 + (x * 13) % 40 });
          g2[y][x] = ".";
        }
        else if (c === "o" || c === "?" || c === "b") tc++;
      }
      return { bgm: d0.bgm || null, grid: g2, enemies: en, W: w2, H: g2.length, vision: clamp(Math.round(d0.vision || 0), 0, 14), theme: THEMES[d0.theme] || THEMES.day, warps: d0.warps && typeof d0.warps === "object" ? d0.warps : {}, startPt: sp, totalCoins: tc };
    }
    function useArea(i) { ca = i; grid = AS[i].grid; enemies = AS[i].enemies; W = AS[i].W; HN = AS[i].H; vis = AS[i].vision; if (AUDIO) AUDIO.bgm(AS[i].bgm || null); theme = AS[i].theme; warps = AS[i].warps; root.style.background = theme.sky[0]; }
    function enterArea(i) { AS[ca].grid = grid; AS[ca].enemies = enemies; useArea(i); fx = []; grenades = []; }

    function build() {
      AS = areasDef.map(function (_, i) { return parseArea(i); });
      fx = []; coins = 0; frames = 0; totalCoins = 0;
      AS.forEach(function (a) { totalCoins += a.totalCoins; });
      startPt = AS[0].startPt; var startArea = 0;
      if (cp) {
        AS.forEach(function (a, i) { if (cp.grids && cp.grids[i]) a.grid = cp.grids[i].map(function (r) { return r.slice(); }); });
        coins = cp.coins; frames = cp.frames; startArea = AS[cp.area] ? cp.area : 0;
        AS[startArea].enemies = AS[startArea].enemies.filter(function (e) { return e.x >= cp.x - TS * 2; });
        startPt = { x: cp.x, y: cp.y };
      }
      useArea(startArea);
      p = { x: startPt.x + 12 - hitW / 2, y: startPt.y + 28 - hitH, w: hitW, h: hitH, vx: 0, vy: 0, ground: false, face: 1, coyote: 0, jbuf: 0, jumping: false, hip: 0, hipT: 0, wallDir: 0, wallCo: 0, lastKick: 0, wallLock: 0 };
      inp.hp = false; inp.sk = false;
      state = "play"; deadT = 0; clearT = 0; ghostT = 0; abCd = 0; blinkT = 0; stompG = 0; grenades = []; trailA = 0; slowT = 0; dashG = 0; dashDir = 0;
      cam = { x: clamp(p.x - viewW * 0.3, 0, Math.max(0, W * TS - viewW)), y: camTgtY() };
      warp = null;
      if (startPipe && !cp) {
        var sp0 = parseWK(startPipe); startPipe = null;
        if (sp0) {
          var ta = sp0.a == null ? 0 : sp0.a;
          if (AS[ta] && AS[ta].grid[sp0.y] && AS[ta].grid[sp0.y][sp0.x] === "P") { useArea(ta); warp = { ph: "out", t: 0, tx: sp0.x, ty: sp0.y }; p.x = sp0.x * TS + TS / 2 - p.w / 2; p.y = sp0.y * TS - p.h + TS; snapCam(); }
        }
      }
    }

    function tile(tx, ty) {
      if (tx < 0 || tx >= W) return "#";
      if (ty < 0 || ty >= HN) return ".";
      return grid[ty][tx];
    }

    function ins(ch) { var k = CHK[ch], q = k && TD[k]; return q && (q.l || q.r || q.t || q.b) ? q : null; }
    function tileRect(tx, ty, ch) { var q = ins(ch) || { l: 0, r: 0, t: 0, b: 0 }; return { x: tx * TS + q.l, y: ty * TS + q.t, w: TS - q.l - q.r, h: TS - q.t - q.b }; }
    function solidRect(tx, ty, ch) { var q = ins(ch); return q ? { x0: tx * TS + q.l, x1: (tx + 1) * TS - q.r, y0: ty * TS + q.t, y1: (ty + 1) * TS - q.b } : { x0: tx * TS, x1: (tx + 1) * TS, y0: ty * TS, y1: (ty + 1) * TS }; }
    function solidPt(x, y) { var tx = Math.floor(x / TS), ty = Math.floor(y / TS), ch = tile(tx, ty); if (!solid(ch)) return false; var q = ins(ch); if (!q) return true; return x >= tx * TS + q.l && x < (tx + 1) * TS - q.r && y >= ty * TS + q.t && y < (ty + 1) * TS - q.b; }
    function resolveX(b) {
      var l = Math.floor(b.x / TS), r = Math.floor((b.x + b.w - 1) / TS), t = Math.floor(b.y / TS), bt = Math.floor((b.y + b.h - 1) / TS), hit = false, guard = 0;
      for (var ty = t; ty <= bt; ty++) for (var tx = l; tx <= r; tx++) {
        if (++guard > 40) return hit;
        var chx = tile(tx, ty);
        if (solid(chx)) {
          var qx = solidRect(tx, ty, chx);
          if (!(b.x < qx.x1 && b.x + b.w > qx.x0 && b.y < qx.y1 && b.y + b.h > qx.y0)) continue;
          if (b.vx > 0) b.x = qx.x0 - b.w; else if (b.vx < 0) b.x = qx.x1;
          hit = true; l = Math.floor(b.x / TS); r = Math.floor((b.x + b.w - 1) / TS);
        }
      }
      return hit;
    }
    function resolveY(b, isPlayer) {
      var l = Math.floor(b.x / TS), r = Math.floor((b.x + b.w - 1) / TS), t = Math.floor(b.y / TS), bt = Math.floor((b.y + b.h - 1) / TS), heads = [];
      for (var ty = t; ty <= bt; ty++) for (var tx = l; tx <= r; tx++) {
        var chy = tile(tx, ty);
        if (solid(chy)) {
          var qy = solidRect(tx, ty, chy);
          if (!(b.x < qy.x1 && b.x + b.w > qy.x0 && b.y < qy.y1 && b.y + b.h > qy.y0)) continue;
          if (b.vy > 0) { b.y = qy.y0 - b.h; b.vy = 0; b.ground = true; if (isPlayer) b.jumping = false; }
          else if (b.vy < 0) { b.y = qy.y1; b.vy = 0; heads.push([tx, ty]); }
        }
      }
      if (isPlayer && heads.length) {
        var cx = (b.x + b.w / 2) / TS, best = heads[0], bd = 99;
        heads.forEach(function (h) { var d = Math.abs(h[0] + 0.5 - cx); if (d < bd) { bd = d; best = h; } });
        bump(best[0], best[1]);
      }
    }
    function bump(tx, ty) {
      sfx("bump");
      fx.push({ k: "bump", x: tx, y: ty, t: 0 });
      if (grid[ty][tx] === "?" || grid[ty][tx] === "b") {
        grid[ty][tx] = "x"; gainCoin(tx * TS + TS / 2, ty * TS - 4, 0);
      }
    }

    function gainCoin(x, y, dir) {
      coins++; sfx("coin"); fx.push({ k: "coin", x: x, y: y, t: 0, d: dir || 0 });
      if (abType === "coin_heal" && coins % hEvery === 0 && lives < maxLives) { lives++; fx.push({ k: "heal", x: p.x + p.w / 2, y: p.y, t: 0 }); }
    }
    function useAbility() {
      if (state !== "play" || !isBtn || abCd > 0) return;
      sfx("skill_" + abType);
      if (isGh) { ghostT = Math.round(gSec * 60); abCd = Math.round(gCd * 60); }
      else if (abType === "approach") { if (p.hip || blinkT > 0) return; blinkT = 8; blinkV = p.face * aTiles * TS / 8; abCd = aCd; p.vy = 0; }
      else if (abType === "slow") { slowT = Math.round(slowSec * 60); abCd = Math.round(slowCd * 60); }
      else if (abType === "sleep") {
        var cx0 = p.x + p.w / 2, cy0 = p.y + p.h / 2;
        enemies.forEach(function (e) { if (e.dead) return; var dx = e.x + e.w / 2 - cx0, dy = e.y + e.h / 2 - cy0; if (dx * dx + dy * dy <= slpR * slpR) { e.sleep = Math.round(slpSec * 60); fx.push({ k: "zzz", x: e.x + e.w / 2, y: e.y, t: 0 }); } });
        abCd = Math.round(slpCd * 60); sleepRing = 24;
      }
      else if (abType === "grenade") { grenades.push({ x: p.x + p.w / 2 + p.face * 8 - 5, y: p.y + p.h - 12, w: 10, h: 10, vx: p.face * ((-8 + Math.sqrt(64 + 4 * gDist / 0.24)) / (2 / 0.24)), vy: -2.2, ground: false, gt: 0, t: 0 }); abCd = gCdv; }
      fx.push({ k: "pop", x: p.x + p.w / 2, y: p.y + p.h / 2 - 8, t: 0 });
    }
    function setCheckpoint(tx, ty) {
      var key = ca + ":" + tx + "," + ty; if (cpKeys[key]) return; cpKeys[key] = 1;
      sfx("checkpoint");
      cp = { area: ca, x: tx * TS + (TS - 24) / 2, y: ty * TS + TS - 28, grids: AS.map(function (a, i) { return (i === ca ? grid : a.grid).map(function (r) { return r.slice(); }); }), coins: coins, frames: frames };
      fx.push({ k: "cp", x: tx * TS + TS / 2, y: ty * TS, t: 0 });
    }

    function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

    function die() {
      if (state !== "play") return;
      deaths++; lives--; state = "dead"; deadT = 70; p.vy = -8; p.vx = 0; sfx("hurt");
      if (opts.onMiss) opts.onMiss({ lives: lives });
    }
    function clear() {
      if (state !== "play") return;
      state = "clear"; clearT = 0; p.vx = 0; if (AUDIO) AUDIO.stopBgm(400); sfx("clear");
      result = { time: frames / 60, coins: coins, total: totalCoins, deaths: deaths, lives: lives };
    }

    function wallDir() {
      var y1 = p.y + 4, y2 = p.y + p.h - 4, lx = p.x - 1, rx = p.x + p.w;
      if (solidPt(lx, y1) || solidPt(lx, y2)) return -1;
      if (solidPt(rx, y1) || solidPt(rx, y2)) return 1;
      return 0;
    }
    function hipImpact(grounded) {
      p.hip = 0; shake = 10; sfx("hip");
      fx.push({ k: hWave ? "quake" : "pop", x: p.x + p.w / 2, y: p.y + p.h, t: 0 });
      if (hWave) enemies.forEach(function (e) {
        if (e.dead) return;
        var dx = Math.abs(e.x + e.w / 2 - (p.x + p.w / 2));
        if (dx <= TS * hWave && Math.abs(e.y + e.h - (p.y + p.h)) <= 24) { e.dead = 22; fx.push({ k: "pop", x: e.x + e.w / 2, y: e.y, t: 0 }); }
      });
      if (grounded) {
        var by = Math.floor((p.y + p.h + 1) / TS), l = Math.floor(p.x / TS), r = Math.floor((p.x + p.w - 1) / TS);
        for (var tx = l; tx <= r; tx++) {
          var ch = tile(tx, by);
          if ((ch === "?" || ch === "b") && by >= 0 && by < HN) { grid[by][tx] = "x"; gainCoin(tx * TS + TS / 2, (by + 1) * TS + 2, 1); }
        }
      }
    }

    function stepPlayer() {
      if (ghostT > 0) ghostT--;
      if (abCd > 0) abCd--;
      if (slowT > 0) slowT--;
      if (inp.sk) { inp.sk = false; useAbility(); }
      if (p.ground && (inp.hp || inp.dn)) { inp.hp = false; tryWarp(); if (warp) return; }
      if (inp.hp) { inp.hp = false; if (!p.ground && !p.hip && blinkT <= 0 && state === "play") { p.hip = 1; p.hipT = 10; p.vx = 0; p.vy = 0; p.jumping = false; } }
      if (p.hip === 1) { p.hipT--; if (p.hipT <= 0) { p.hip = 2; p.vy = 14; } }
      var L = inp.left, R = inp.right;
      var dm = 1 + (dMul - 1) * dashG;
      var ax = (p.ground ? 0.34 : 0.24) * ACC * dm;
      if (p.hip) { p.vx = 0; }
      else if (p.wallLock > 0) { p.wallLock--; }
      else if (L && !R) { p.vx -= ax; p.face = -1; }
      else if (R && !L) { p.vx += ax; p.face = 1; }
      else { var f = p.ground ? 0.32 : 0.08; p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f; }
      var vlim = p.wallLock > 0 ? 4.6 * sMul : RUNMAX * dm;
      p.vx = clamp(p.vx, -vlim, vlim);
      var blinking = blinkT > 0;
      if (blinking) { blinkT--; p.vx = blinkV; if (blinkT <= 0) p.vx = p.face * RUNMAX; }

      if (inp.jp) { p.jbuf = 7; inp.jp = false; }
      if (p.jbuf > 0) p.jbuf--;
      if (p.hip) p.jbuf = 0;
      if (p.ground) { p.coyote = 7; p.air2 = false; p.lastKick = 0; } else if (p.coyote > 0) p.coyote--;
      var wd = !p.ground && !p.hip ? wallDir() : 0;
      if (wd) { p.wallDir = wd; p.wallCo = 6; } else if (p.wallCo > 0) p.wallCo--;
      if (p.jbuf > 0 && p.coyote > 0) { p.vy = JUMP; p.ground = false; p.coyote = 0; p.jbuf = 0; p.jumping = true; sfx("jump"); }
      else if (p.jbuf > 0 && !p.ground && p.wallCo > 0 && p.wallDir !== p.lastKick) {
        p.vy = JUMP * 0.95; p.vx = -p.wallDir * 4.4 * sMul; p.face = -p.wallDir; p.wallLock = 10; p.lastKick = p.wallDir;
        p.jbuf = 0; p.wallCo = 0; p.jumping = true; p.air2 = false; sfx("jump");
        fx.push({ k: "pop", x: p.x + (p.wallDir > 0 ? p.w : 0), y: p.y + p.h / 2 - 6, t: 0 });
      }
      else if (p.jbuf > 0 && abType === "double_jump" && !p.ground && !p.air2) { p.vy = JUMP * 0.92; p.air2 = true; p.jbuf = 0; p.jumping = true; sfx("jump"); fx.push({ k: "pop", x: p.x + p.w / 2, y: p.y + p.h, t: 0 }); }
      if (!inp.jump && p.jumping && p.vy < CUT) p.vy = CUT;
      p.vy = Math.min(p.vy + GRAV, MAXFALL);
      if (blinking) p.vy = 0;
      if (p.hip === 1) p.vy = 0; else if (p.hip === 2) p.vy = Math.max(p.vy, 14);
      if (wd && !p.hip && p.vy > 2.2 && ((wd < 0 && L) || (wd > 0 && R))) p.vy = 2.2;

      p.x += p.vx; var hitX = resolveX(p);
      if (blinking && hitX) blinkT = 0;
      if (abType === "dash") {
        var dir = R && !L ? 1 : L && !R ? -1 : 0, spd = Math.abs(p.vx), holding = dir !== 0 && dir === Math.sign(p.vx) && !hitX && (dashDir === 0 || dir === dashDir);
        if (holding && spd >= RUNMAX * 0.9) dashG = Math.min(1, dashG + 1 / dFill);
        else if (!holding || hitX || spd < RUNMAX * 0.6) dashG = Math.max(0, dashG - 1 / 20);
        if (dashG >= 1 && !dashMaxed) { dashMaxed = true; sfx("dash_max"); } else if (dashG < 0.6) dashMaxed = false;
        dashDir = dir;
      }
      var tgtA = Math.max(blinkT > 0 ? 1 : 0, (dashG - 0.25) / 0.75);
      trailA += (tgtA - trailA) * (tgtA > trailA ? 0.035 : 0.1);
      if (trailA < 0.01 && tgtA <= 0) trailA = 0;
      p.ground = false;
      p.y += p.vy; resolveY(p, true);
      if (p.vy < 0) p.ground = false;
      if (p.hip === 2 && p.ground) hipImpact(true);
      if (p.x < 0) p.x = 0;
      if (p.x > W * TS - p.w) p.x = W * TS - p.w;
      if (p.y > HN * TS + 40) { die(); return; }

      // コインを引き寄せる
      if (abType === "magnet") {
        var pcx = p.x + p.w / 2, pcy = p.y + p.h / 2, rr2 = Math.ceil(mRad / TS) + 1, tx0 = Math.floor(pcx / TS) - rr2, ty0 = Math.floor(pcy / TS) - rr2;
        for (var my = ty0; my <= ty0 + 2 * rr2; my++) for (var mx = tx0; mx <= tx0 + 2 * rr2; mx++) {
          if (tile(mx, my) === "o") {
            var ddx = mx * TS + TS / 2 - pcx, ddy = my * TS + TS / 2 - pcy;
            if (ddx * ddx + ddy * ddy <= mRad * mRad) { grid[my][mx] = "."; gainCoin(mx * TS + TS / 2, my * TS + TS / 2, 0); }
          }
        }
      }
      // ひろう・ふれる
      var l = Math.floor(p.x / TS), r = Math.floor((p.x + p.w - 1) / TS), t = Math.floor(p.y / TS), b = Math.floor((p.y + p.h - 1) / TS);
      for (var ty = t; ty <= b; ty++) for (var tx = l; tx <= r; tx++) {
        var c = tile(tx, ty);
        if (c === "o") { if (overlap(p, tileRect(tx, ty, c))) { grid[ty][tx] = "."; gainCoin(tx * TS + TS / 2, ty * TS + TS / 2); } }
        else if (c === "F") { if (overlap(p, tileRect(tx, ty, c))) setCheckpoint(tx, ty); }
        else if (c === "^") {
          if (ghostT <= 0 && overlap({ x: p.x + 3, y: p.y + 3, w: p.w - 6, h: p.h - 3 }, tileRect(tx, ty, c))) { die(); return; }
        }
        else if (c === "G") { if (overlap(p, tileRect(tx, ty, c))) { clear(); return; } }
      }
    }

    function stepEnemies() {
      for (var i = enemies.length - 1; i >= 0; i--) {
        var e = enemies[i];
        if (e.dead) { e.dead--; if (e.dead <= 0) enemies.splice(i, 1); continue; }
        var em = 1;
        if (e.sleep > 0) { e.sleep--; em = 0; }
        if (slowT > 0) { var sdx = e.x + e.w / 2 - (p.x + p.w / 2), sdy = e.y + e.h / 2 - (p.y + p.h / 2); if (sdx * sdx + sdy * sdy <= slowR * slowR) em = slowPct; }
        if (e.kind === "fly") {
          var nx = e.x + e.vx * em, lead = e.vx > 0 ? nx + e.w : nx;
          if (solid(tile(Math.floor(lead / TS), Math.floor((e.y + e.h / 2) / TS)))) e.vx = -e.vx;
          else e.x = nx;
          if (Math.abs(e.x - e.ox) > TS * 4) e.vx = -Math.sign(e.x - e.ox) * Math.abs(e.vx);
          var fcx = Math.floor((e.x + e.w / 2) / TS), fr = Math.floor((e.by + e.h / 2) / TS), lo = 0, hi = HN * TS, fy;
          for (fy = fr; fy < HN; fy++) if (solid(tile(fcx, fy))) { hi = fy * TS; break; }
          for (fy = fr; fy >= 0; fy--) if (solid(tile(fcx, fy))) { lo = (fy + 1) * TS; break; }
          e.y = clamp(e.by + Math.sin(frames * em / 18 + e.ph) * 12, lo, Math.max(lo, hi - e.h)); e.vy = 0;
        } else {
          if (e.kind === "hop" && e.ground && !e.sleep && --e.jt <= 0) { e.vy = -7.4; e.jt = 55 + (frames * 7) % 30; e.ground = false; }
          e.vy = Math.min(e.vy + GRAV, MAXFALL);
          e.x += e.kind === "still" ? 0 : e.vx * em;
          if (resolveX(e)) e.vx = -e.vx;
          else if (e.ground && e.kind !== "still") {
            var fxp = e.vx > 0 ? e.x + e.w + 1 : e.x - 1;
            if (!solid(tile(Math.floor(fxp / TS), Math.floor((e.y + e.h + 1) / TS)))) e.vx = -e.vx;
          }
          e.ground = false;
          e.y += e.vy; resolveY(e, false);
        }
        if (e.y > HN * TS + 100) { enemies.splice(i, 1); continue; }
      }
      var vy0 = p.vy, hip0 = p.hip, stomped = 0, hipDone = false, hurt = false;
      if (state === "play" && ghostT <= 0) {
        enemies.forEach(function (e) {
          if (e.dead || !overlap(p, e)) return;
          if (vy0 > 0.5 && (p.y + p.h - e.y) <= (hip0 === 2 ? 34 : 14)) {
            e.dead = 22; stomped = hip0 === 2 ? 2 : 1;
            if (hip0 === 2 && !hipDone) { hipDone = true; hipImpact(false); }
            fx.push({ k: "pop", x: e.x + e.w / 2, y: e.y, t: 0 });
          } else if (!(e.sleep > 0)) hurt = true;
        });
        if (stomped) { p.vy = stomped === 2 ? -5.5 : inp.jump ? -9 : STOMP; p.jumping = true; stompG = 10; }
        else if (hurt && stompG <= 0) die();
      }
      if (stompG > 0 && !stomped) stompG--;
    }

    function parseKey(k) { var m = /^(\d+),(\d+)$/.exec(String(k || "")); return m ? { x: +m[1], y: +m[2] } : null; }
    function tryWarp() {
      if (warpCool > 0) return;
      if (warp || warpCool > 0 || state !== "play" || !p.ground) return;
      var tx = Math.floor((p.x + p.w / 2) / TS), ty = Math.floor((p.y + p.h + 1) / TS);
      if (tile(tx, ty) !== "P" || !warps[tx + "," + ty]) return;
      var cx = p.x + p.w / 2; if (cx < tx * TS + 2 || cx > (tx + 1) * TS - 2) return;
      warp = { ph: "in", t: 0, tx: tx, ty: ty, w: warps[tx + "," + ty] }; sfx("warp");
      p.vx = 0; p.vy = 0; p.x = tx * TS + TS / 2 - p.w / 2; p.hip = 0;
    }
    function camTgtY() { var Hh = HN * TS; if (Hh <= viewH) return Hh - viewH; return clamp(p.y + p.h / 2 - viewH * 0.6, 0, Hh - viewH); }
    function snapCam() {
      cam.x = clamp(p.x + p.w / 2 - viewW * 0.4, 0, Math.max(0, W * TS - viewW));
      cam.y = camTgtY();
    }
    function stepWarp() {
      warp.t++;
      var SPD = TS / 18;
      if (warp.ph === "in") {
        p.y += SPD;
        if (warp.t >= 18) {
          var w = warp.w, d = parseWK(w.to);
          if (w.stage) {
            var ok = typeof opts.onWarp === "function" ? opts.onWarp({ stage: w.stage, to: w.to, lives: lives }) : false;
            if (ok === true) { warp.ph = "wait"; paused = true; return; }
            warp.ph = "out"; warp.t = 0;
          } else if (d && AS[d.a == null ? ca : d.a] && AS[d.a == null ? ca : d.a].grid[d.y] && AS[d.a == null ? ca : d.a].grid[d.y][d.x] === "P") {
            var da = d.a == null ? ca : d.a;
            if (da !== ca) enterArea(da);
            warp.ph = "out"; warp.t = 0; warp.tx = d.x; warp.ty = d.y;
            p.x = d.x * TS + TS / 2 - p.w / 2; p.y = d.y * TS - p.h + TS; snapCam();
          } else { warp.ph = "out"; warp.t = 0; }
        }
      } else if (warp.ph === "out") {
        p.y -= SPD;
        if (warp.t >= 18) { p.y = warp.ty * TS - p.h; warp = null; warpCool = 45; }
      }
    }
    function stepGrenades() {
      for (var i = grenades.length - 1; i >= 0; i--) {
        var g = grenades[i];
        g.t++; g.vy = Math.min(g.vy + GRAV, MAXFALL);
        g.x += g.vx; if (resolveX(g)) g.vx = -g.vx * 0.55;
        g.ground = false; g.y += g.vy; resolveY(g, false);
        g.gt = g.ground ? 3 : g.gt - 1;
        if (g.gt > 0) g.vx = Math.abs(g.vx) < 0.12 ? 0 : g.vx - Math.sign(g.vx) * 0.12;
        if (g.y > HN * TS + 100) { grenades.splice(i, 1); continue; }
        if (g.t >= gFuse) {
          var gx = g.x + g.w / 2, gy = g.y + g.h / 2;
          grenades.splice(i, 1); shake = 10; sfx("boom");
          fx.push({ k: "boom", x: gx, y: gy, t: 0, r: gRad });
          enemies.forEach(function (e) {
            if (e.dead) return;
            var dx = e.x + e.w / 2 - gx, dy = e.y + e.h / 2 - gy;
            if (dx * dx + dy * dy <= gRad * gRad) { e.dead = 22; fx.push({ k: "pop", x: e.x + e.w / 2, y: e.y, t: 0 }); }
          });
        }
      }
    }

    function step() {
      if (paused || destroyed) return;
      if (state === "play") {
        if (warp) { stepWarp(); }
        else {
          if (warpCool > 0) warpCool--;
          frames++;
          stepPlayer();
          if (state === "play") { stepEnemies(); stepGrenades(); }
        }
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
      var tgtY = camTgtY();
      cam.y += (tgtY - cam.y) * (tgtY < cam.y ? 0.4 : 0.14);
      if (Math.abs(tgtY - cam.y) < 0.2) cam.y = tgtY;
      if (shake > 0) shake--;
    }

    /* ---------- 描く ---------- */
    function fmt(sec) { sec = Math.floor(sec); return String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0"); }

    function draw() {
      var H = HN * TS, y0 = Math.max(0, viewH - H);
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
      for (var ty = Math.max(0, Math.floor(cam.y / TS)), ty1 = Math.min(HN, Math.ceil((cam.y + viewH) / TS) + 1); ty < ty1; ty++) for (var tx = x0; tx <= x1; tx++) {
        var ch = grid[ty][tx];
        if (ch === ".") continue;
        var yo = 0, bt = bumpOf(tx, ty);
        if (bt >= 0) yo = -Math.sin(bt / 30 * Math.PI) * 7;
        drawTile(ctx, ch, tx * TS, ty * TS + yo, TS, theme, { top: !solid(tile(tx, ty - 1)), t: frames, ph: tx, flag: !(ch === "G" && tile(tx, ty - 1) === "G"), cpOn: !!cpKeys[ca + ":" + tx + "," + ty] });
      }
      // てき
      grenades.forEach(function (g) { var gx = g.x + g.w / 2, gy = g.y + g.h / 2, fl = g.t > gFuse - 40 && Math.floor(g.t / 4) % 2 === 0; ctx.fillStyle = fl ? "#e5484d" : "#3b5a3a"; ctx.beginPath(); ctx.arc(gx, gy, 6, 0, 7); ctx.fill(); ctx.strokeStyle = "#1c2e1c"; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = "#c9c9c9"; ctx.fillRect(gx - 2, gy - 9, 4, 4); });
      enemies.forEach(function (e) { if (e.sleep > 0 && !e.dead) { ctx.fillStyle = "rgba(255,255,255,.95)"; ctx.font = "800 " + (11 + (frames >> 4) % 3 * 2) + "px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.fillText("Zzz", e.x + e.w / 2 + 8, e.y - 6 - ((frames >> 3) % 4) * 2); } });
      enemies.forEach(function (e) { drawEnemy(ctx, e.x + e.w / 2 - (e.hx || 0) - 13, e.y + e.h - (e.hy || 0) - 22, 26, 22, frames + e.x, e.dead > 0, e.ch && enemyImgs[e.ch], e.vx > 0 ? 1 : -1, e.kind); });
      // ワープ土管のしるし
      Object.keys(warps).forEach(function (k) {
        var q = parseKey(k); if (!q || tile(q.x, q.y) !== "P" || state !== "play" || warp) return;
        if (Math.abs(q.x * TS + TS / 2 - (p.x + p.w / 2)) > TS * 2.2 || Math.abs(q.y * TS - p.y) > TS * 3) return;
        var by = Math.sin(frames / 8) * 3; ctx.fillStyle = "rgba(255,255,255,.95)"; ctx.strokeStyle = "rgba(0,80,30,.9)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(q.x * TS + TS / 2 - 7, q.y * TS - 18 + by); ctx.lineTo(q.x * TS + TS / 2 + 7, q.y * TS - 18 + by); ctx.lineTo(q.x * TS + TS / 2, q.y * TS - 7 + by); ctx.closePath(); ctx.fill(); ctx.stroke();
      });
      // 主人公
      if (state === "dead" || state === "clear" || state === "play" || state === "over") {
        var py = p.y;
        if (state === "dead") { ctx.globalAlpha = 0.95; }
        else if (ghostT > 0) ctx.globalAlpha = ghostT < 60 && Math.floor(ghostT / 6) % 2 ? 0.7 : 0.3;
        if (abType === "magnet" && state === "play") { ctx.save(); ctx.globalAlpha = 0.13; ctx.fillStyle = "#f5b800"; ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, mRad, 0, 7); ctx.fill(); ctx.restore(); }
        var rot = p.hip === 1 ? (10 - p.hipT) / 10 * Math.PI * 2 : 0;
        if (rot) { ctx.save(); ctx.translate(p.x + p.w / 2, py + p.h / 2); ctx.rotate(rot * p.face); ctx.translate(-(p.x + p.w / 2), -(py + p.h / 2)); }
        var drawMe = function (dx, al) {
          var ga = ctx.globalAlpha; if (al != null) ctx.globalAlpha = ga * al;
          if (heroImg && heroOk && heroImg.naturalWidth) {
            var ih = 44, iw = Math.min(56, ih * heroImg.naturalWidth / heroImg.naturalHeight);
            var run2 = p.ground && Math.abs(p.vx) > 0.3 ? Math.sin(frames / 2.5) * 1.6 : 0;
            ctx.save(); ctx.translate(p.x + dx + p.w / 2 - hox, py + p.h + 2 - hoy + (run2 > 0 ? -run2 : 0)); if (p.face < 0) ctx.scale(-1, 1);
            ctx.drawImage(heroImg, -iw / 2, -ih, iw, ih); ctx.restore();
          } else drawHero(ctx, p.x + dx + p.w / 2 - hox - 12, py + p.h - hoy - 28, 24, 28, p.face, frames, p.ground, p.vx, heroCol);
          ctx.globalAlpha = ga;
        };
        if (trailA > 0.02 && state === "play") { drawMe(-p.face * 21, 0.2 * trailA); drawMe(-p.face * 14, 0.3 * trailA); drawMe(-p.face * 7, 0.42 * trailA); }
        drawMe(0, null);
        if (warp) drawTile(ctx, "P", warp.tx * TS, warp.ty * TS, TS, theme, {});
        if (sleepRing > 0 && state === "play") { sleepRing--; ctx.save(); ctx.strokeStyle = "rgba(150,170,255," + (sleepRing / 24) + ")"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, slpR * (1 - sleepRing / 24), 0, 7); ctx.stroke(); ctx.restore(); }
        if (slowT > 0 && state === "play") { ctx.save(); ctx.fillStyle = "rgba(140,100,255,.12)"; ctx.strokeStyle = "rgba(140,100,255,.55)"; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, slowR, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
        if (rot) ctx.restore();
        ctx.globalAlpha = 1;
      }
      // コインのとびだし・つぶれた煙
      fx.forEach(function (f) {
        if (f.k === "coin") { ctx.fillStyle = "rgba(245,184,0," + (1 - f.t / 30) + ")"; ctx.beginPath(); ctx.arc(f.x, f.y + (f.d ? 1 : -1) * f.t * 1.4, 7, 0, 7); ctx.fill(); }
        else if (f.k === "cp") { ctx.fillStyle = "rgba(47,179,109," + (1 - f.t / 30) + ")"; ctx.font = "800 13px system-ui,-apple-system,sans-serif"; ctx.textAlign = "center"; ctx.fillText("中間ポイント", f.x, f.y - 6 - f.t * 0.8); }
        else if (f.k === "heal") { ctx.fillStyle = "rgba(46,204,113," + (1 - f.t / 30) + ")"; ctx.font = "800 14px system-ui,-apple-system,sans-serif"; ctx.textAlign = "center"; ctx.fillText("HP +1", f.x, f.y - 8 - f.t * 1.2); }
        else if (f.k === "zzz") { ctx.fillStyle = "rgba(190,200,255," + (1 - f.t / 30) + ")"; ctx.beginPath(); ctx.arc(f.x, f.y - f.t * 0.6, 10 - f.t * 0.2, 0, 7); ctx.fill(); }
        else if (f.k === "boom") { var br = f.r * Math.min(1, (f.t + 3) / 9), ba = 1 - f.t / 30; ctx.fillStyle = "rgba(255,170,40," + (0.5 * ba) + ")"; ctx.beginPath(); ctx.arc(f.x, f.y, br, 0, 7); ctx.fill(); ctx.strokeStyle = "rgba(255,90,20," + ba + ")"; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = "rgba(255,240,180," + ba + ")"; ctx.beginPath(); ctx.arc(f.x, f.y, br * 0.45, 0, 7); ctx.fill(); }
        else if (f.k === "quake") { ctx.strokeStyle = "rgba(255,255,255," + (1 - f.t / 30) + ")"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x - 6 - f.t * 2, f.y); ctx.lineTo(f.x - 20 - f.t * 3.5, f.y); ctx.moveTo(f.x + 6 + f.t * 2, f.y); ctx.lineTo(f.x + 20 + f.t * 3.5, f.y); ctx.stroke(); }
        else if (f.k === "pop") { ctx.strokeStyle = "rgba(255,255,255," + (1 - f.t / 30) + ")"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y + 8, 4 + f.t * 0.7, 0, 7); ctx.stroke(); }
      });
      ctx.restore();
      ctx.restore();
      if (vis > 0) {
        var vsx = p.x + p.w / 2 - Math.round(cam.x), vsy = p.y + p.h / 2 - cam.y, vR = vis * TS * (1 + 0.015 * Math.sin(frames / 7));
        var vg = ctx.createRadialGradient(vsx, vsy, vR * 0.5, vsx, vsy, vR);
        vg.addColorStop(0, "rgba(0,0,10,0)"); vg.addColorStop(0.6, "rgba(0,0,10,.35)"); vg.addColorStop(1, "rgba(0,0,10,.97)");
        ctx.fillStyle = vg; ctx.fillRect(0, 0, viewW + 2, viewH + 2);
      }
      // HUD
      ctx.fillStyle = theme.hud; ctx.font = "800 15px system-ui,-apple-system,sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
      var hudX = 20 + safeL / scale;
      for (var h = 0; h < maxLives; h++) {
        var hx = hudX + 3 + h * 21, hy = 26;
        ctx.beginPath(); heartPath(ctx, hx, hy, 7);
        if (h < lives) { ctx.fillStyle = "#e5484d"; ctx.fill(); ctx.strokeStyle = "#a02328"; ctx.lineWidth = 1; ctx.stroke(); }
        else { ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fill(); ctx.strokeStyle = "rgba(229,72,77,.55)"; ctx.lineWidth = 1.2; ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = theme.hud; ctx.textAlign = "center"; ctx.fillText(fmt(frames / 60), Math.min(viewW / 2, viewW - 110), 25);
      if (abType === "dash") {
        var gx = Math.min(viewW / 2, viewW - 110) - 60, gy = 40;
        ctx.fillStyle = "rgba(0,0,0,.28)"; rr(ctx, gx - 2, gy - 2, 124, 14, 7); ctx.fill();
        if (dashG > 0) { var gg = ctx.createLinearGradient(gx, 0, gx + 120, 0); gg.addColorStop(0, "#5ad0ff"); gg.addColorStop(1, "#ff7a3c"); ctx.fillStyle = gg; rr(ctx, gx, gy, Math.max(8, 120 * dashG), 10, 5); ctx.fill(); }
        if (dashG >= 0.999) { ctx.strokeStyle = "rgba(255,255,255," + (0.5 + 0.5 * Math.sin(frames / 4)) + ")"; ctx.lineWidth = 2; rr(ctx, gx - 2, gy - 2, 124, 14, 7); ctx.stroke(); }
        ctx.fillStyle = theme.hud; ctx.font = "800 10px system-ui,-apple-system,sans-serif"; ctx.textAlign = "center"; ctx.fillText(dashG >= 0.999 ? "MAX" : "ダッシュ", gx + 60, gy + 22);
      }
      if (skillBtn) {
        skillBtn.style.setProperty("--cd", abCd > 0 ? (abCd / skillCd).toFixed(3) : "0");
        skillBtn.classList.toggle("on", ghostT > 0 || blinkT > 0 || slowT > 0);
        var actT = ghostT > 0 ? ghostT : slowT > 0 ? slowT : 0, tx2 = actT > 0 ? Math.ceil(actT / 60) + "秒" : abCd > 0 ? Math.ceil(abCd / 60) : skLabel;
        if (skillTxt && skillTxt.textContent !== String(tx2)) skillTxt.textContent = tx2;
      }
    }

    /* ---------- 画面の大きさ ---------- */
    function fitRoot() {
      if (opts.fixed === false) return;
      var vv = window.visualViewport, w = vv ? vv.width : window.innerWidth, h = vv ? vv.height : window.innerHeight;
      root.style.right = "auto"; root.style.bottom = "auto";
      root.style.left = (vv ? vv.offsetLeft : 0) + "px"; root.style.top = (vv ? vv.offsetTop : 0) + "px";
      root.style.width = Math.round(w) + "px"; root.style.height = Math.round(h) + "px";
    }
    function layout() {
      fitRoot();
      var rb = root.getBoundingClientRect();
      var land = rb.width > rb.height * 1.1;
      root.classList.toggle("mg-land", land);
      try { safeL = probeEl ? parseFloat(getComputedStyle(probeEl).paddingLeft) || 0 : 0; } catch (x) { safeL = 0; }
      var ar = stageEl.getBoundingClientRect(), aw = Math.max(1, ar.width), ah = Math.max(1, ar.height);
      scale = Math.min(ah / (ROWS * TS), aw / (10 * TS));
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      viewW = aw / scale; viewH = ah / scale;
      var cw = Math.round(aw), ch = Math.round(ah);
      cv.style.width = cw + "px"; cv.style.height = ch + "px";
      cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
      if (cam && p) { cam.x = clamp(cam.x, 0, Math.max(0, W * TS - viewW)); cam.y = clamp(cam.y, Math.min(0, HN * TS - viewH), Math.max(0, HN * TS - viewH)); }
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
    function retry() { lives = maxLives; deaths = 0; cp = null; cpKeys = {}; closeOverlay(); build(); paused = false; }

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
      if (AUDIO) AUDIO.stopBgm(300); sfx("gameover");
      var ov = showCard('<h2>ゲームオーバー</h2><p>ミスが' + maxLives + '回になりました。もう一度、ちょうせんしよう。</p><button class="pri" data-a="again">もう一度あそぶ</button><button data-a="back">もどる</button>');
      opts.onOver && opts.onOver({ deaths: deaths });
      bindBtns(ov, { again: retry, back: exit });
    }
    function doPause() {
      if (paused || state === "clear" || state === "over") return;
      paused = true; if (AUDIO) AUDIO.duck(true);
      var snd = AUDIO ? '<div class="mg-vol"><label>BGM <input type="range" min="0" max="100" value="' + Math.round(AUDIO.vol("bgm") * 100) + '" data-v="bgm"></label><label>こうかおん <input type="range" min="0" max="100" value="' + Math.round(AUDIO.vol("se") * 100) + '" data-v="se"></label></div>' : "";
      var ov = showCard('<h2>ポーズ</h2><p>ひと休みしますか?</p>' + snd + '<button class="pri" data-a="go">つづける</button><button data-a="back">やめて、もどる</button>');
      bindBtns(ov, { go: doResume, back: exit });
      if (AUDIO) [].slice.call(ov.querySelectorAll("[data-v]")).forEach(function (r) { r.addEventListener("input", function () { AUDIO.setVol(r.dataset.v, r.value / 100); }); });
    }
    function doResume() { if (!paused) return; paused = false; if (AUDIO) AUDIO.duck(false); closeOverlay(); last = 0; }

    /* ---------- 入力 ---------- */
    var keymap = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", ArrowUp: "jump", ArrowDown: "hip", s: "hip", S: "hip", w: "jump", W: "jump", " ": "jump", z: "jump", Z: "jump", k: "jump", K: "jump", x: "skill", X: "skill", e: "skill", E: "skill", Shift: "skill" };
    function setKey(k, down) { if (k === "jump") { if (down && !inp.jump) inp.jp = true; inp.jump = down; } else if (k === "skill") { if (down && !inp.skill) inp.sk = true; inp.skill = down; } else if (k === "hip") { if (down && !inp.hip) inp.hp = true; inp.hip = down; inp.dn = down; } else inp[k] = down; }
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
    var stick = root.querySelector(".mg-stick"), knob = root.querySelector(".mg-knob"), stickId = null;
    function stickMove(e) {
      var r = stick.getBoundingClientRect(), R = r.width / 2, dx = (e.clientX - (r.left + R)) / R, dy = (e.clientY - (r.top + R)) / R, m = Math.sqrt(dx * dx + dy * dy);
      if (m > 1) { dx /= m; dy /= m; }
      knob.style.transform = "translate(" + (dx * R * 0.55) + "px," + (dy * R * 0.55) + "px)";
      inp.left = dx < -0.3; inp.right = dx > 0.3; inp.dn = dy > 0.6;
    }
    function stickEnd() { stickId = null; knob.style.transform = ""; inp.left = false; inp.right = false; inp.dn = false; }
    stick.addEventListener("pointerdown", function (e) { e.preventDefault(); stickId = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch (x) { } stickMove(e); });
    stick.addEventListener("pointermove", function (e) { if (e.pointerId === stickId) stickMove(e); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (nm) { stick.addEventListener(nm, function (e) { if (e.pointerId === stickId) stickEnd(); }); });
    stick.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    root.querySelector(".mg-pause").addEventListener("click", doPause);
    var sndBtn = root.querySelector(".mg-snd");
    if (sndBtn && AUDIO) { var sndSync = function () { sndBtn.classList.toggle("off", AUDIO.muted()); }; sndSync(); sndBtn.addEventListener("click", function () { AUDIO.setMute(!AUDIO.muted()); sndSync(); }); }
    root.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    var onResize = function () { layout(); draw(); };
    var onOrient = function () { onResize(); setTimeout(onResize, 120); setTimeout(onResize, 400); };
    window.addEventListener("resize", onResize); window.addEventListener("orientationchange", onOrient);
    if (window.visualViewport) { window.visualViewport.addEventListener("resize", onResize); window.visualViewport.addEventListener("scroll", onResize); }
    var ro = window.ResizeObserver ? new ResizeObserver(function () { onResize(); }) : null; if (ro) ro.observe(root);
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

    lives = opts.livesLeft ? clamp(Math.round(opts.livesLeft), 1, maxLives) : maxLives; deaths = 0;
    layout(); build();
    sfx("start");
    draw();
    if (!opts.manual) raf = requestAnimationFrame(loop);

    var api = {
      destroy: function () {
        if (destroyed) return; destroyed = true;
        if (AUDIO) { AUDIO.duck(false); AUDIO.stopBgm(300); }
        cancelAnimationFrame(raf);
        window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku);
        window.removeEventListener("resize", onResize); window.removeEventListener("orientationchange", onOrient); document.removeEventListener("visibilitychange", onVis);
        if (window.visualViewport) { window.visualViewport.removeEventListener("resize", onResize); window.visualViewport.removeEventListener("scroll", onResize); }
        if (ro) ro.disconnect();
        root.remove();
      },
      pause: doPause, resume: doResume,
      // テスト用
      step: function (n) { for (var i = 0; i < (n || 1); i++) step(); draw(); },
      input: function (o) { Object.keys(o).forEach(function (k) { setKey(k, !!o[k]); }); },
      get state() { return { player: p, enemies: enemies, coins: coins, total: totalCoins, lives: lives, deaths: deaths, state: state, frames: frames, cam: cam.x, grid: grid, fx: fx, paused: paused, viewW: viewW, scale: scale, result: result, maxLives: maxLives, ghost: ghostT > 0, ghostT: ghostT, abCd: abCd, sMul: sMul, jMul: jMul, ability: abType, hasSkillBtn: !!skillBtn, dashG: dashG, warp: warp, area: ca, trailA: trailA, grenades: grenades, stompG: stompG, sleepRing: sleepRing, slowT: slowT, hitW: hitW, hitH: hitH, hitX: hox, hitY: hoy, blinkT: blinkT, cp: cp ? { x: cp.x, y: cp.y } : null, cpKeys: Object.keys(cpKeys), hip: p.hip, wallLock: p.wallLock, camY: cam.y, viewH: viewH, jVel: jVel }; }
    };
    return api;
  }

  window.ManabiGame = { JUMP_MAX: JUMP_MAX, jumpVel: jumpVel, ABILITIES: ABILITIES, abilityText: abilityText, STAT_MAX: 9, TS: TS, ROWS: ROWS, MINW: MINW, MAXW: MAXW, TILES: TILES, THEMES: THEMES, MAXROWS: MAXROWS, validate: validate, sample: sample, drawTile: drawTile, play: play };
})();
