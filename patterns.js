// ============================================================
// patterns.js - 掼蛋牌型识别与比较（核心逻辑）
// ============================================================

const SUITS = ['♠', '♥', '♣', '♦'];
const RANK_DISPLAY = { 3:'3',4:'4',5:'5',6:'6',7:'7',8:'8',9:'9',10:'10',11:'J',12:'Q',13:'K',14:'A',15:'2' };
const JOKER_SMALL = 16;
const JOKER_BIG = 17;

// 牌型常量
const TYPE = {
  SINGLE: 'single',           // 单张
  PAIR: 'pair',               // 对子
  TRIPLE: 'triple',           // 三张
  TRIPLE_PAIR: 'triple_pair', // 三带二
  STRAIGHT: 'straight',       // 顺子 5+
  PAIR_STRAIGHT: 'pair_straight', // 连对 3+
  TRIPLE_SEQ: 'triple_seq',   // 钢板/三顺 2+
  TRIPLE_SEQ_PAIRS: 'triple_seq_pairs', // 三同顺带对
  BOMB: 'bomb',               // 炸弹 4+
  ROCKET: 'rocket',           // 王炸
};

const TYPE_NAMES = {
  single: '单张', pair: '对子', triple: '三张',
  triple_pair: '三带二', straight: '顺子',
  pair_straight: '连对', triple_seq: '钢板',
  triple_seq_pairs: '三同顺带对', bomb: '💣炸弹',
  rocket: '🚀王炸',
};

const TYPE_DESC = {
  single: '任意一张牌',
  pair: '两张相同点数的牌',
  triple: '三张相同点数的牌',
  triple_pair: '三张相同点数 + 一对（共5张）',
  straight: '五张或以上连续单牌（3到A，不含2和王）',
  pair_straight: '三对或以上连续的对子（如778899）',
  triple_seq: '两组或以上连续的三张（如555666）',
  triple_seq_pairs: '连续的三张 + 相同数量的连续对子',
  bomb: '四张或以上相同点数的牌',
  rocket: '大王+小王，最大牌型',
};

// ---- 创建牌组 ----
function createDeck() {
  const deck = [];
  let id = 0;
  for (let d = 0; d < 2; d++) {
    for (let suit = 0; suit < 4; suit++) {
      for (let rank = 3; rank <= 15; rank++) {
        deck.push({ id: id++, suit, rank, deckCopy: d });
      }
    }
    deck.push({ id: id++, suit: -1, rank: JOKER_SMALL, deckCopy: d });
    deck.push({ id: id++, suit: -1, rank: JOKER_BIG, deckCopy: d });
  }
  return deck; // 108张
}

function shuffleDeck(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function sortCards(cards) {
  return [...cards].sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.suit - b.suit;
  });
}

function cardName(card) {
  if (card.rank === JOKER_SMALL) return '小🃏';
  if (card.rank === JOKER_BIG) return '大🃏';
  return RANK_DISPLAY[card.rank] + SUITS[card.suit];
}

function cardColor(card) {
  if (card.rank >= JOKER_SMALL) return 'joker';
  return (card.suit === 1 || card.suit === 3) ? 'red' : 'black';
}

// ---- 辅助函数 ----
function isConsecutive(ranks) {
  for (let i = 1; i < ranks.length; i++) {
    if (ranks[i] !== ranks[i - 1] + 1) return false;
  }
  return true;
}

function countByRank(cards) {
  const counts = {};
  for (const c of cards) {
    counts[c.rank] = (counts[c.rank] || 0) + 1;
  }
  return counts;
}

