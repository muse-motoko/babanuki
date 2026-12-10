// node babanuki/test.js
'use strict';
const assert = require('assert');
const G = require('./game.js');
const C = require('./cards.js');

let pass = 0, fail = 0;
const queue = [];
function test(name, fn) { queue.push([name, fn]); }

// 再現可能な乱数
function lcg(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

test('53枚の構成（52枚＋ジョーカー1枚、重複なし）', () => {
  const d = G.createDeck();
  assert.strictEqual(d.length, 53);
  assert.strictEqual(d.filter(G.isJoker).length, 1);
  assert.strictEqual(new Set(d.map(c => c.suit + c.rank)).size, 53);
  for (let r = 1; r <= 13; r++) assert.strictEqual(d.filter(c => c.rank === r).length, 4);
});

test('シャッフルは枚数と中身を保つ', () => {
  const d = G.createDeck(), s = G.shuffle(d, lcg(1));
  assert.strictEqual(s.length, 53);
  assert.deepStrictEqual(s.map(c => c.suit + c.rank).sort(), d.map(c => c.suit + c.rank).sort());
  assert.notDeepStrictEqual(s, d);
});

test('配布：2〜8人で合計53枚、差は最大1枚、端数は先頭から', () => {
  for (let n = 2; n <= 8; n++) {
    const h = G.deal(G.shuffle(G.createDeck(), lcg(n)), n);
    assert.strictEqual(h.reduce((a, x) => a + x.length, 0), 53);
    const base = Math.floor(53 / n), extra = 53 % n;
    h.forEach((x, i) => assert.strictEqual(x.length, base + (i < extra ? 1 : 0)));
  }
});

test('ペア除去後、同じ数字は最大1枚ずつ', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const h = G.deal(G.shuffle(G.createDeck(), lcg(seed)), 4);
    h.forEach(hand => {
      const r = G.removePairs(hand);
      const cnt = {};
      r.hand.forEach(c => cnt[c.rank] = (cnt[c.rank] || 0) + 1);
      Object.values(cnt).forEach(v => assert.ok(v <= 1));
      assert.strictEqual(r.hand.length + r.removed.length, hand.length);
      assert.strictEqual(r.removed.length % 2, 0);
      assert.strictEqual(r.hand.some(G.isJoker), hand.some(G.isJoker));
    });
  }
});

test('createGame 直後：全員ペアなし、ジョーカーは全体で1枚', () => {
  const st = G.createGame(5, lcg(7));
  const all = [].concat(...st.hands);
  assert.strictEqual(all.filter(G.isJoker).length, 1);
  st.hands.forEach(h => {
    const ranks = h.filter(c => !G.isJoker(c)).map(c => c.rank);
    assert.strictEqual(new Set(ranks).size, ranks.length);
  });
});

test('ターンは上がった人を飛ばす', () => {
  const st = { hands: [[{ rank: 1, suit: 'S' }], [], [{ rank: 2, suit: 'S' }], [{ rank: 0, suit: 'J' }]], finished: [1], turn: 0, loser: null };
  assert.strictEqual(G.nextActive(st, 0), 2);
  const r = G.draw(st, 0); // 0 が 2 から引く
  assert.strictEqual(r.from, 2);
  assert.notStrictEqual(st.turn, 1);
});

test('引く：ペア成立で除去、手札0枚で上がり', () => {
  const st = { hands: [[{ rank: 5, suit: 'S' }, { rank: 9, suit: 'S' }], [{ rank: 5, suit: 'H' }], [{ rank: 0, suit: 'J' }]], finished: [], turn: 0, loser: null };
  const r = G.draw(st, 0);
  assert.ok(r.pair);
  assert.deepStrictEqual(st.hands[0], [{ rank: 9, suit: 'S' }]);
  assert.deepStrictEqual(r.finishedNow, [1]);
  assert.deepStrictEqual(st.finished, [1]);
  assert.strictEqual(st.turn, 2);
});

