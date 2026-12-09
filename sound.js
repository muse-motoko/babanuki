// 効果音：WebAudio 合成のみ（外部ファイルなし）。ブラウザ／Node 両対応。
// 音の中身は score()（純粋なデータ）で定義し、createSound() が AudioContext に鳴らす。
// AudioContext は差し替え可能（テストでは偽物を渡す）。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BabanukiSound = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var NAMES = ['deal', 'flip', 'pair', 'win', 'lose'];

  // 音階（Hz）
  var N = { C4: 261.63, E4: 329.63, G4: 392.0, A4: 440.0, C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5, D4: 293.66, F4: 349.23, B3: 246.94, G3: 196.0 };

  // 1音＝{ t:開始(秒), dur:長さ(秒), freq:Hz, type:波形, gain:音量(0〜1), to:終端Hz(任意・音程スライド) }
  function score(name) {
    switch (name) {
      case 'deal': // 配る：短いクリックを素早く連打
        return [0, 0.06, 0.12, 0.18].map(function (t, i) {
          return { t: t, dur: 0.05, freq: 900 + i * 120, to: 500, type: 'square', gain: 0.07 };
        });
      case 'flip': // めくる：ぱたっと上がって下がる
        return [{ t: 0, dur: 0.09, freq: 700, to: 300, type: 'triangle', gain: 0.16 },
                { t: 0.07, dur: 0.07, freq: 1200, to: 800, type: 'sine', gain: 0.07 }];
      case 'pair': // ペアが消える：きらっと上昇
        return [N.E5, N.G5, N.C6].map(function (f, i) {
          return { t: i * 0.07, dur: 0.16, freq: f, type: 'sine', gain: 0.16 };
        });
      case 'win': // 上がり：明るいファンファーレ
        return [N.C5, N.E5, N.G5, N.C6].map(function (f, i) {
          return { t: i * 0.11, dur: i === 3 ? 0.5 : 0.16, freq: f, type: 'triangle', gain: 0.2 };
        });
      case 'lose': // 負け：下がっていく
        return [N.A4, N.F4, N.D4, N.G3].map(function (f, i) {
          return { t: i * 0.18, dur: i === 3 ? 0.6 : 0.2, freq: f, type: 'sawtooth', gain: 0.1 };
        });
    }
    return [];
  }

  // 音を鳴らす係。makeCtx は AudioContext を作る関数（省略時はブラウザのもの）。
  function createSound(makeCtx, storage) {
    var ctx = null, on = true;
    try { if (storage && storage.getItem('babanuki-sound') === 'off') on = false; } catch (e) { /* 保存できなくても動く */ }

    function getCtx() {
      if (ctx) return ctx;
      try {
        if (!makeCtx) {
          var AC = typeof self !== 'undefined' && (self.AudioContext || self.webkitAudioContext);
          if (!AC) return null;
          makeCtx = function () { return new AC(); };
        }
        ctx = makeCtx();
      } catch (e) { ctx = null; }
      return ctx;
    }

    function tone(c, base, n) {
      var osc = c.createOscillator(), g = c.createGain();
      var t0 = base + n.t, t1 = t0 + n.dur;
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.freq, t0);
      if (n.to) osc.frequency.linearRampToValueAtTime(n.to, t1);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(n.gain, t0 + Math.min(0.01, n.dur / 2));
      g.gain.exponentialRampToValueAtTime(0.0001, t1);
      osc.connect(g); g.connect(c.destination);
      osc.start(t0); osc.stop(t1 + 0.02);
    }

    // 鳴らせたら true。OFF・未対応・失敗時は false（例外は外に出さない）
    function play(name) {
      if (!on || NAMES.indexOf(name) < 0) return false;
      try {
        var c = getCtx();
        if (!c) return false;
        if (c.state === 'suspended' && c.resume) c.resume();
        var base = c.currentTime + 0.01;
        score(name).forEach(function (n) { tone(c, base, n); });
        return true;
      } catch (e) { return false; }
    }

    function setEnabled(v) {
      on = !!v;
      try { if (storage) storage.setItem('babanuki-sound', on ? 'on' : 'off'); } catch (e) { /* 無視 */ }
      return on;
    }

    return { play: play, setEnabled: setEnabled, toggle: function () { return setEnabled(!on); }, isEnabled: function () { return on; } };
  }

  return { NAMES: NAMES, score: score, createSound: createSound };
});