// ============================================================
// 核心函数：识别牌型
// 返回 { type, value, length } 或 null（不合法）
// value: 用于比较的主 rank 值
// length: 对子/三张/炸弹=1，顺子=张数，连对=对数，钢板=三组数
// ============================================================
function detectPattern(cards) {
  if (!cards || cards.length === 0) return null;
  const n = cards.length;
  const counts = countByRank(cards);
  const ranks = Object.keys(counts).map(Number).sort((a, b) => a - b);
  const vals = Object.values(counts).sort((a, b) => b - a);

  // 王炸
  if (n === 2 && cards.some(c => c.rank === JOKER_SMALL) && cards.some(c => c.rank === JOKER_BIG)) {
    return { type: TYPE.ROCKET, value: 999, length: 2 };
  }

  // 炸弹（4+同点数）
  if (n >= 4 && ranks.length === 1) {
    return { type: TYPE.BOMB, value: ranks[0], length: n };
  }

  // 单张
  if (n === 1) {
    return { type: TYPE.SINGLE, value: ranks[0], length: 1 };
  }

  // 对子
  if (n === 2 && ranks.length === 1) {
    return { type: TYPE.PAIR, value: ranks[0], length: 1 };
  }

  // 三张
  if (n === 3 && ranks.length === 1) {
    return { type: TYPE.TRIPLE, value: ranks[0], length: 1 };
  }

  // 三带二（3+2）
  if (n === 5 && ranks.length === 2 && vals[0] === 3 && vals[1] === 2) {
    const tripleRank = ranks.find(r => counts[r] === 3);
    return { type: TYPE.TRIPLE_PAIR, value: tripleRank, length: 1 };
  }

  // 顺子（5+连续单牌，3到A）
  if (n >= 5 && ranks.length === n && vals.every(v => v === 1)) {
    if (ranks.every(r => r >= 3 && r <= 14) && isConsecutive(ranks)) {
      return { type: TYPE.STRAIGHT, value: ranks[n - 1], length: n };
    }
  }

  // 连对（3+连续对子，3到A）
  if (n >= 6 && n % 2 === 0 && vals.every(v => v === 2)) {
    if (ranks.every(r => r >= 3 && r <= 14) && isConsecutive(ranks)) {
      return { type: TYPE.PAIR_STRAIGHT, value: ranks[ranks.length - 1], length: ranks.length };
    }
  }

  // 钢板/三顺（2+连续三张，3到A）
  if (n >= 6 && n % 3 === 0 && vals.every(v => v === 3)) {
    if (ranks.every(r => r >= 3 && r <= 14) && isConsecutive(ranks)) {
      return { type: TYPE.TRIPLE_SEQ, value: ranks[ranks.length - 1], length: ranks.length };
    }
  }

  // 三同顺带对（k组连续三张 + k个对子）
  if (n >= 10 && n % 5 === 0) {
    const k = n / 5;
    const tripleRanks = ranks.filter(r => counts[r] >= 3).sort((a, b) => a - b);
    if (tripleRanks.length >= k) {
      // 尝试找到k个连续的三张组
      for (let start = 0; start <= tripleRanks.length - k; start++) {
        const seq = tripleRanks.slice(start, start + k);
        if (seq.length === k && seq.every(r => r >= 3 && r <= 14) && isConsecutive(seq)) {
          // 检查剩余的是否能组成k个对子
          const remainingCounts = { ...counts };
          for (const r of seq) remainingCounts[r] -= 3;
          const pairRanks = Object.keys(remainingCounts)
            .filter(r => remainingCounts[r] >= 2)
            .map(Number).sort((a, b) => a - b);
          if (pairRanks.length >= k) {
            return { type: TYPE.TRIPLE_SEQ_PAIRS, value: seq[seq.length - 1], length: k };
          }
        }
      }
    }
  }

  return null; // 无效牌型
}

// ============================================================
// 牌型比较：newPattern 能否压过 oldPattern
// ============================================================
function canBeat(newP, oldP) {
  if (!newP) return false;
  if (!oldP) return true; // 自由出牌

  // 王炸压一切
  if (newP.type === TYPE.ROCKET) return true;
  if (oldP.type === TYPE.ROCKET) return false;

  // 炸弹规则
  if (newP.type === TYPE.BOMB) {
    if (oldP.type === TYPE.BOMB) {
      // 同张数炸弹比点数，不同张数大炸弹压小炸弹
      if (newP.length === oldP.length) return newP.value > oldP.value;
      return newP.length > oldP.length;
    }
    return true; // 炸弹压非炸弹非王炸
  }
  if (oldP.type === TYPE.BOMB) return false;

  // 同类型比较
  if (newP.type === oldP.type && newP.length === oldP.length) {
    return newP.value > oldP.value;
  }

  return false;
}