test('ランダム対戦を最後まで：最後の1人がジョーカー保持者で、全員の手札が整合', () => {
  for (let n = 2; n <= 8; n++) {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = lcg(seed * 100 + n);
      const st = G.createGame(n, rng);
      let guard = 0;
      while (st.loser === null) {
        assert.ok(++guard < 2000, 'ループ過多');
        assert.ok(!st.finished.includes(st.turn), '上がった人の手番');
        const from = G.nextActive(st, st.turn);
        G.draw(st, Math.floor(rng() * st.hands[from].length));
      }
      assert.strictEqual(st.finished.length, n - 1);
      assert.ok(st.hands[st.loser].some(G.isJoker), 'loser がジョーカーを持つ');
      assert.strictEqual(st.hands[st.loser].length, 1);
      st.finished.forEach(p => assert.strictEqual(st.hands[p].length, 0));
    }
  }
});

test('正規化：表記ゆれが同一ハッシュ・同一 Peer ID になる', async () => {
  const variants = ['Himitsu', '  himitsu  ', 'ＨＩＭＩＴＳＵ', 'ｈｉｍｉｔｓｕ　'];
  const ids = await Promise.all(variants.map(G.peerIdFromPassphrase));
  ids.forEach(id => assert.strictEqual(id, ids[0]));
  // NFC：「が」の分解形と合成形
  assert.strictEqual(G.normalizePassphrase('が'), 'が');
  assert.strictEqual(await G.hashPassphrase('が'), await G.hashPassphrase('が'));
  // 半角カナ
  assert.strictEqual(await G.hashPassphrase('ｱｲｳ'), await G.hashPassphrase('アイウ'));
  // 別のあいことばは別ID
  assert.notStrictEqual(await G.peerIdFromPassphrase('abc'), await G.peerIdFromPassphrase('abd'));
});

