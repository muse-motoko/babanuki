// カード描画（SVG）。数札 A〜10・裏面（S2）、絵札 J/Q/K 12種・ジョーカー（S3）。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Cards = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var W = 250, H = 350; // 縦横比 5:7
  var COLOR = { S: '#1a1a1a', C: '#1a1a1a', H: '#d0202c', D: '#d0202c' };

  // スート形状（原点中心、おおよそ ±50 の範囲）
  var SHAPES = {
    H: '<path d="M0,42 C-62,-5 -52,-46 -26,-46 C-10,-46 0,-35 0,-24 C0,-35 10,-46 26,-46 C52,-46 62,-5 0,42Z"/>',
    D: '<path d="M0,-52 L36,0 L0,52 L-36,0Z"/>',
    S: '<path d="M0,-48 C-62,4 -52,40 -26,40 C-10,40 -4,32 -3,25 C-4,38 -9,46 -17,50 L17,50 C9,46 4,38 3,25 C4,32 10,40 26,40 C52,40 62,4 0,-48Z"/>',
    C: '<circle cx="0" cy="-27" r="20"/><circle cx="-25" cy="11" r="20"/><circle cx="25" cy="11" r="20"/>' +
       '<circle cx="0" cy="4" r="13"/><path d="M-4,8 Q-3,38 -15,50 L15,50 Q3,38 4,8Z"/>'
  };

  // ピップ配置：x は左(L)・中(C)・右(R)の列、y は 75〜275 の座標（中心 175）。
  // y が 175 より下のピップは本物のトランプ同様に 180° 回転（上下反転）して描く。
  var X = { L: 80, C: 125, R: 170 };
  var ROWS4 = [75, 141.67, 208.33, 275];
  function col(c, ys) { return ys.map(function (y) { return [c, y]; }); }
  var LAYOUT = {
    1: [['C', 175]],
    2: col('C', [75, 275]),
    3: col('C', [75, 175, 275]),
    4: col('L', [75, 275]).concat(col('R', [75, 275])),
    5: col('L', [75, 275]).concat(col('R', [75, 275]), [['C', 175]]),
    6: col('L', [75, 175, 275]).concat(col('R', [75, 175, 275])),
    7: col('L', [75, 175, 275]).concat(col('R', [75, 175, 275]), [['C', 125]]),
    8: col('L', [75, 175, 275]).concat(col('R', [75, 175, 275]), [['C', 125], ['C', 225]]),
    9: col('L', ROWS4).concat(col('R', ROWS4), [['C', 175]]),
    10: col('L', ROWS4).concat(col('R', ROWS4), [['C', 108.33], ['C', 241.67]])
  };

  function rankLabel(r) { return r === 1 ? 'A' : r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : String(r); }

  function pipsOf(rank) {
    return (LAYOUT[rank] || []).map(function (p) {
      return { x: X[p[0]], y: p[1], flipped: p[1] > 175 };
    });
  }

  function shape(suit, x, y, scale, flipped, extra) {
    return '<g' + (extra || '') + ' transform="translate(' + x + ' ' + y + ')' +
      (flipped ? ' rotate(180)' : '') + ' scale(' + scale + ')" fill="' + COLOR[suit] + '">' + SHAPES[suit] + '</g>';
  }

  // 四隅の索引（数字＋小さいスート）。右下は 180° 回転
  function corner(suit, label) {
    var fs = label.length > 1 ? 40 : 46;
    var one = '<text x="0" y="0" text-anchor="middle" font-family="Georgia, \'Times New Roman\', serif" font-weight="bold" font-size="' + fs +
      '" fill="' + COLOR[suit] + '">' + label + '</text>' + shape(suit, 0, 22, 0.3, false);
    return '<g transform="translate(30 44)">' + one + '</g>' +
      '<g transform="translate(' + (W - 30) + ' ' + (H - 44) + ') rotate(180)">' + one + '</g>';
  }

  function frame(inner, extra) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '"' + (extra || '') + '>' + inner + '</svg>';
  }

  function faceBase() {
    return '<rect x="2" y="2" width="' + (W - 4) + '" height="' + (H - 4) + '" rx="14" fill="#fffef9" stroke="#555" stroke-width="3"/>';
  }


  // ---- 絵札 J/Q/K（S3） ----
  // スートごとの配色（衣装 main / 差し色 sub / 髪 hair）。黒いスートも色味で見分ける
  var PAL = {
    S: { main: '#2b4a9a', sub: '#aebfe8', hair: '#2a2a33', name: 'blue' },
    H: { main: '#b81e3a', sub: '#f2c14e', hair: '#6b3a1e', name: 'crimson' },
    D: { main: '#e48a14', sub: '#7a3b12', hair: '#d9b44a', name: 'orange' },
    C: { main: '#2f7d3c', sub: '#e8d27a', hair: '#a8481f', name: 'green' }
  };
  var SKIN = '#f7d6b0', GOLD = '#e8b923', INK = '#2a1f1a';

  function sp(d, fill, extra) { return '<path d="' + d + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"' + (extra || '') + '/>'; }

  // 上半分の人物（原点＝カード中央の区切り線、上が -y、範囲は x ±62・y -115〜0）
  function figureHalf(suit, rank) {
    var p = PAL[suit], o = '';
    // 持ち物（体の後ろ）
    if (rank === 11) { // J：ハルバード（斧槍）
      o += '<rect x="-50" y="-104" width="3.5" height="104" fill="#8a6a3a" stroke="' + INK + '" stroke-width="1"/>' +
           sp('M-48,-104 L-48,-84 L-34,-92Z', '#cfd6df') + sp('M-48,-98 L-60,-92 L-48,-84Z', '#cfd6df');
    } else if (rank === 12) { // Q：花
      o += '<path d="M48,0 Q44,-30 50,-58" fill="none" stroke="#3a7a32" stroke-width="3"/>' +
           '<g transform="translate(50 -62)"><circle r="9" fill="' + p.sub + '" stroke="' + INK + '" stroke-width="1.4"/>' +
           '<circle r="4" fill="' + p.main + '"/></g>' + sp('M46,-30 Q36,-36 40,-44 Q48,-40 46,-30Z', '#4aa03e');
    } else { // K：剣
      o += '<rect x="47" y="-98" width="5" height="70" fill="#dfe5ec" stroke="' + INK + '" stroke-width="1.2"/>' +
           sp('M47,-98 L49.5,-108 L52,-98Z', '#dfe5ec') +
           sp('M39,-28 L60,-28 L60,-23 L39,-23Z', GOLD) + sp('M47,-23 L52,-23 L52,-10 L47,-10Z', '#8a5a2a');
    }
    // 長い髪（Q は顔の後ろ）
    if (rank === 12) o += sp('M-23,-76 Q-30,-96 0,-98 Q30,-96 23,-76 L27,-40 Q14,-36 12,-50 L-12,-50 Q-14,-36 -27,-40Z', p.hair);
    // 胴・衣装
    o += sp('M-58,0 L-52,-34 Q-36,-52 -14,-54 L14,-54 Q36,-52 52,-34 L58,0Z', p.main);
    o += '<path d="M-52,-34 L-40,0 M52,-34 L40,0" stroke="' + p.sub + '" stroke-width="3" fill="none"/>';
    o += sp('M-58,0 L-58,-7 L58,-7 L58,0Z', p.sub); // 裾の帯
    o += sp('M-14,-54 L0,-28 L14,-54 L8,-54 L0,-40 L-8,-54Z', p.sub); // V字の襟
    o += '<g transform="translate(0 -20) scale(0.2)" fill="' + COLOR[suit] + '" stroke="#fff" stroke-width="6" data-emblem="1">' + SHAPES[suit] + '</g>';
    if (rank === 13) { // K：白い毛皮（アーミン）の肩掛け
      o += sp('M-40,-48 Q0,-34 40,-48 L46,-34 Q0,-18 -46,-34Z', '#fbfbfb');
      [-30, -15, 0, 15, 30].forEach(function (x) { o += '<path d="M' + x + ',-36 l0,6 M' + (x - 2) + ',-33 l4,0" stroke="#222" stroke-width="2"/>'; });
    }
    if (rank === 12) { // Q：レースの襟と首飾り
      o += '<path d="M-22,-52 Q0,-36 22,-52" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="3 2"/>' +
           '<g fill="' + GOLD + '" stroke="' + INK + '" stroke-width="1"><circle cx="-10" cy="-47" r="2.6"/><circle cx="0" cy="-44" r="3.2"/><circle cx="10" cy="-47" r="2.6"/></g>';
    }
    // 首・顔
    o += '<rect x="-6" y="-58" width="12" height="10" fill="' + SKIN + '" stroke="' + INK + '" stroke-width="1.2"/>';
    o += '<ellipse cx="0" cy="-72" rx="16" ry="19" fill="' + SKIN + '" stroke="' + INK + '" stroke-width="1.6" data-face="1"/>';
    // 目・眉・鼻・口
    o += '<g stroke="' + INK + '" stroke-width="1.6" fill="none" stroke-linecap="round">' +
         '<path d="M-11,-79 L-4,-80 M4,-80 L11,-79"/>' +
         '<path d="M-1,-74 Q-4,-66 0,-65"/></g>' +
         '<ellipse cx="-7" cy="-74" rx="2.4" ry="1.9" fill="' + INK + '"/><ellipse cx="7" cy="-74" rx="2.4" ry="1.9" fill="' + INK + '"/>';
    if (rank === 12) {
      o += '<path d="M-10,-77 L-12,-79 M10,-77 L12,-79" stroke="' + INK + '" stroke-width="1.4"/>' +
           '<path d="M-6,-60 Q0,-56 6,-60 Q0,-62 -6,-60Z" fill="#d6304a" stroke="' + INK + '" stroke-width="1"/>' +
           '<circle cx="-11" cy="-67" r="3" fill="#f3a0a0" opacity=".7"/><circle cx="11" cy="-67" r="3" fill="#f3a0a0" opacity=".7"/>' +
           '<circle cx="-17" cy="-64" r="2.4" fill="' + GOLD + '"/><circle cx="17" cy="-64" r="2.4" fill="' + GOLD + '"/>';
    } else {
      o += '<path d="M-5,-60 Q0,-58 5,-60" fill="none" stroke="' + INK + '" stroke-width="1.6" stroke-linecap="round"/>';
    }
    // 髪・ひげ・帽子／冠
    if (rank === 11) { // J：若者。短い髪と羽根つきベレー帽
      o += sp('M-17,-76 Q-20,-96 2,-96 Q20,-94 17,-76 Q12,-88 0,-87 Q-10,-87 -17,-76Z', p.hair);
      o += sp('M-22,-86 Q-18,-104 6,-102 Q24,-100 22,-86 Q0,-92 -22,-86Z', p.main);
      o += sp('M10,-98 Q30,-116 40,-104 Q28,-106 14,-92Z', p.sub);
      o += '<g transform="translate(-6 -94) scale(0.1)" fill="' + p.sub + '">' + SHAPES[suit] + '</g>';
    } else if (rank === 12) { // Q：小さな王冠
      o += sp('M-15,-86 L-18,-104 L-9,-95 L0,-108 L9,-95 L18,-104 L15,-86Z', GOLD);
      o += '<g transform="translate(0 -94) scale(0.1)" fill="' + COLOR[suit] + '">' + SHAPES[suit] + '</g>';
      o += '<circle cx="-18" cy="-104" r="2.2" fill="#fff"/><circle cx="18" cy="-104" r="2.2" fill="#fff"/><circle cx="0" cy="-108" r="2.4" fill="#fff"/>';
    } else { // K：立派なひげと大きな冠
      o += sp('M-16,-70 Q-20,-44 0,-40 Q20,-44 16,-70 Q12,-56 0,-56 Q-12,-56 -16,-70Z', p.hair);
      o += sp('M-9,-62 Q0,-67 9,-62 Q0,-59 -9,-62Z', p.hair); // 口ひげ
      o += sp('M-18,-84 Q-22,-96 -16,-96 L16,-96 Q22,-96 18,-84Q0,-90 -18,-84Z', p.hair);
      o += sp('M-21,-90 L-24,-112 L-12,-101 L0,-115 L12,-101 L24,-112 L21,-90Z', GOLD);
      o += '<rect x="-21" y="-92" width="42" height="5" fill="' + p.main + '" stroke="' + INK + '" stroke-width="1.2"/>';
      o += '<circle cx="-24" cy="-112" r="2.4" fill="#fff"/><circle cx="24" cy="-112" r="2.4" fill="#fff"/><circle cx="0" cy="-115" r="2.6" fill="#fff"/>';
    }
    return o;
  }

  function faceCardBody(suit, rank) {
    var p = PAL[suit];
    var half = figureHalf(suit, rank);
    return '<rect x="52" y="58" width="146" height="234" fill="#fdf1cf" stroke="' + p.main + '" stroke-width="3"/>' +
      '<rect x="57" y="63" width="136" height="224" fill="none" stroke="' + GOLD + '" stroke-width="1.5"/>' +
      '<g data-figure="up" transform="translate(125 175)">' + half + '</g>' +
      '<g data-figure="down" transform="translate(125 175) rotate(180)">' + half + '</g>' +
      '<path d="M57,175 L193,175" stroke="' + p.main + '" stroke-width="1.5"/>' +
      '<g transform="translate(125 175)"><circle r="7" fill="#fdf1cf" stroke="' + p.main + '" stroke-width="1.5"/>' +
      '<g transform="scale(0.1)" fill="' + COLOR[suit] + '">' + SHAPES[suit] + '</g></g>';
  }

  // ---- ジョーカー（道化師） ----
  function jokerBody() {
    var o = '', i;
    var defs = '<defs><radialGradient id="jk-bg" cx="50%" cy="48%" r="70%">' +
      '<stop offset="0" stop-color="#fff4a8"/><stop offset=".45" stop-color="#ffb13b"/><stop offset="1" stop-color="#b3157a"/></radialGradient>' +
      '<clipPath id="jk-clip"><rect x="10" y="10" width="' + (W - 20) + '" height="' + (H - 20) + '" rx="10"/></clipPath></defs>';
    o += '<rect x="10" y="10" width="' + (W - 20) + '" height="' + (H - 20) + '" rx="10" fill="url(#jk-bg)" stroke="' + GOLD + '" stroke-width="4"/>';
    o += '<g clip-path="url(#jk-clip)"><g transform="translate(125 175)" data-burst="1">';
    for (i = 0; i < 20; i++) o += '<path transform="rotate(' + (i * 18) + ')" d="M0,0 L-14,-260 L14,-260Z" fill="' + (i % 2 ? '#ffffff' : '#ff4fa3') + '" opacity=".28"/>';
    o += '</g></g>';
    o += '<rect x="16" y="16" width="' + (W - 32) + '" height="' + (H - 32) + '" rx="8" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 4"/>';
    // 星
    [[40, 110, 9], [212, 120, 8], [48, 250, 7], [206, 238, 10], [190, 60, 6]].forEach(function (s) {
      o += '<path transform="translate(' + s[0] + ' ' + s[1] + ') scale(' + s[2] / 10 + ')" d="M0,-10 L3,-3 L10,-3 L4.5,2 L6.5,9 L0,5 L-6.5,9 L-4.5,2 L-10,-3 L-3,-3Z" fill="#fff36b" stroke="#c2185b" stroke-width="1.2"/>';
    });
    // 紙吹雪
    var cols = ['#ff4fa3', '#2fb7ff', '#7cf05a', '#ffffff', '#7a2fc4'];
    for (i = 0; i < 44; i++) {
      var a = i * 2.399, r = 70 + (i * 37) % 70;
      o += '<circle cx="' + (125 + Math.cos(a) * r * 0.85).toFixed(1) + '" cy="' + (175 + Math.sin(a) * r * 1.25).toFixed(1) + '" r="' + (2 + i % 3) + '" fill="' + cols[i % 5] + '" stroke="' + INK + '" stroke-width=".6"/>';
    }
    o += '<g transform="translate(125 175)" data-jester="1">';
    // 衣装（左右で色違いの市松）
    o += sp('M-72,152 L-62,78 Q-30,58 0,60 Q30,58 62,78 L72,152Z', '#e0245e');
    o += sp('M0,60 Q30,58 62,78 L72,152 L0,152Z', '#1e5fd6');
    for (i = 0; i < 3; i++) {
      o += '<path d="M' + (-52 + i * 0) + ',' + (95 + i * 20) + ' l12,-10 l12,10 l-12,10Z" fill="#ffe23a" stroke="' + INK + '" stroke-width="1"/>';
      o += '<path d="M' + (28 + i * 0) + ',' + (95 + i * 20) + ' l12,-10 l12,10 l-12,10Z" fill="#ffe23a" stroke="' + INK + '" stroke-width="1"/>';
    }
    o += '<path d="M-14,98 l14,-12 l14,12 l-14,12Z M-14,130 l14,-12 l14,12 l-14,12Z" fill="#fff" stroke="' + INK + '" stroke-width="1"/>';
    // ひだ襟
    for (i = -4; i <= 4; i++) o += '<circle cx="' + (i * 9) + '" cy="' + (62 + Math.abs(i) * 1.5) + '" r="9" fill="#fff" stroke="' + INK + '" stroke-width="1.2"/>';
    // 顔
    o += '<ellipse cx="0" cy="18" rx="35" ry="40" fill="#fff4e6" stroke="' + INK + '" stroke-width="2" data-face="1"/>';
    // 帽子（三叉）
    o += sp('M-34,0 Q-52,-26 -88,-52 Q-96,-64 -82,-62 Q-50,-56 -24,-24Z', '#e0245e');
    o += sp('M34,0 Q52,-26 88,-52 Q96,-64 82,-62 Q50,-56 24,-24Z', '#1e5fd6');
    o += sp('M-26,-6 Q-30,-60 -2,-112 Q4,-120 8,-110 Q30,-60 26,-6Z', '#ffd23a');
    o += sp('M-36,4 Q0,-12 36,4 L34,-6 Q0,-22 -34,-6Z', '#7a2fc4');
    [[-84, -62], [84, -62], [3, -114]].forEach(function (b) {
      o += '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="9" fill="' + GOLD + '" stroke="' + INK + '" stroke-width="1.5"/>' +
           '<circle cx="' + (b[0] - 3) + '" cy="' + (b[1] - 3) + '" r="2.5" fill="#fff"/>';
    });
    // 目（ダイヤの化粧）・眉・頬・鼻・口
    o += '<path d="M-22,12 l9,-12 l9,12 l-9,12Z" fill="#1e5fd6" opacity=".85"/><path d="M4,12 l9,-12 l9,12 l-9,12Z" fill="#e0245e" opacity=".85"/>';
    o += '<circle cx="-13" cy="12" r="3.4" fill="' + INK + '"/><circle cx="13" cy="12" r="3.4" fill="' + INK + '"/>';
    o += '<path d="M-26,-4 Q-14,-14 -4,-5 M26,-4 Q14,-14 4,-5" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>';
    o += '<circle cx="-24" cy="32" r="6" fill="#ff6b8a" opacity=".7"/><circle cx="24" cy="32" r="6" fill="#ff6b8a" opacity=".7"/>';
    o += '<circle cx="0" cy="24" r="7" fill="#e0243a" stroke="' + INK + '" stroke-width="1.2"/>';
    o += '<path d="M-24,38 Q0,64 24,38 Q0,48 -24,38Z" fill="#c4142c" stroke="' + INK + '" stroke-width="1.6"/>';
    o += '<text x="0" y="145" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="22" fill="#fff" stroke="' + INK + '" stroke-width="1.2" paint-order="stroke">JOKER</text>';
    o += '</g>';
    // 四隅：星＋縦書き風の JOKER（右下は180°回転）
    var idx = '<g transform="translate(0 0)"><text x="0" y="0" transform="rotate(90)" font-family="Georgia, serif" font-weight="bold" font-size="17" fill="#b3157a" stroke="#fff" stroke-width="3" paint-order="stroke" letter-spacing="1">JOKER</text>' +
      '<path transform="translate(-2 -26) scale(1.2)" d="M0,-10 L3,-3 L10,-3 L4.5,2 L6.5,9 L0,5 L-6.5,9 L-4.5,2 L-10,-3 L-3,-3Z" fill="#ffd23a" stroke="#b3157a" stroke-width="1.2"/></g>';
    o += '<g transform="translate(34 70)">' + idx + '</g><g transform="translate(' + (W - 34) + ' ' + (H - 70) + ') rotate(180)">' + idx + '</g>';
    return defs + o;
  }

  // ---- ジョーカーのカスタム画像 ----
  // 受け付けるのは data URL（jpeg/png/webp）だけ。SVG へ埋め込むので形式と長さを厳密に検査する
  var JOKER_IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/]+={0,2}$/;
  var JOKER_IMG_MAX = 300000; // 文字数の上限（目安 200KB の画像の base64 に余裕を足した値）
  var jokerImage = null;
  var IMG = { x: 18, y: 25, w: 214, h: 300 }; // 絵柄のはめ込み枠（約 5:7）
  function validJokerImage(u) { return typeof u === 'string' && u.length <= JOKER_IMG_MAX && JOKER_IMG_RE.test(u); }
  function setJokerImage(u) { jokerImage = validJokerImage(u) ? u : null; return jokerImage !== null; }
  function getJokerImage() { return jokerImage; }

  // 枠（金縁）と四隅の「JOKER」索引は従来のまま、絵柄の部分だけ画像にする
  function jokerImageBody(img) {
    var o = '<defs><clipPath id="jk-img-clip"><rect x="' + IMG.x + '" y="' + IMG.y + '" width="' + IMG.w + '" height="' + IMG.h + '" rx="8"/></clipPath></defs>';
    o += '<rect x="10" y="10" width="' + (W - 20) + '" height="' + (H - 20) + '" rx="10" fill="#fff4a8" stroke="' + GOLD + '" stroke-width="4"/>';
    o += '<g clip-path="url(#jk-img-clip)"><rect x="' + IMG.x + '" y="' + IMG.y + '" width="' + IMG.w + '" height="' + IMG.h + '" fill="#eee"/>' +
      '<image data-joker-image="1" href="' + img + '" x="' + IMG.x + '" y="' + IMG.y + '" width="' + IMG.w + '" height="' + IMG.h + '" preserveAspectRatio="xMidYMid slice"/></g>';
    o += '<rect x="' + IMG.x + '" y="' + IMG.y + '" width="' + IMG.w + '" height="' + IMG.h + '" rx="8" fill="none" stroke="#fff" stroke-width="2.5"/>';
    o += '<rect x="16" y="16" width="' + (W - 32) + '" height="' + (H - 32) + '" rx="8" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 4"/>';
    // 中央下の札：誰が見てもジョーカーと分かるように
    o += '<g transform="translate(125 300)"><rect x="-44" y="-15" width="88" height="28" rx="14" fill="#b3157a" stroke="#fff" stroke-width="2.5"/>' +
      '<text x="0" y="6" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="18" fill="#fff" letter-spacing="1">JOKER</text></g>';
    var idx = '<g><text x="0" y="0" transform="rotate(90)" font-family="Georgia, serif" font-weight="bold" font-size="17" fill="#b3157a" stroke="#fff" stroke-width="3" paint-order="stroke" letter-spacing="1">JOKER</text>' +
      '<path transform="translate(-2 -26) scale(1.2)" d="M0,-10 L3,-3 L10,-3 L4.5,2 L6.5,9 L0,5 L-6.5,9 L-4.5,2 L-10,-3 L-3,-3Z" fill="#ffd23a" stroke="#b3157a" stroke-width="1.2"/></g>';
    o += '<g transform="translate(34 70)">' + idx + '</g><g transform="translate(' + (W - 34) + ' ' + (H - 70) + ') rotate(180)">' + idx + '</g>';
    return o;
  }

  // img を渡すとその画像で描く（ロビーのプレビュー用）。省略時は現在設定中の画像
  function jokerSVG(img) {
    var u = img === undefined ? jokerImage : (validJokerImage(img) ? img : null);
    if (u) {
      return frame(faceBase() + jokerImageBody(u), ' data-joker="1" data-suit="J" data-rank="0" data-custom="1"');
    }
    return frame('<rect x="2" y="2" width="' + (W - 4) + '" height="' + (H - 4) + '" rx="14" fill="#fffef9" stroke="#555" stroke-width="3"/>' +
      jokerBody(), ' data-joker="1" data-suit="J" data-rank="0"');
  }

  // 数札 A〜10・絵札 J/Q/K・ジョーカー（rank 0 / suit 'J'）
  function cardSVG(card) {
    if (card.rank === 0 || card.suit === 'J') return jokerSVG();
    var suit = card.suit, rank = card.rank, label = rankLabel(rank);
    var body = faceBase() + corner(suit, label);
    if (rank >= 1 && rank <= 10) {
      pipsOf(rank).forEach(function (p) {
        var scale = rank === 1 ? 1.1 : 0.4;
        body += shape(suit, p.x, p.y, scale, p.flipped, ' data-pip="1"');
      });
    } else {
      body += faceCardBody(suit, rank);
    }
    return frame(body, ' data-suit="' + suit + '" data-rank="' + rank + '"');
  }

  // 裏面：縁の枠＋菱形格子パターン＋中央のメダリオン
  function backSVG() {
    var defs =
      '<defs>' +
      '<pattern id="bk-lattice" width="20" height="20" patternUnits="userSpaceOnUse">' +
      '<rect width="20" height="20" fill="#1b3a6b"/>' +
      '<path d="M10,0 L20,10 L10,20 L0,10Z" fill="none" stroke="#8fb4e8" stroke-width="1.2"/>' +
      '<path d="M10,4 L16,10 L10,16 L4,10Z" fill="#c9a24a" fill-opacity="0.85"/>' +
      '<circle cx="10" cy="10" r="1.8" fill="#1b3a6b"/>' +
      '<circle cx="0" cy="0" r="1.6" fill="#e8eefc"/><circle cx="20" cy="0" r="1.6" fill="#e8eefc"/>' +
      '<circle cx="0" cy="20" r="1.6" fill="#e8eefc"/><circle cx="20" cy="20" r="1.6" fill="#e8eefc"/>' +
      '</pattern>' +
      '<clipPath id="bk-clip"><rect x="20" y="20" width="' + (W - 40) + '" height="' + (H - 40) + '" rx="6"/></clipPath>' +
      '</defs>';
    var star = '';
    for (var i = 0; i < 8; i++) {
      star += '<path transform="rotate(' + (i * 45) + ')" d="M0,-46 L9,-14 L0,-22 L-9,-14Z" fill="' + (i % 2 ? '#e8eefc' : '#c9a24a') + '" stroke="#1b3a6b" stroke-width="1"/>';
    }
    var body =
      '<rect x="2" y="2" width="' + (W - 4) + '" height="' + (H - 4) + '" rx="14" fill="#fffef9" stroke="#555" stroke-width="3"/>' +
      '<rect x="10" y="10" width="' + (W - 20) + '" height="' + (H - 20) + '" rx="9" fill="#1b3a6b" stroke="#c9a24a" stroke-width="2"/>' +
      '<rect x="20" y="20" width="' + (W - 40) + '" height="' + (H - 40) + '" rx="6" fill="url(#bk-lattice)"/>' +
      '<rect x="20" y="20" width="' + (W - 40) + '" height="' + (H - 40) + '" rx="6" fill="none" stroke="#e8eefc" stroke-width="2.5"/>' +
      '<rect x="26" y="26" width="' + (W - 52) + '" height="' + (H - 52) + '" rx="4" fill="none" stroke="#c9a24a" stroke-width="1.2"/>' +
      '<g transform="translate(125 175)">' +
      '<circle r="62" fill="#1b3a6b" stroke="#c9a24a" stroke-width="3"/>' +
      '<circle r="55" fill="none" stroke="#e8eefc" stroke-width="1.5" stroke-dasharray="3 3"/>' + star +
      '<circle r="9" fill="#1b3a6b" stroke="#e8eefc" stroke-width="2"/></g>';
    return frame(defs + body, ' data-back="1"');
  }

  return { WIDTH: W, HEIGHT: H, ASPECT: W / H, LAYOUT: LAYOUT, pipsOf: pipsOf, rankLabel: rankLabel, cardSVG: cardSVG, jokerSVG: jokerSVG, setJokerImage: setJokerImage, getJokerImage: getJokerImage, validJokerImage: validJokerImage, JOKER_IMAGE_AREA: IMG, backSVG: backSVG };
});
