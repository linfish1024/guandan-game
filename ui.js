// ============================================================
// ui.js - UI 渲染与交互
// ============================================================

const UI = {
  selectedCards: new Set(),
  hintCards: null,
  showRules: false,

  // ---- 初始化 ----
  init() {
    this.bindEvents();
    GameState.reset();
    this.render();
    this.showWelcome();
  },

  bindEvents() {
    document.getElementById('btn-play').onclick = () => this.handlePlay();
    document.getElementById('btn-pass').onclick = () => this.handlePass();
    document.getElementById('btn-hint').onclick = () => this.handleHint();
    document.getElementById('btn-rules').onclick = () => this.toggleRules();
    document.getElementById('btn-restart').onclick = () => this.handleRestart();
    document.getElementById('btn-close-rules').onclick = () => this.toggleRules(false);
  },

  // ---- 渲染主界面 ----
  render() {
    this.renderPlayerHand();
    this.renderOpponents();
    this.renderPlayArea();
    this.renderStatus();
    this.updateButtons();
  },

  // 渲染玩家手牌
  renderPlayerHand() {
    const container = document.getElementById('player-hand');
    const hand = GameState.hands[0];
    container.innerHTML = '';

    hand.forEach((card, i) => {
      const el = this.createCardElement(card, i, hand.length);
      if (this.selectedCards.has(card.id)) el.classList.add('selected');
      if (this.hintCards && this.hintCards.some(c => c.id === card.id)) el.classList.add('hint');
      container.appendChild(el);
    });
  },

  createCardElement(card, index, total) {
    const el = document.createElement('div');
    el.className = `card ${cardColor(card)}`;
    el.dataset.cardId = card.id;

    // 计算重叠偏移
    const overlap = Math.min(30, 600 / total);
    el.style.left = `${index * overlap}px`;
    el.style.zIndex = index;

    if (card.rank >= 16) {
      // 王牌
      el.classList.add(card.rank === 17 ? 'big-joker' : 'small-joker');
      el.innerHTML = `<div class="card-inner"><span class="card-rank">${card.rank === 17 ? '大王' : '小王'}</span><span class="card-suit">🃏</span></div>`;
    } else {
      const symbol = SUITS[card.suit];
      const rankText = RANK_DISPLAY[card.rank];
      el.innerHTML = `
        <div class="card-inner">
          <div class="card-corner top-left">
            <span class="card-rank">${rankText}</span>
            <span class="card-suit">${symbol}</span>
          </div>
          <div class="card-center">${symbol}</div>
          <div class="card-corner bottom-right">
            <span class="card-rank">${rankText}</span>
            <span class="card-suit">${symbol}</span>
          </div>
        </div>`;
    }

    el.onclick = () => this.toggleCard(card.id);
    return el;
  },

  // 渲染对手
  renderOpponents() {
    const positions = ['left', 'top', 'right'];
    for (let i = 1; i <= 3; i++) {
      const container = document.getElementById(`opponent-${positions[i-1]}`);
      const hand = GameState.hands[i];
      const cardCount = hand.length;

      const isCurrent = GameState.currentPlayer === i;
      const isOut = cardCount === 0;

      container.innerHTML = `
        <div class="opponent-info ${isCurrent ? 'active' : ''} ${isOut ? 'out' : ''}">
          <div class="opponent-name">${GameState.getPlayerName(i)}${isOut ? ' ✓' : ''}</div>
          <div class="opponent-cards">🃏 ${cardCount}</div>
          <div class="opponent-card-backs">${this.renderCardBacks(cardCount)}</div>
        </div>`;
    }
  },

  renderCardBacks(count) {
    if (count === 0) return '';
    const shown = Math.min(count, 20);
    let html = '<div class="card-back-row">';
    for (let i = 0; i < shown; i++) {
      html += '<div class="card-back"></div>';
    }
    if (count > shown) html += `<span class="more-cards">+${count - shown}</span>`;
    html += '</div>';
    return html;
  },

  // 渲染出牌区
  renderPlayArea() {
    const container = document.getElementById('play-area');
    const lastPlay = GameState.lastPlay;

    if (!lastPlay) {
      container.innerHTML = '<div class="play-area-empty">等待出牌...</div>';
      return;
    }

    const name = GameState.getPlayerName(lastPlay.player);
    const typeName = TYPE_NAMES[lastPlay.pattern.type] || '';
    container.innerHTML = `
      <div class="last-play">
        <div class="last-play-header">${name} 出了 <span class="type-badge">${typeName}</span></div>
        <div class="played-cards">${lastPlay.cards.map(c => this.renderCardHTML(c)).join('')}</div>
      </div>`;
  },

  renderCardHTML(card) {
    if (card.rank >= 16) {
      return `<div class="mini-card joker ${card.rank === 17 ? 'big' : 'small'}">${card.rank === 17 ? '大🃏' : '小🃏'}</div>`;
    }
    const color = cardColor(card);
    return `<div class="mini-card ${color}">${RANK_DISPLAY[card.rank]}${SUITS[card.suit]}</div>`;
  },

  // 渲染状态栏
  renderStatus() {
    const status = document.getElementById('status-bar');
    const current = GameState.currentPlayer;
    const isMyTurn = current === 0;
    const handCount = GameState.hands[0].length;

    let situationTips = '';
    if (isMyTurn && GameState.phase === 'playing') {
      const tips = Teacher.getSituationAnalysis(0);
      if (tips.length > 0) {
        situationTips = '<div class="situation-tips">' + tips.map(t => `<span class="tip">${t}</span>`).join('') + '</div>';
      }
    }

    status.innerHTML = `
      <div class="status-row">
        <span class="status-item">第 ${GameState.roundHistory.filter(h => !h.pass).length} 手</span>
        <span class="status-item ${isMyTurn ? 'my-turn' : ''}">${isMyTurn ? '👉 轮到你出牌' : `${GameState.getPlayerName(current)}思考中...`}</span>
        <span class="status-item">你的手牌：${handCount} 张</span>
      </div>
      ${situationTips}
    `;
  },

  // ---- 交互 ----
  toggleCard(cardId) {
    if (GameState.currentPlayer !== 0 || GameState.phase !== 'playing') return;

    if (this.selectedCards.has(cardId)) {
      this.selectedCards.delete(cardId);
    } else {
      this.selectedCards.add(cardId);
    }
    this.hintCards = null;
    this.renderPlayerHand();
    this.updateCardTypeDisplay();
  },

  // 显示当前选择的牌型
  updateCardTypeDisplay() {
    const display = document.getElementById('card-type-display');
    const selected = this.getSelectedCards();

    if (selected.length === 0) {
      display.innerHTML = '';
      display.className = 'card-type-display';
      return;
    }

    const pattern = detectPattern(selected);
    if (pattern) {
      display.innerHTML = `✅ ${TYPE_NAMES[pattern.type]}${selected.length > 1 ? ` (${selected.length}张)` : ''}`;
      display.className = 'card-type-display valid';
    } else {
      display.innerHTML = `❌ 不是合法牌型`;
      display.className = 'card-type-display invalid';
    }
  },

  getSelectedCards() {
    return GameState.hands[0].filter(c => this.selectedCards.has(c.id));
  },

  handlePlay() {
    if (GameState.currentPlayer !== 0 || GameState.phase !== 'playing') return;

    const selected = this.getSelectedCards();
    if (selected.length === 0) {
      this.toast('请先选择要出的牌');
      return;
    }

    const result = GameState.playCards(0, selected);
    if (!result.ok) {
      this.toast(result.reason);
      return;
    }

    this.selectedCards.clear();
    this.hintCards = null;
    this.render();

    if (GameState.gameOver) {
      setTimeout(() => this.showGameOver(), 500);
      return;
    }

    // AI 轮流出牌
    this.aiTurn();
  },

  handlePass() {
    if (GameState.currentPlayer !== 0 || GameState.phase !== 'playing') return;
    if (!GameState.lastPlay) {
      this.toast('你正在领出，必须出牌');
      return;
    }
    if (GameState.lastPlay.player === 0) {
      this.toast('上家是你自己出的牌，必须继续出牌');
      return;
    }

    GameState.pass(0);
    this.selectedCards.clear();
    this.hintCards = null;
    this.render();
    this.aiTurn();
  },

  handleHint() {
    if (GameState.currentPlayer !== 0 || GameState.phase !== 'playing') return;

    GameState.hintUsed++;
    const hint = Teacher.getHint(0);

    if (hint.pass) {
      this.toast(hint.reason);
      return;
    }

    if (hint.cards) {
      this.selectedCards.clear();
      hint.cards.forEach(c => this.selectedCards.add(c.id));
      this.hintCards = hint.cards;
      this.renderPlayerHand();
      this.updateCardTypeDisplay();

      // 显示提示说明
      const hintPanel = document.getElementById('hint-panel');
      hintPanel.innerHTML = `<div class="hint-content"><span class="hint-icon">💡</span> ${hint.reason}</div>`;
      hintPanel.classList.add('show');
    }
  },

  handleRestart() {
    GameState.reset();
    this.selectedCards.clear();
    this.hintCards = null;
    document.getElementById('hint-panel').classList.remove('show');
    document.getElementById('game-over-modal').classList.remove('show');
    this.render();
  },

  toggleRules(force) {
    const modal = document.getElementById('rules-modal');
    const show = force !== undefined ? force : !modal.classList.contains('show');
    modal.classList.toggle('show', show);
  },

  // AI 回合
  aiTurn() {
    if (GameState.phase !== 'playing') return;

    let delay = 800;
    const runNext = () => {
      if (GameState.phase !== 'playing') return;
      const current = GameState.currentPlayer;
      if (current === 0) {
        this.render();
        // 如果一圈pass完了，重置出牌区
        if (!GameState.lastPlay) {
          this.render();
        }
        return;
      }

      const decision = GuandanAI.decide(current);

      if (decision.pass) {
        GameState.pass(current);
      } else if (decision.cards) {
        GameState.playCards(current, decision.cards);
      }

      this.render();

      if (GameState.gameOver) {
        setTimeout(() => this.showGameOver(), 500);
        return;
      }

      GameState.nextPlayer();
      delay = 800;
      setTimeout(runNext, delay);
    };

    setTimeout(runNext, delay);
  },

  toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2000);
  },

  showWelcome() {
    this.toast('🃏 掼蛋教学游戏！点击牌选择，绿色=可出。需要帮助点"提示"');
  },

  showGameOver() {
    const modal = document.getElementById('game-over-modal');
    const title = document.getElementById('go-title');
    const detail = document.getElementById('go-detail');

    const rankings = GameState.rankings;
    const myRank = rankings.indexOf(0) + 1;

    if (myRank === 1) {
      title.innerHTML = '🎉 恭喜！你是头游！';
      title.className = 'go-title win';
    } else if (myRank === 2) {
      title.innerHTML = '👍 二游，配合不错！';
      title.className = 'go-title ok';
    } else if (rankings.length >= 3 && myRank > 0) {
      title.innerHTML = `💪 第${myRank}名，继续练习！`;
      title.className = 'go-title lose';
    } else {
      // 0 didn't finish
      title.innerHTML = '💪 还没出完，再来一局？';
      title.className = 'go-title lose';
    }

    const partnerIdx = GameState.getPartner(0);
    const partnerRank = rankings.indexOf(partnerIdx) + 1;
    let teamResult = '';
    if (myRank && partnerRank) {
      const teamScore = (myRank === 1 ? 2 : myRank === 2 ? 1 : 0) + (partnerRank === 1 ? 2 : partnerRank === 2 ? 1 : 0);
      teamResult = `<div class="team-result">你们队（你+${GameState.getPlayerName(partnerIdx)}）总分：${teamScore}</div>`;
    }

    detail.innerHTML = `
      ${teamResult}
      <div class="ranking-list">
        ${rankings.map((p, i) => `<div class="rank-item">${['头游','二游','三游','末游'][i]}：${GameState.getPlayerName(p)}</div>`).join('')}
      </div>
      <div class="hint-stats">💡 本局使用提示：${GameState.hintUsed} 次</div>
    `;

    modal.classList.add('show');
  },

  updateButtons() {
    const isMyTurn = GameState.currentPlayer === 0 && GameState.phase === 'playing';
    const canPass = GameState.lastPlay && GameState.lastPlay.player !== 0;
    document.getElementById('btn-play').disabled = !isMyTurn;
    document.getElementById('btn-pass').disabled = !isMyTurn || !canPass;
    document.getElementById('btn-hint').disabled = !isMyTurn;
  },
};

window.UI = UI;

// 启动
document.addEventListener('DOMContentLoaded', () => UI.init());