test('ハッシュ：SHA-256 の既知値と Peer ID 形式', async () => {
  assert.strictEqual(await G.sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.match(await G.peerIdFromPassphrase('abc'), /^babanuki-ba7816bf8f01cfea$/);
});

test('カード：数札のピップ数が各ランクの枚数と一致（A〜10 × 4スート）', () => {
  ['S', 'H', 'D', 'C'].forEach(suit => {
    for (let r = 1; r <= 10; r++) {
      const svg = C.cardSVG({ rank: r, suit });
      assert.strictEqual((svg.match(/data-pip="1"/g) || []).length, r, suit + r);
      assert.strictEqual(C.pipsOf(r).length, r);
    }
  });
});

test('カード：ピップ配置（下半分は反転、左右対称、範囲内）', () => {
  for (let r = 1; r <= 10; r++) {
    const p = C.pipsOf(r);
    p.forEach(q => {
      assert.strictEqual(q.flipped, q.y > 175);
      assert.ok(q.x >= 0 && q.x <= C.WIDTH && q.y >= 0 && q.y <= C.HEIGHT);
    });
    const left = p.filter(q => q.x < 125).length, right = p.filter(q => q.x > 125).length;
    assert.strictEqual(left, right);
    assert.strictEqual(new Set(p.map(q => q.x + ',' + q.y)).size, r, '重複なし');
  }
  assert.strictEqual(C.pipsOf(9).filter(q => q.x === 125).length, 1);
  assert.strictEqual(C.pipsOf(10).filter(q => q.x === 125).length, 2);
  assert.strictEqual(C.pipsOf(1).filter(q => q.flipped).length, 0);
  assert.strictEqual(C.pipsOf(6).filter(q => q.flipped).length, 2);
});

test('カード：色分け（ハート・ダイヤ＝赤、スペード・クラブ＝黒）と縦横比 5:7', () => {
  assert.ok(C.cardSVG({ rank: 5, suit: 'H' }).includes('#d0202c'));
  assert.ok(C.cardSVG({ rank: 5, suit: 'D' }).includes('#d0202c'));
  ['S', 'C'].forEach(s => assert.ok(!C.cardSVG({ rank: 5, suit: s }).includes('#d0202c')));
  assert.ok(Math.abs(C.ASPECT - 5 / 7) < 1e-9);
  assert.ok(C.cardSVG({ rank: 3, suit: 'S' }).includes('viewBox="0 0 250 350"'));
});

test('カード裏面：模様（pattern）と縁の枠がある', () => {
  const b = C.backSVG();
  assert.ok(b.includes('<pattern') && b.includes('url(#bk-lattice)'));
  assert.ok((b.match(/<rect/g) || []).length >= 4);
  assert.ok(!b.includes('data-pip'));
});

test('絵札：12種（4スート×J/Q/K）が文字だけでなく顔・衣装のイラストで描かれる', () => {
  const seen = new Set();
  ['S', 'H', 'D', 'C'].forEach(suit => [11, 12, 13].forEach(rank => {
    const svg = C.cardSVG({ rank, suit });
    assert.ok(svg.includes('data-face="1"'), '顔がある ' + suit + rank);
    assert.ok(svg.includes('data-emblem="1"'), '衣装の紋章がある ' + suit + rank);
    assert.ok((svg.match(/<path/g) || []).length >= 25, '描き込みが十分 ' + suit + rank);
    assert.ok(svg.includes('data-figure="up"') && svg.includes('data-figure="down"'), '上下対称の人物 ' + suit + rank);
    assert.ok(!/font-size="110"/.test(svg), '大きな文字だけの仮表示ではない');
    assert.ok(svg.length > 4000, 'SVG が小さすぎる ' + suit + rank);
    seen.add(svg);
  }));
  assert.strictEqual(seen.size, 12, '12種すべて異なる');
});

test('絵札：J/Q/K はスートごとに色が違い、ランクごとに装い（帽子・冠・ひげ）が違う', () => {
  const pal = { S: '#2b4a9a', H: '#b81e3a', D: '#e48a14', C: '#2f7d3c' };
  Object.keys(pal).forEach(suit => {
    [11, 12, 13].forEach(rank => assert.ok(C.cardSVG({ rank, suit }).includes(pal[suit]), suit + rank + ' のスート色'));
    Object.keys(pal).filter(o => o !== suit).forEach(o => assert.ok(!C.cardSVG({ rank: 12, suit }).includes(pal[o])));
  });
  const body = r => C.cardSVG({ rank: r, suit: 'H' }).replace(/ data-rank="\d+"/, '');
  assert.notStrictEqual(body(11), body(12));
  assert.notStrictEqual(body(12), body(13));
  assert.notStrictEqual(body(11), body(13));
  // K のみ白い毛皮の肩掛け、Q のみ花、J のみ斧槍
  assert.ok(C.cardSVG({ rank: 13, suit: 'S' }).includes('#fbfbfb'));
  assert.ok(!C.cardSVG({ rank: 11, suit: 'S' }).includes('#fbfbfb'));
});

test('絵札：四隅の索引と色分け（赤＝ハート・ダイヤ）が保たれる', () => {
  ['J', 'Q', 'K'].forEach((l, i) => assert.ok(C.cardSVG({ rank: 11 + i, suit: 'S' }).includes('>' + l + '</text>')));
  assert.ok(C.cardSVG({ rank: 13, suit: 'D' }).includes('#d0202c'));
  assert.ok(C.cardSVG({ rank: 11, suit: 'S' }).includes('viewBox="0 0 250 350"'));
});

test('ジョーカー：存在し、絵札より派手（描き込みが多い）', () => {
  const j = C.cardSVG({ rank: 0, suit: 'J' });
  assert.strictEqual(j, C.jokerSVG());
  assert.ok(j.includes('data-joker="1"') && j.includes('JOKER'));
  assert.ok(j.includes('data-jester="1"') && j.includes('data-face="1"'));
  assert.ok(j.includes('<radialGradient'), '背景のグラデーション');
  assert.ok(j.includes('data-burst="1"'), '放射状の背景');
  const count = s => (s.match(/<(path|circle|ellipse|rect)/g) || []).length;
  ['S', 'H', 'D', 'C'].forEach(suit => [11, 12, 13].forEach(rank =>
    assert.ok(count(j) > count(C.cardSVG({ rank, suit })), 'ジョーカーが最も描き込まれている')));
  assert.ok(!j.includes('data-pip'));
  assert.ok(j.includes('viewBox="0 0 250 350"'));
});

test('全53枚が描画でき、すべて別の絵になる（デッキと一致）', () => {
  const d = G.createDeck();
  const svgs = new Set(d.map(c => C.cardSVG(c)));
  assert.strictEqual(svgs.size, 53);
  d.forEach(c => assert.ok(/^<svg[\s\S]*<\/svg>$/.test(C.cardSVG(c))));
});

const T = require('./table.js');

test('席の配置：自分は真下、人数ぶん等間隔、全員が卓の内側', () => {
  for (let n = 2; n <= 8; n++) {
    const s = T.seatPositions(n);
    assert.strictEqual(s.length, n);
    assert.ok(Math.abs(s[0].x - 50) < 1e-9 && s[0].y > 50 && s[0].facing === 0);
    s.forEach(p => assert.ok(p.x > 0 && p.x < 100 && p.y > 0 && p.y < 100));
    assert.strictEqual(new Set(s.map(p => p.x.toFixed(3) + ',' + p.y.toFixed(3))).size, n, '席が重ならない');
  }
  const s4 = T.seatPositions(4);
  assert.ok(s4[1].x > 50, '1番は右隣');
  assert.ok(s4[2].y < 50, '2番は向かい（上）');
  assert.ok(s4[3].x < 50);
  assert.strictEqual(s4[2].facing, 180);
});

test('扇型：枚数・左右対称・中央が最も高い・全体角に上限', () => {
  assert.deepStrictEqual(T.fanLayout(0), []);
  const one = T.fanLayout(1);
  assert.strictEqual(one.length, 1);
  assert.ok(one[0].angle === 0 && one[0].x === 0 && one[0].y === 0);
  for (const n of [2, 5, 13, 27]) {
    const f = T.fanLayout(n);
    assert.strictEqual(f.length, n);
    for (let i = 0; i < n; i++) {
      assert.ok(Math.abs(f[i].angle + f[n - 1 - i].angle) < 1e-9, '角度が左右対称');
      assert.ok(Math.abs(f[i].x + f[n - 1 - i].x) < 1e-9);
      assert.ok(Math.abs(f[i].y - f[n - 1 - i].y) < 1e-9);
      assert.strictEqual(f[i].z, i, '右のカードが上に重なる');
    }
    assert.ok(f[n - 1].angle - f[0].angle <= 70 + 1e-9);
    const minY = Math.min(...f.map(p => p.y));
    assert.ok(Math.abs(f[Math.floor((n - 1) / 2)].y - minY) < 1e-9);
  }
});

test('次にやること：常に一文、自分の番と他人の番で変わる', () => {
  const players = [{ name: 'あなた' }, { name: 'ゆうと' }, { name: 'さくら' }];
  const mine = T.instruction({ players, me: 0, turn: 0 });
  assert.ok(mine.includes('あなたの番') && mine.includes('タップ') && mine.includes('ゆうと'));
  const other = T.instruction({ players, me: 0, turn: 1 });
  assert.ok(other.includes('ゆうとさんの番') && other.includes('待ち'));
  assert.ok(T.instruction({ players, me: 0, turn: 2 }).includes('あなたから引いて'));
  assert.ok(T.instruction({ players, me: 0, turn: 0, finished: true }).includes('終了'));
  [mine, other].forEach(m => assert.strictEqual(m.split('。').filter(Boolean).length >= 1, true));
});

test('S5 順位：上がった順＋最後が負け。CPU選択で最後まで遊べる', () => {
  for (let n = 2; n <= 8; n++) {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = lcg(seed * 7 + n);
      const st = G.createGame(n, rng);
      let guard = 0;
      while (st.loser === null) {
        assert.ok(++guard < 2000);
        const from = G.nextActive(st, st.turn);
        const idx = G.cpuPick(st, rng);
        assert.ok(Number.isInteger(idx) && idx >= 0 && idx < st.hands[from].length);
        G.draw(st, idx);
      }
      const rk = G.ranking(st);
      assert.strictEqual(rk.length, n);
      assert.strictEqual(new Set(rk).size, n, '全員が1回ずつ');
      assert.strictEqual(rk[n - 1], st.loser, '最下位はジョーカー保持者');
      assert.ok(st.hands[st.loser].some(G.isJoker));
    }
  }
});