// ============================================================
// 找出手中能压过目标的所有出牌（用于AI和提示）
// 返回出牌组合数组 [[card1, card2, ...], ...]
// ============================================================
function findAllBeats(hand, targetPattern) {
  if (!hand || hand.length === 0) return [];
  const results = [];
  const counts = countByRank(hand);
  const ranks = Object.keys(counts).map(Number).sort((a, b) => a - b);

  // 如果目标是王炸，无解
  if (targetPattern && targetPattern.type === TYPE.ROCKET) return [];

  // 王炸（随时可出）
  const hasSmallJoker = hand.some(c => c.rank === JOKER_SMALL);
  const hasBigJoker = hand.some(c => c.rank === JOKER_BIG);
  if (hasSmallJoker && hasBigJoker) {
    results.push([
      hand.find(c => c.rank === JOKER_SMALL),
      hand.find(c => c.rank === JOKER_BIG),
    ]);
  }

  // 炸弹
  for (const r of ranks) {
    const bombCount = Math.min(counts[r], 8); // 最多8张同点数（两副牌）
    if (bombCount >= 4) {
      // 尝试4张、5张...直到手牌上限
      for (let bc = 4; bc <= bombCount; bc++) {
        const bombCards = hand.filter(c => c.rank === r).slice(0, bc);
        const bombP = { type: TYPE.BOMB, value: r, length: bc };
        if (!targetPattern || canBeat(bombP, targetPattern)) {
          results.push(bombCards);
        }
      }
    }
  }

  if (!targetPattern) {
    // 自由出牌：返回所有合法牌型
    findAllPatterns(hand, results);
    return results;
  }

  // 根据目标牌型搜索
  const tt = targetPattern.type;

  if (tt === TYPE.SINGLE) {
    for (const c of hand) {
      if (c.rank > targetPattern.value) results.push([c]);
    }
  } else if (tt === TYPE.PAIR) {
    for (const r of ranks) {
      if (counts[r] >= 2 && r > targetPattern.value) {
        results.push(hand.filter(c => c.rank === r).slice(0, 2));
      }
    }
  } else if (tt === TYPE.TRIPLE) {
    for (const r of ranks) {
      if (counts[r] >= 3 && r > targetPattern.value) {
        results.push(hand.filter(c => c.rank === r).slice(0, 3));
      }
    }
  } else if (tt === TYPE.TRIPLE_PAIR) {
    for (const r of ranks) {
      if (counts[r] >= 3 && r > targetPattern.value) {
        const tripleCards = hand.filter(c => c.rank === r).slice(0, 3);
        // 找一对
        for (const pr of ranks) {
          if (pr !== r && counts[pr] >= 2) {
            const pairCards = hand.filter(c => c.rank === pr).slice(0, 2);
            results.push([...tripleCards, ...pairCards]);
          }
        }
      }
    }
  } else if (tt === TYPE.STRAIGHT) {
    const len = targetPattern.length;
    const minStart = targetPattern.value - len + 2; // 最小起始
    for (let start = Math.max(3, minStart); start + len - 1 <= 14; start++) {
      const seq = [];
      let valid = true;
      for (let r = start; r < start + len; r++) {
        if (counts[r] >= 1) {
          seq.push(hand.find(c => c.rank === r));
        } else {
          valid = false;
          break;
        }
      }
      if (valid) results.push(seq);
    }
  } else if (tt === TYPE.PAIR_STRAIGHT) {
    const pairCount = targetPattern.length;
    const minStart = targetPattern.value - pairCount + 2;
    for (let start = Math.max(3, minStart); start + pairCount - 1 <= 14; start++) {
      const seq = [];
      let valid = true;
      for (let r = start; r < start + pairCount; r++) {
        if (counts[r] >= 2) {
          seq.push(...hand.filter(c => c.rank === r).slice(0, 2));
        } else {
          valid = false;
          break;
        }
      }
      if (valid) results.push(seq);
    }
  } else if (tt === TYPE.TRIPLE_SEQ) {
    const tCount = targetPattern.length;
    const minStart = targetPattern.value - tCount + 2;
    for (let start = Math.max(3, minStart); start + tCount - 1 <= 14; start++) {
      const seq = [];
      let valid = true;
      for (let r = start; r < start + tCount; r++) {
        if (counts[r] >= 3) {
          seq.push(...hand.filter(c => c.rank === r).slice(0, 3));
        } else {
          valid = false;
          break;
        }
      }
      if (valid) results.push(seq);
    }
  } else if (tt === TYPE.TRIPLE_SEQ_PAIRS) {
    const k = targetPattern.length;
    const minStart = targetPattern.value - k + 2;
    for (let start = Math.max(3, minStart); start + k - 1 <= 14; start++) {
      const tripleSeq = [];
      let valid = true;
      const usedRanks = new Set();
      for (let r = start; r < start + k; r++) {
        if (counts[r] >= 3) {
          tripleSeq.push(...hand.filter(c => c.rank === r).slice(0, 3));
          usedRanks.add(r);
        } else {
          valid = false;
          break;
        }
      }
      if (!valid) continue;
      // 找k个对子
      const availPairRanks = ranks.filter(r => !usedRanks.has(r) && counts[r] >= 2);
      if (availPairRanks.length >= k) {
        const pairs = [];
        for (let i = 0; i < k; i++) {
          pairs.push(...hand.filter(c => c.rank === availPairRanks[i]).slice(0, 2));
        }
        results.push([...tripleSeq, ...pairs]);
      }
    }
  }

  return results;
}

