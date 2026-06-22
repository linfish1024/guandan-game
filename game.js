// ============================================================
// game.js - 游戏状态管理
// ============================================================

const GameState = {
  level: 2,              // 当前级别（2-14，14=A）
  hands: [[], [], [], []], // 四个玩家的手牌
  currentPlayer: 0,      // 当前出牌玩家
  lastPlay: null,        // 上一次出牌 { player, cards, pattern }
  passCount: 0,          // 连续pass次数
  roundHistory: [],      // 本轮出牌历史
  gameOver: false,
  winner: -1,            // 第一个出完牌的玩家
  rankings: [],          // 出完牌的排名
  phase: 'idle',         // idle | playing | roundEnd
  hintUsed: 0,           // 提示使用次数（教学统计）

  // 重置游戏
  reset() {
    const deck = shuffleDeck(createDeck());
    this.hands = [
      sortCards(deck.slice(0, 27)),
      sortCards(deck.slice(27, 54)),
      sortCards(deck.slice(54, 81)),
      sortCards(deck.slice(81, 108)),
    ];
    this.currentPlayer = 0;
    this.lastPlay = null;
    this.passCount = 0;
    this.roundHistory = [];
    this.gameOver = false;
    this.winner = -1;
    this.rankings = [];
    this.phase = 'playing';
    this.hintUsed = 0;
    console.log('🃏 牌已发好，玩家0(你)先出牌');
  },

  // 出牌
  playCards(playerIdx, cards) {
    const pattern = detectPattern(cards);
    if (!pattern) {
      return { ok: false, reason: '不是合法牌型' };
    }

    // 如果有上家出牌且不是自己出的，需要验证能压过
    if (this.lastPlay && this.lastPlay.player !== playerIdx) {
      if (!canBeat(pattern, this.lastPlay.pattern)) {
        return { ok: false, reason: `你的牌型(${TYPE_NAMES[pattern.type]})压不过上家(${TYPE_NAMES[this.lastPlay.pattern.type]})` };
      }
    }

    // 从手牌中移除
    const cardIds = new Set(cards.map(c => c.id));
    this.hands[playerIdx] = this.hands[playerIdx].filter(c => !cardIds.has(c.id));

    this.lastPlay = { player: playerIdx, cards: sortCards(cards), pattern };
    this.roundHistory.push({ player: playerIdx, cards: [...cards], pattern });
    this.passCount = 0;

    // 检查是否出完
    if (this.hands[playerIdx].length === 0) {
      if (this.rankings.length === 0) {
        this.winner = playerIdx;
      }
      this.rankings.push(playerIdx);
      if (this.rankings.length >= 3) {
        this.gameOver = true;
        this.phase = 'roundEnd';
      }
    }

    return { ok: true, pattern };
  },

  // pass
  pass(playerIdx) {
    this.passCount++;
    this.roundHistory.push({ player: playerIdx, pass: true });
    if (this.passCount >= 3) {
      // 一轮结束，最后出牌的人重新出牌
      this.lastPlay = null;
      this.passCount = 0;
      this.currentPlayer = this.roundHistory.filter(h => !h.pass).pop()?.player ?? this.currentPlayer;
    }
    return true;
  },

  // 下一玩家
  nextPlayer() {
    this.currentPlayer = (this.currentPlayer + 1) % 4;
    // 跳过已出完的玩家
    while (this.hands[this.currentPlayer].length === 0 && !this.gameOver) {
      this.currentPlayer = (this.currentPlayer + 1) % 4;
    }
    return this.currentPlayer;
  },

  // 获取玩家位置名称
  getPlayerName(idx) {
    return ['你', '右家', '对家', '左家'][idx];
  },

  // 获取队友
  getPartner(idx) {
    return (idx + 2) % 4;
  },

  // 判断是否是队友出的牌
  isPartnerPlay(idx) {
    return this.lastPlay && this.lastPlay.player === this.getPartner(idx);
  },
};

// 导出到全局
window.GameState = GameState;
window.detectPattern = detectPattern;
window.canBeat = canBeat;
window.findAllBeats = findAllBeats;
window.TYPE_NAMES = TYPE_NAMES;
window.TYPE_DESC = TYPE_DESC;
window.TYPE = TYPE;
window.sortCards = sortCards;
window.cardName = cardName;
window.cardColor = cardColor;
window.SUITS = SUITS;
window.RANK_DISPLAY = RANK_DISPLAY;