test('S5 ジョーカーを引いてもペアにならず手札に残る', () => {
  const st = { hands: [[{ rank: 5, suit: 'S' }], [{ rank: 0, suit: 'J' }, { rank: 5, suit: 'H' }], [{ rank: 9, suit: 'S' }]], finished: [], turn: 0, loser: null };
  const r = G.draw(st, 0);
  assert.ok(!r.pair);
  assert.strictEqual(st.hands[0].length, 2);
  assert.ok(st.hands[0].some(G.isJoker));
});

test('S5 index.html：トップ画面（部屋を作る／入る・ニックネーム・あいことば・CPUと対戦）と結果画面・もう一度がある', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, 'index.html'), 'utf8');
  ['id="nick"', 'id="pass"', '部屋を作る', '部屋に入る', 'CPUと対戦', 'id="result"', 'もう一度', 'id="message"'].forEach(k => assert.ok(html.includes(k), k));
  ['game.js', 'cards.js', 'table.js'].forEach(f => assert.ok(html.includes('src="' + f + '"'), f));
  assert.ok(!html.includes('ゲーム接続は次のステップ'), '仮の画面イメージ表記は残さない');
});

// ---- S6 音と演出 ----
const SND = require('./sound.js');
function fakeCtx() {
  const log = { osc: 0, started: 0, connected: 0 };
  const param = () => ({ setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  return { log, state: 'running', currentTime: 0, destination: {}, resume() {},
    createOscillator() { log.osc++; return { type: '', frequency: param(), connect() { log.connected++; }, start() { log.started++; }, stop() {} }; },
    createGain() { return { gain: param(), connect() { log.connected++; } }; } };
}
function memStore() { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; }

test('S6 音：5種類すべて、音符が1つ以上あり値が正しい', () => {
  assert.deepStrictEqual(SND.NAMES, ['deal', 'flip', 'pair', 'win', 'lose']);
  SND.NAMES.forEach(n => {
    const sc = SND.score(n);
    assert.ok(sc.length >= 1, n);
    sc.forEach(x => {
      assert.ok(x.t >= 0 && x.dur > 0 && x.freq > 0 && x.gain > 0 && x.gain <= 1, n);
      assert.ok(['sine', 'square', 'sawtooth', 'triangle'].includes(x.type), n);
    });
  });
  assert.deepStrictEqual(SND.score('nothing'), []);
});

test('S6 音：play は例外なく動き、音符の数だけ発音する', () => {
  const c = fakeCtx(), s = SND.createSound(() => c, memStore());
  SND.NAMES.forEach(n => {
    const before = c.log.started;
    assert.strictEqual(s.play(n), true, n);
    assert.strictEqual(c.log.started - before, SND.score(n).length, n);
  });
  assert.strictEqual(s.play('unknown'), false);
});

test('S6 音：OFF では鳴らず、ON に戻すと鳴る。設定は保存される', () => {
  const c = fakeCtx(), st = memStore(), s = SND.createSound(() => c, st);
  assert.strictEqual(s.isEnabled(), true);
  assert.strictEqual(s.toggle(), false);
  assert.strictEqual(s.play('pair'), false);
  assert.strictEqual(c.log.osc, 0);
  assert.strictEqual(SND.createSound(() => c, st).isEnabled(), false, '再読み込み後もOFF');
  assert.strictEqual(s.toggle(), true);
  assert.strictEqual(s.play('pair'), true);
});

test('S6 音：AudioContext が無い／壊れていても例外を出さない', () => {
  assert.strictEqual(SND.createSound(null, null).play('win'), false);
  assert.strictEqual(SND.createSound(() => { throw new Error('x'); }, null).play('win'), false);
  assert.strictEqual(SND.createSound(() => ({}), null).play('win'), false);
});

test('S6 index.html：音ボタン・sound.js・演出（めくり／ペア／上がり／負け）がある', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, 'index.html'), 'utf8');
  ['id="sound"', 'src="sound.js"', 'flyCard', 'pairEffect', 'bannerShow', "S.play('deal')", "S.play('flip')", "S.play('pair')", "S.play('win')", "S.play('lose')", 'prefers-reduced-motion'].forEach(k => assert.ok(html.includes(k), k));
  assert.ok(!/<audio|new Audio|\.mp3|\.wav|\.ogg/.test(html), '外部の音声ファイルは使わない');
});

