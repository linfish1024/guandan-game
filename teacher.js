// ============================================================
// teacher.js - 教学提示系统
// ============================================================

const Teacher = {
  // 获取出牌建议
  getHint(playerIdx) {
    const hand = GameState.hands[playerIdx];
    const lastPlay = GameState.lastPlay;

    if (lastPlay && lastPlay.player !== playerIdx) {
      // 跟牌模式
      const beats = findAllBeats(hand, lastPlay.pattern);
      if (beats.length === 0) {
        return {
          cards: null,
          pass: true,
          reason: `没有能压过${TYPE_NAMES[lastPlay.pattern.type]}的牌，建议选择"不要"。`,
        };
      }

      // 选最优跟牌
      const best = GuandanAI.chooseBestFollow(beats, hand, playerIdx, lastPlay);
      const pattern = detectPattern(best);
      const isPartner = GameState.isPartnerPlay(playerIdx);

      let reason;
      if (isPartner && pattern.type === TYPE.BOMB) {
        reason = `队友出了${TYPE_NAMES[lastPlay.pattern.type]}，虽然可以用${TYPE_NAMES[pattern.type]}压过，但建议保留炸弹。可以选择"不要"。`;
      } else if (pattern.type === TYPE.BOMB) {
        reason = `用${TYPE_NAMES[pattern.type]}（${pattern.value}）压过对手的${TYPE_NAMES[lastPlay.pattern.type]}。炸弹是强牌，确认值得使用。`;
      } else {
        reason = `出${TYPE_NAMES[pattern.type]}跟牌，消耗${best.length}张牌。选择最小能压过的牌，保留高牌力。`;
      }

      return { cards: best, pattern, reason };
    }

    // 自由出牌
    const lead = GuandanAI.chooseLead(hand, playerIdx);
    const pattern = detectPattern(lead);
    const reason = this.explainLeadChoice(lead, pattern, hand);

    return { cards: lead, pattern, reason };
  },

  // 解释领出选择
  explainLeadChoice(cards, pattern, hand) {
    const reasons = {
      [TYPE.STRAIGHT]: `优先出顺子（${cards.length}张），消耗多且对手难以跟牌。`,
      [TYPE.PAIR_STRAIGHT]: `出连对（${pattern.length}对），高效率消耗手牌。`,
      [TYPE.TRIPLE_SEQ]: `出钢板（${pattern.length}组三张），中后期强牌型。`,
      [TYPE.TRIPLE_SEQ_PAIRS]: `出三同顺带对，一次性消耗${cards.length}张牌！`,
      [TYPE.TRIPLE_PAIR]: `出三带二，消耗5张牌。`,
      [TYPE.TRIPLE]: `出三张${RANK_DISPLAY[pattern.value]}，保留对子和炸弹。`,
      [TYPE.PAIR]: `出对子${RANK_DISPLAY[pattern.value]}，先出小对子保留大牌。`,
      [TYPE.SINGLE]: `出单张${RANK_DISPLAY[pattern.value]}，试探对手手牌。`,
      [TYPE.BOMB]: `出炸弹！注意：自由出牌时一般不主动出炸弹。`,
      [TYPE.ROCKET]: `出王炸！这通常在关键时刻才使用。`,
    };
    return reasons[pattern.type] || '出牌消耗手牌。';
  },

  // 分析当前局势
  getSituationAnalysis(playerIdx) {
    const hand = GameState.hands[playerIdx];
    const handCount = hand.length;
    const counts = countByRank(hand);
    const bombs = Object.entries(counts).filter(([r, c]) => c >= 4).length;
    const hasRocket = hand.some(c => c.rank === JOKER_SMALL) && hand.some(c => c.rank === JOKER_BIG);
    const minOpponent = Math.min(...[0,1,2,3].filter(i => i !== playerIdx).map(i => GameState.hands[i].length));

    const tips = [];

    if (handCount <= 5) tips.push('🎯 你只剩几张牌了，全力冲刺！');
    if (handCount <= 10 && bombs > 0) tips.push('💣 手中有炸弹，关键时刻使用');
    if (hasRocket) tips.push('🚀 手中有王炸，终极武器保留到最后');
    if (minOpponent <= 3) tips.push('⚠️ 对手只剩' + minOpponent + '张牌，注意防守！');
    if (GameState.isPartnerPlay(playerIdx)) tips.push('🤝 上家是队友，配合出牌');

    // 手牌结构分析
    const singles = ranks = Object.keys(counts).filter(r => counts[r] === 1).length;
    const pairs = Object.keys(counts).filter(r => counts[r] === 2).length;
    if (singles > 5 && handCount > 15) tips.push('📌 散牌较多，优先组合顺子或连对出牌');

    return tips;
  },

  // 牌型百科
  getAllTypes() {
    return Object.entries(TYPE_NAMES).map(([key, name]) => ({
      key, name,
      desc: TYPE_DESC[key],
      example: this.getTypeExample(key),
    }));
  },

  getTypeExample(type) {
    const examples = {
      single: '3',
      pair: '33',
      triple: '333',
      triple_pair: '333 + 44',
      straight: '3-4-5-6-7',
      pair_straight: '77-88-99',
      triple_seq: '555-666',
      triple_seq_pairs: '555-666 + 77-88',
      bomb: '4444',
      rocket: '小🃏 + 大🃏',
    };
    return examples[type] || '';
  },
};

window.Teacher = Teacher;
