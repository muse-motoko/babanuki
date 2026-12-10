// みんなでババ抜き：DOM非依存の純粋ロジック（ブラウザ／Node 両対応）
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BabanukiGame = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SUITS = ['S', 'H', 'D', 'C'];
  var JOKER_RANK = 0; // ジョーカーの数字は 0

  function isJoker(c) { return c.rank === JOKER_RANK; }

  // 52枚＋ジョーカー＝53枚
  function createDeck() {
    var deck = [];
    SUITS.forEach(function (s) {
      for (var r = 1; r <= 13; r++) deck.push({ rank: r, suit: s });
    });
    deck.push({ rank: JOKER_RANK, suit: 'J' });
    return deck;
  }

  // Fisher-Yates。rng は 0以上1未満を返す関数（テスト用に差し替え可）
  function shuffle(arr, rng) {
    rng = rng || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // 人数分に配る。端数は先頭の人から順に1枚多く
  function deal(deck, players) {
    if (!(players >= 2)) throw new Error('players must be >= 2');
    var hands = [];
    for (var i = 0; i < players; i++) hands.push([]);
    deck.forEach(function (c, k) { hands[k % players].push(c); });
    return hands;
  }

  // 同じ数字のペアを除去（3枚なら1枚残る）。ジョーカーはペアにならない
  function removePairs(hand) {
    var byRank = {};
    hand.forEach(function (c) { (byRank[c.rank] = byRank[c.rank] || []).push(c); });
    var rest = [], removed = [];
    Object.keys(byRank).forEach(function (r) {
      var list = byRank[r];
      if (Number(r) === JOKER_RANK) { rest = rest.concat(list); return; }
      var keep = list.length % 2;
      rest = rest.concat(list.slice(0, keep));
      removed = removed.concat(list.slice(keep));
    });
    // 元の並び順を保つ
    rest = hand.filter(function (c) { return rest.indexOf(c) >= 0; });
    return { hand: rest, removed: removed };
  }

  // 配り終えた直後（初期ペア除去「前」）の状態。phase='sort' の間は引けず、並べ替えだけできる
  function createDealt(players, rng) {
    var hands = deal(shuffle(createDeck(), rng), players);
    return { hands: hands, finished: [], turn: -1, loser: null, phase: 'sort' };
  }

  // 「そろえる時間」の終わり：各自の（並べ替え後の）手札から初期ペアを除去し、本編へ。
  // 戻り値は各人の「捨てられた札の位置（除去前の手札での添字）」
  function finishDeal(st) {
    var removedIdx = st.hands.map(function (h, i) {
      var r = removePairs(h);
      var gone = [];
      h.forEach(function (c, k) { if (r.hand.indexOf(c) < 0) gone.push(k); });
      st.hands[i] = r.hand;
      return gone;
    });
    st.phase = null;
    st.hands.forEach(function (h, i) { if (h.length === 0) st.finished.push(i); });
    st.turn = nextActive(st, -1);
    checkEnd(st);
    return removedIdx;
  }

  // ゲーム開始（一気に）。初期ペア除去と、その時点で0枚の人の上がり判定まで行う
  function createGame(players, rng) {
    var st = createDealt(players, rng);
    finishDeal(st);
    return st;
  }

  // 手札の並べ替え：order は「新しい並びの札」。いまの手札と中身（札の集合）が一致するときだけ反映する
  function sameKey(c) { return c.suit + ':' + c.rank; }
  function setOrder(st, p, order) {
    var cur = st.hands[p];
    if (!cur || !Array.isArray(order) || order.length !== cur.length) return false;
    var pool = {};
    cur.forEach(function (c) { pool[sameKey(c)] = c; });
    var out = [], seen = {};
    for (var i = 0; i < order.length; i++) {
      var o = order[i];
      if (!o || typeof o !== 'object') return false;
      var k = sameKey(o);
      if (!pool[k] || seen[k]) return false;
      seen[k] = true;
      out.push(pool[k]);
    }
    st.hands[p] = out;
    return true;
  }

  // 添字 from の札を to の位置へ動かした並びを返す（元は変えない）
  function moveItem(arr, from, to) {
    var a = arr.slice();
    if (!(from >= 0 && from < a.length && to >= 0 && to < a.length)) return a;
    a.splice(to, 0, a.splice(from, 1)[0]);
    return a;
  }

  function isActive(st, p) { return st.finished.indexOf(p) < 0; }

  // from の次の、上がっていない人（from 自身は最後の候補）。いなければ -1
  function nextActive(st, from) {
    var n = st.hands.length;
    for (var k = 1; k <= n; k++) {
      var p = (((from + k) % n) + n) % n;
      if (isActive(st, p)) return p;
    }
    return -1;
  }

  function checkEnd(st) {
    var active = st.hands.map(function (_, i) { return i; }).filter(function (i) { return isActive(st, i); });
    if (active.length === 1) {
      st.loser = active[0];
      st.turn = -1;
    }
    return st.loser !== null;
  }

  // 現在の手番の人が、隣（次の未上がりの人）から index 番目の札を引く
  function draw(st, index) {
    if (st.loser !== null) throw new Error('game is over');
    if (st.phase === 'sort') throw new Error('dealing phase');
    var me = st.turn;
    var from = nextActive(st, me);
    var src = st.hands[from];
    if (from === me || !(index >= 0 && index < src.length)) throw new Error('invalid draw');
    var card = src.splice(index, 1)[0];
    var mine = st.hands[me];
    var pair = null;
    for (var i = 0; i < mine.length; i++) {
      if (!isJoker(card) && mine[i].rank === card.rank) { pair = mine.splice(i, 1)[0]; break; }
    }
    if (!pair) mine.push(card);
    if (src.length === 0) st.finished.push(from);
    if (mine.length === 0) st.finished.push(me);
    var result = { player: me, from: from, card: card, pair: pair !== null,
                   finishedNow: [] };
    if (src.length === 0) result.finishedNow.push(from);
    if (mine.length === 0) result.finishedNow.push(me);
    if (!checkEnd(st)) st.turn = nextActive(st, me);
    result.loser = st.loser;
    return result;
  }

  // 順位（上がった順、最後に残った負けの人が最下位）。ゲーム終了後に完全な順位になる
  function ranking(st) {
    var r = st.finished.slice();
    if (st.loser !== null) r.push(st.loser);
    return r;
  }

  // CPU が手番のとき、隣の手札から何枚目を引くか（ランダム）
  function cpuPick(st, rng) {
    rng = rng || Math.random;
    var from = nextActive(st, st.turn);
    return Math.floor(rng() * st.hands[from].length);
  }

  // ---- あいことば ----
  // NFKC で全角英数・半角カナ等を統一 → NFC → 前後トリム → 小文字化
  function normalizePassphrase(s) {
    return String(s).normalize('NFKC').normalize('NFC').trim().toLowerCase();
  }

  function getSubtle() {
    var c = (typeof globalThis !== 'undefined' && globalThis.crypto) || null;
    return c && c.subtle ? c.subtle : null;
  }

  // SHA-256 の16進文字列（Promise）
  function sha256Hex(text) {
    var subtle = getSubtle();
    if (!subtle) return Promise.reject(new Error('crypto.subtle unavailable'));
    return subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    });
  }

  function hashPassphrase(s) { return sha256Hex(normalizePassphrase(s)); }

  // Peer ID = babanuki- ＋ ハッシュ先頭16桁
  function peerIdFromPassphrase(s) {
    return hashPassphrase(s).then(function (h) { return 'babanuki-' + h.slice(0, 16); });
  }

  // ---- オンライン（S7） ----
  var ROOM_MAX = 6, ROOM_MIN = 2;
  function canStart(n) { return n >= ROOM_MIN && n <= ROOM_MAX; }
  function canAddCpu(n) { return n < ROOM_MAX; }

  // 参加者 idx に見せてよい形の状態。他人の手札は中身を null に伏せる（枚数だけ残す）
  function viewFor(st, idx) {
    return {
      hands: st.hands.map(function (h, i) {
        return i === idx ? h.map(function (c) { return { rank: c.rank, suit: c.suit }; }) : h.map(function () { return null; });
      }),
      finished: st.finished.slice(), turn: st.turn, loser: st.loser, phase: st.phase || null
    };
  }

  // draw() の結果を idx 向けに整形。引いた人・引かれた人にだけ札の中身を見せる
  function eventFor(r, index, idx) {
    var involved = r.player === idx || r.from === idx;
    return {
      player: r.player, from: r.from, index: index, pair: r.pair,
      finishedNow: r.finishedNow.slice(), loser: r.loser,
      card: involved ? { rank: r.card.rank, suit: r.card.suit } : null
    };
  }

  return {
    ROOM_MAX: ROOM_MAX, ROOM_MIN: ROOM_MIN, canStart: canStart, canAddCpu: canAddCpu,
    viewFor: viewFor, eventFor: eventFor,
    JOKER_RANK: JOKER_RANK, isJoker: isJoker,
    createDeck: createDeck, shuffle: shuffle, deal: deal, removePairs: removePairs,
    createDealt: createDealt, finishDeal: finishDeal, setOrder: setOrder, moveItem: moveItem,
    createGame: createGame, nextActive: nextActive, draw: draw, ranking: ranking, cpuPick: cpuPick,
    normalizePassphrase: normalizePassphrase, sha256Hex: sha256Hex,
    hashPassphrase: hashPassphrase, peerIdFromPassphrase: peerIdFromPassphrase
  };
});