test('S7 あいことば→Peer ID：同じ言葉は常に同じ、形式は babanuki-＋16桁16進', async () => {
  const a = await G.peerIdFromPassphrase('ひみつ'), b = await G.peerIdFromPassphrase('ひみつ');
  assert.strictEqual(a, b);
  assert.ok(/^babanuki-[0-9a-f]{16}$/.test(a), a);
  assert.notStrictEqual(a, await G.peerIdFromPassphrase('ひみつ2'));
});

test('S7 あいことば：表記ゆれ（全角半角・大小文字・前後空白・半角カナ）は同じ部屋になる', async () => {
  const base = await G.peerIdFromPassphrase('Apple123');
  for (const v of ['apple123', 'ＡＰＰＬＥ１２３', '  Apple123  ', '　apple123　', 'APPLE123'])
    assert.strictEqual(await G.peerIdFromPassphrase(v), base, JSON.stringify(v));
  assert.strictEqual(await G.peerIdFromPassphrase('ｱｲｳ'), await G.peerIdFromPassphrase('アイウ'));
  assert.notStrictEqual(await G.peerIdFromPassphrase('apple 123'), base, '途中の空白は別の言葉');
});

test('S7 SHA-256 は既知の値と一致する（abc）', async () => {
  assert.strictEqual(await G.sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('S7 人数制限：2〜6人で開始可、CPU追加は6人未満まで', () => {
  assert.strictEqual(G.ROOM_MAX, 6);
  [0, 1, 7].forEach(n => assert.strictEqual(G.canStart(n), false, String(n)));
  [2, 3, 4, 5, 6].forEach(n => assert.strictEqual(G.canStart(n), true, String(n)));
  assert.strictEqual(G.canAddCpu(5), true);
  assert.strictEqual(G.canAddCpu(6), false);
});

test('S7 ゲストへ送る状態：他人の手札の中身は含まれず、枚数は一致する', () => {
  const st = G.createGame(4, lcg(7));
  for (let me = 0; me < 4; me++) {
    const v = G.viewFor(st, me);
    v.hands.forEach((h, i) => {
      assert.strictEqual(h.length, st.hands[i].length);
      if (i === me) assert.deepStrictEqual(h, st.hands[i]);
      else assert.ok(h.every(c => c === null), 'hidden');
    });
    assert.ok(!JSON.stringify(v).includes('"J"') || st.hands[me].some(G.isJoker), 'ジョーカーが漏れない');
  }
});

test('S7 引いた結果：当事者以外には札の中身を送らない。JSON往復しても同じ', () => {
  const st = G.createGame(4, lcg(3));
  const drawer = st.turn, from = G.nextActive(st, drawer);
  const r = G.draw(st, 0);
  for (let i = 0; i < 4; i++) {
    const ev = JSON.parse(JSON.stringify(G.eventFor(r, 0, i)));
    if (i === drawer || i === from) assert.deepStrictEqual(ev.card, { rank: r.card.rank, suit: r.card.suit });
    else assert.strictEqual(ev.card, null);
    assert.strictEqual(ev.player, drawer); assert.strictEqual(ev.from, from); assert.strictEqual(ev.index, 0);
  }
});

test('S7 切断してCPUが引き継ぐ：全員CPUの1ゲームが必ず終わる（手札・順番は変わらない）', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const rng = lcg(seed), st = G.createGame(2 + (seed % 5), rng);
    let n = 0;
    while (st.loser === null && n++ < 2000) G.draw(st, G.cpuPick(st, rng));
    assert.notStrictEqual(st.loser, null);
    assert.strictEqual(G.ranking(st).length, st.hands.length);
  }
});

test('S7 index.html：PeerJS（CDN）・ロビー・ホスト退出表示・CPU戦フォールバックがある', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, 'index.html'), 'utf8');
  ['unpkg.com/peerjs', 'id="lobby"', 'id="start"', 'id="addcpu"', 'ホストが退出しました', 'CPUと対戦', 'peerIdFromPassphrase', 'normalizePassphrase', 'unavailable-id', 'peer-unavailable'].forEach(k => assert.ok(html.includes(k), k));
  assert.ok(!html.includes('次のステップで対応'), '未対応メッセージは残さない');
  assert.ok(/<script src="game\.js">/.test(html));
});

