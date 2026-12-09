// 舞台（テーブル）の配置計算と「次にやること」の文言。DOM に依存しない純粋関数。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BabanukiTable = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 席の配置：0 番（自分）が真下、以降は反時計回りに楕円上へ等間隔。
  // 1 番は自分の右手側になるので「右隣」と呼べる。座標は 0〜100（%）。
  function seatPositions(n, rx, ry) {
    rx = rx == null ? 38 : rx; ry = ry == null ? 36 : ry;
    var out = [];
    for (var i = 0; i < n; i++) {
      var a = Math.PI / 2 - (2 * Math.PI * i) / n; // 真下から反時計回り
      out.push({
        x: 50 + rx * Math.cos(a),
        y: 50 + ry * Math.sin(a),
        // 手札の向き（度）：席から卓の中心を向く。真下の席は 0
        facing: i === 0 ? 0 : Math.round((Math.atan2(50 - (50 + ry * Math.sin(a)), 50 - (50 + rx * Math.cos(a))) * 180) / Math.PI + 90 + 360) % 360
      });
    }
    return out;
  }

  // 扇型：count 枚を、枢軸（カードの下方 radius px）まわりに角度を振って並べる。
  // 戻り値は各カードの {angle(度), x, y(px, 中央基準), z}。中央が最も高く、左右へ弧を描いて下がる。
  function fanLayout(count, opts) {
    opts = opts || {};
    var step = opts.step == null ? 7 : opts.step;          // 1 枚あたりの角度
    var maxSpread = opts.maxSpread == null ? 70 : opts.maxSpread; // 全体の最大角度
    var radius = opts.radius == null ? 260 : opts.radius;
    if (count <= 0) return [];
    var spread = Math.min(maxSpread, step * (count - 1));
    var s = count > 1 ? spread / (count - 1) : 0;
    var out = [];
    for (var i = 0; i < count; i++) {
      var deg = (i - (count - 1) / 2) * s, rad = (deg * Math.PI) / 180;
      out.push({ angle: deg, x: radius * Math.sin(rad), y: radius * (1 - Math.cos(rad)), z: i });
    }
    return out;
  }

  // 「次にやること」を必ず一文で返す。
  // state: { players:[{name}], turn:index, me:index, target:index(引く相手), finished:bool }
  function instruction(state) {
    var p = state.players, me = state.me || 0;
    if (state.finished) return 'ゲーム終了です。結果を確認してください。';
    var who = p[state.turn].name;
    if (state.turn === me) {
      var t = p[state.target != null ? state.target : (me + 1) % p.length].name;
      return 'あなたの番です。右隣の' + t + 'さんのカードを1枚タップ';
    }
    var tgt = p[state.target != null ? state.target : (state.turn + 1) % p.length].name;
    var tname = (state.target != null ? state.target : (state.turn + 1) % p.length) === me ? 'あなた' : tgt + 'さん';
    return who + 'さんの番です。' + tname + 'から引いています。しばらくお待ちください';
  }

  return { seatPositions: seatPositions, fanLayout: fanLayout, instruction: instruction };
});
