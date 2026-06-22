// ============================================================
// ai.js - AI 对手逻辑
// ============================================================

const GuandanAI = {
  // AI 出牌决策
  // 返回 { cards: [...], pattern: {...} } 或 { pass: true }
  decide(playerIdx) {
    const hand = GameState.hands[playerIdx];
    if (!hand || hand.length === 0) return { pass: true };

    const lastPlay = GameState.lastPlay;
    const isPartner = GameState.isPartnerPlay(playerIdx);

    // ---- 跟牌 ----
    if (lastPlay && lastPlay.player !== playerIdx) {
      // 如果是队友出的牌且牌还不错，大概率pass
      if (isPartner && this.shouldPassForPartner(playerIdx, lastPlay)) {
        return { pass: true };
      }

      const beats = findAllBeats(hand, lastPlay.pattern);
      if (beats.length === 0) return { pass: true };

      // 选择最优跟牌
      const best = this.chooseBestFollow(beats, hand, playerIdx, lastPlay);
      const pattern = detectPattern(best);
      return { cards: best, pattern };
    }

    // ---- 自由出牌（领出）----
    const lead = this.chooseLead(hand, playerIdx);
    if (lead) {
      const pattern = detectPattern(lead);
      return { cards: lead, pattern };
    }

    // 兜底：出最小的单张
    return { cards: [hand[0]], pattern: detectPattern([hand[0]]) };
  },

  // 是否应该为队友pass
  shouldPassForPartner(playerIdx, lastPlay) {
    const partnerHand = GameState.hands[GameState.getPartner(playerIdx)];
    // 队友牌少了，帮他保头游
    if (partnerHand.length <= 5) return true;

    const p = lastPlay.pattern;
    // 队友出了炸弹或王炸，pass
    if (p.type === TYPE.BOMB || p.type === TYPE.ROCKET) return true;
    // 队友出了大牌（A以上），pass
    if (p.value >= 14 && p.type !== TYPE.BOMB) return true;
    // 队友出了三带二以上，大概率pass
    if ([TYPE.TRIPLE_PAIR, TYPE.TRIPLE_SEQ, TYPE.TRIPLE_SEQ_PAIRS].includes(p.type)) return true;

    // 30%概率pass（不抢队友的中等牌）
    return Math.random() < 0.3;
  },

  // 选择最佳跟牌（消耗最多牌 + 牌力最低）
  chooseBestFollow(beats, hand, playerIdx, lastPlay) {
    const scored = beats.map(cards => {
      const pattern = detectPattern(cards);
      let score = 0;

      // 偏好消耗更多牌
      score += cards.length * 10;
      // 偏好牌力低（value低）
      score -= pattern.value * 2;
      // 不偏好炸弹（除非必要）
      if (pattern.type === TYPE.BOMB) score -= 30;
      if (pattern.type === TYPE.ROCKET) score -= 50;
      // 偏好非炸弹牌型
      if (pattern.type === TYPE.STRAIGHT || pattern.type === TYPE.PAIR_STRAIGHT) score += 15;

      return { cards, score };
    });

    scored.sort((a, b) => b.score - a.score);

    // 如果对手快出完了，考虑用炸弹
    const opponentLow = GameState.hands.some((h, i) => h.length <= 3 && i !== playerIdx && i !== GameState.getPartner(playerIdx));
    if (opponentLow) {
      const bombs = beats.filter(c => {
        const p = detectPattern(c);
        return p.type === TYPE.BOMB || p.type === TYPE.ROCKET;
      });
      if (bombs.length > 0) return bombs[0];
    }

    return scored[0].cards;
  },

  // 选择领出牌（先出牌时的策略）
  chooseLead(hand, playerIdx) {
    const counts = countByRank(hand);
    const ranks = Object.keys(counts).map(Number).sort((a, b) => a - b);

    // 策略优先级：
    // 1. 优先出顺子（消耗多，难跟）
    // 2. 连对
    // 3. 钢板
    // 4. 三带二
    // 5. 对子
    // 6. 单张（最后考虑）
    // 保留炸弹和王

    // 找最长的顺子
    let bestStraight = null;
    for (let len = 12; len >= 5; len--) {
      for (let start = 3; start + len - 1 <= 14; start++) {
        let valid = true;
        const seq = [];
        for (let r = start; r < start + len; r++) {
          if (counts[r] >= 1) {
            seq.push(hand.find(c => c.rank === r));
          } else { valid = false; break; }
        }
        if (valid) { bestStraight = seq; break; }
      }
      if (bestStraight) break;
    }
    if (bestStraight) return bestStraight;

    // 找连对
    for (let pc = 8; pc >= 3; pc--) {
      for (let start = 3; start + pc - 1 <= 14; start++) {
        let valid = true;
        const seq = [];
        for (let r = start; r < start + pc; r++) {
          if (counts[r] >= 2) {
            seq.push(...hand.filter(c => c.rank === r).slice(0, 2));
          } else { valid = false; break; }
        }
        if (valid) return seq;
      }
    }

    // 钢板
    for (let tc = 4; tc >= 2; tc--) {
      for (let start = 3; start + tc - 1 <= 14; start++) {
        let valid = true;
        const seq = [];
        for (let r = start; r < start + tc; r++) {
          if (counts[r] >= 3) {
            seq.push(...hand.filter(c => c.rank === r).slice(0, 3));
          } else { valid = false; break; }
        }
        if (valid) {
          // 尝试加对子（三同顺带对）
          const usedRanks = new Set();
          for (let r = start; r < start + tc; r++) usedRanks.add(r);
          const pairs = [];
          const pairRanks = ranks.filter(r => !usedRanks.has(r) && counts[r] >= 2);
          if (pairRanks.length >= tc) {
            for (let i = 0; i < tc; i++) {
              pairs.push(...hand.filter(c => c.rank === pairRanks[i]).slice(0, 2));
            }
            return [...seq, ...pairs]; // 三同顺带对
          }
          return seq; // 纯钢板
        }
      }
    }

    // 三带二
    for (const r of ranks) {
      if (counts[r] >= 3 && r <= 13) {
        const triple = hand.filter(c => c.rank === r).slice(0, 3);
        for (const pr of ranks) {
          if (pr !== r && counts[pr] >= 2) {
            return [...triple, ...hand.filter(c => c.rank === pr).slice(0, 2)];
          }
        }
        return triple; // 纯三张
      }
    }

    // 对子（出最小的）
    for (const r of ranks) {
      if (counts[r] >= 2 && r <= 13) {
        return hand.filter(c => c.rank === r).slice(0, 2);
      }
    }

    // 单张（最小）
    const sorted = sortCards(hand);
    // 不主动出2和王
    const small = sorted.filter(c => c.rank <= 13);
    if (small.length > 0) return [small[0]];

    return [sorted[0]]; // 只有2和王了
  },
};

// 查找手牌中的所有合法出牌组合（用于提示功能）
function findValidPlays(hand, lastPlayPattern) {
  if (!lastPlayPattern) {
    // 自由出牌
    const results = [];
    findAllPatterns(hand, results);
    return results.map(cards => ({ cards, pattern: detectPattern(cards) }));
  }
  const beats = findAllBeats(hand, lastPlayPattern);
  return beats.map(cards => ({ cards, pattern: detectPattern(cards) }));
}

window.GuandanAI = GuandanAI;
window.findValidPlays = findValidPlays;