test('S8 名前ラベル・光のリングは入力を妨げない（pointer-events:none）／引ける席は前面', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, 'index.html'), 'utf8');
  const rule = sel => { const m = html.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}')); return m ? m[1] : ''; };
  assert.ok(/pointer-events:\s*none/.test(rule('.seat .name')), '.name');
  assert.ok(/pointer-events:\s*none/.test(rule('.seat.active::before')), 'リング');
  assert.ok(/pointer-events:\s*none/.test(rule('.card::after')), 'カードの影');
  assert.ok(/z-index:\s*\d+/.test(rule('.seat.pickable')), 'pickable 前面');
});

test('T-014 createDealt：除去前の手札を配り、phase=sort の間は引けない', () => {
  const st = G.createDealt(4, lcg(5));
  assert.strictEqual(st.phase, 'sort');
  assert.strictEqual(st.hands.reduce((a, h) => a + h.length, 0), 53);
  assert.throws(() => G.draw(st, 0));
  assert.strictEqual(G.viewFor(st, 0).phase, 'sort');
});

test('T-014 finishDeal は createGame と同じ結果になり、捨てた札の位置を返す', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const n = 2 + (seed % 6);
    const a = G.createDealt(n, lcg(seed)), before = a.hands.map(h => h.slice());
    const removed = G.finishDeal(a), b = G.createGame(n, lcg(seed));
    assert.deepStrictEqual(a, b);
    assert.strictEqual(a.phase, null);
    before.forEach((h, i) => {
      assert.strictEqual(removed[i].length + a.hands[i].length, h.length);
      assert.strictEqual(removed[i].length % 2, 0);
      assert.deepStrictEqual(h.filter((_, k) => removed[i].indexOf(k) < 0), a.hands[i]);
    });
  }
});