// 找出手中所有合法牌型（自由出牌时用）
function findAllPatterns(hand, results) {
  const counts = countByRank(hand);
  const ranks = Object.keys(counts).map(Number).sort((a, b) => a - b);

  // 单张
  for (const c of hand) {
    results.push([c]);
  }

  // 对子
  for (const r of ranks) {
    if (counts[r] >= 2) {
      results.push(hand.filter(c => c.rank === r).slice(0, 2));
    }
  }

  // 三张
  for (const r of ranks) {
    if (counts[r] >= 3) {
      results.push(hand.filter(c => c.rank === r).slice(0, 3));
    }
  }

  // 三带二
  for (const r of ranks) {
    if (counts[r] >= 3) {
      const tripleCards = hand.filter(c => c.rank === r).slice(0, 3);
      for (const pr of ranks) {
        if (pr !== r && counts[pr] >= 2) {
          const pairCards = hand.filter(c => c.rank === pr).slice(0, 2);
          results.push([...tripleCards, ...pairCards]);
        }
      }
    }
  }

  // 顺子（5-12张）
  for (let len = 5; len <= 12; len++) {
    for (let start = 3; start + len - 1 <= 14; start++) {
      const seq = [];
      let valid = true;
      for (let r = start; r < start + len; r++) {
        if (counts[r] >= 1) {
          seq.push(hand.find(c => c.rank === r));
        } else {
          valid = false;
          break;
        }
      }
      if (valid && seq.length === len) results.push(seq);
    }
  }

  // 连对（3-10对）
  for (let pc = 3; pc <= 10; pc++) {
    for (let start = 3; start + pc - 1 <= 14; start++) {
      const seq = [];
      let valid = true;
      for (let r = start; r < start + pc; r++) {
        if (counts[r] >= 2) {
          seq.push(...hand.filter(c => c.rank === r).slice(0, 2));
        } else {
          valid = false;
          break;
        }
      }
      if (valid) results.push(seq);
    }
  }

  // 钢板（2-5组三张）
  for (let tc = 2; tc <= 5; tc++) {
    for (let start = 3; start + tc - 1 <= 14; start++) {
      const seq = [];
      let valid = true;
      for (let r = start; r < start + tc; r++) {
        if (counts[r] >= 3) {
          seq.push(...hand.filter(c => c.rank === r).slice(0, 3));
        } else {
          valid = false;
          break;
        }
      }
      if (valid) results.push(seq);
    }
  }
}