test('T-014 並べ替え：札の集合は変わらず、並び順が状態へ反映される。不正な並びは拒否', () => {
  const st = G.createDealt(3, lcg(9));
  const before = st.hands[0].map(c => c.suit + c.rank);
  const order = G.moveItem(st.hands[0], 0, st.hands[0].length - 1);
  assert.strictEqual(order.length, before.length);
  assert.ok(G.setOrder(st, 0, JSON.parse(JSON.stringify(order))));
  assert.deepStrictEqual(st.hands[0].map(c => c.suit + c.rank), order.map(c => c.suit + c.rank));
  assert.deepStrictEqual(st.hands[0].map(c => c.suit + c.rank).sort(), before.slice().sort());
  assert.deepStrictEqual(G.viewFor(st, 0).hands[0].map(c => c.suit + c.rank), order.map(c => c.suit + c.rank));
  const keep = st.hands[0].slice();
  assert.ok(!G.setOrder(st, 0, keep.slice(1)));
  assert.ok(!G.setOrder(st, 0, keep.map((c, i) => i === 0 ? keep[1] : c)));
  assert.ok(!G.setOrder(st, 0, st.hands[1]));
  assert.ok(!G.setOrder(st, 0, null));
  assert.deepStrictEqual(st.hands[0], keep);
});

test('T-014 並べ替え後も他人には伏せたまま。位置どおりに引ける・最後まで進む', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const rng = lcg(seed), st = G.createGame(2 + (seed % 5), rng);
    st.hands.forEach((h, i) => G.setOrder(st, i, G.moveItem(h, 0, h.length - 1)));
    st.hands.forEach((_, me) => {
      const v = G.viewFor(st, me);
      v.hands.forEach((h, i) => { if (i !== me) h.forEach(c => assert.strictEqual(c, null)); });
    });
    const from = G.nextActive(st, st.turn), want = st.hands[from][1];
    const r = G.draw(st, 1);
    assert.strictEqual(r.card, want);
    let n = 0;
    while (st.loser === null && n++ < 2000) G.draw(st, G.cpuPick(st, rng));
    assert.notStrictEqual(st.loser, null);
  }
});

test('T-014 index.html：そろえる時間・並べ替えの仕組みがある', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, 'index.html'), 'utf8');
  ['createDealt', 'finishDeal', 'endSort', 'playClear', 'commitMove', "t === 'order'", 'pointerdown', 'id="skip"'].forEach(k => assert.ok(html.includes(k), k));
});

// ---- T-014 ジョーカー画像 ----
const PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
test('T-014 ジョーカー画像：未設定は従来の絵柄、設定すると枠と JOKER 索引を残して画像をはめ込む', () => {
  C.setJokerImage(null);
  const def = C.jokerSVG();
  assert.ok(!def.includes('<image') && def.includes('jk-bg'));
  assert.strictEqual(C.setJokerImage(PX), true);
  const j = C.cardSVG({ suit: 'J', rank: 0 });
  assert.ok(j.includes('<image') && j.includes(PX) && j.includes('data-joker="1"'));
  assert.ok(j.includes('JOKER') && j.includes('stroke="#e8b923"'), '枠と索引が残る');
  const a = C.JOKER_IMAGE_AREA; assert.ok(Math.abs(a.w / a.h - 5 / 7) < 0.02, '5:7');
  assert.ok(C.jokerSVG(null) === def && C.jokerSVG(PX) === j, 'プレビュー用の引数');
  C.setJokerImage(null);
  assert.strictEqual(C.jokerSVG(), def, '元に戻す');
});
test('T-014 ジョーカー画像：不正な値（他形式・スクリプト・巨大）は受け付けない', () => {
  ['', null, 123, 'http://example.com/a.png', 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    'data:image/png;base64,AAAA" onload="x', 'data:image/png;base64,' + 'A'.repeat(300001)].forEach(v => {
    assert.strictEqual(C.setJokerImage(v), false);
    assert.strictEqual(C.getJokerImage(), null);
  });
});
test('T-014 index.html：ロビーの設定UI・縮小・保存・開始時の送信がある', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, 'index.html'), 'utf8');
  ['accept="image/*"', 'canvas', 'localStorage', '元に戻す', 'm.joker = myJoker', 'Cards.setJokerImage(m.joker)', 'jset-slot'].forEach(k => assert.ok(html.includes(k), k));
});

(async () => {
  for (const [name, fn] of queue) {
    try { await fn(); pass++; console.log('ok   ' + name); }
    catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e && e.message)); }
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
