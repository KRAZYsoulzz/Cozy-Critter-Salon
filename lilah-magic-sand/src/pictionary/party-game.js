// Pictionary Air Party Game controller: Co-op & Team turns, Wild Streak, Web Speech, Polaroid Snapshots.
import { buildClueDeck } from './clues.js';

const DEFAULT_TEAMS = [
  { name: 'Team Capybara', icon: '🍊', color: '#ff9f1c', isKids: true, score: 0 },
  { name: 'Team Unicorn', icon: '🦄', color: '#ff6bd6', isKids: false, score: 0 },
  { name: 'Team Rocket', icon: '🚀', color: '#4cc9f0', isKids: true, score: 0 },
  { name: 'Team Star', icon: '⭐', color: '#ffd166', isKids: false, score: 0 }
];

export class PartyGame {
  constructor() {
    this.phase = 'setup'; // 'setup' | 'ready' | 'drawing' | 'summary'
    this.config = {
      coop: true,
      teamCount: 2,
      kidsVsGrownups: true,
      roundSeconds: 60,
      roundsPerTeam: 2,
      categories: ['easy', 'wearit', 'animals', 'magic']
    };
    this.teams = [];
    this.teamIdx = 0;
    this.roundNum = 1;
    this.deck = [];
    this.currentClue = null;
    this.clueRevealed = false;
    this.timeLeft = 60;
    this.streak = 0;
    this.wildStreak = false;
    this.polaroids = [];
    this.peekTimer = 0;
  }

  startMatch(customConfig, customClues = []) {
    Object.assign(this.config, customConfig || {});
    this.deck = buildClueDeck(this.config.categories, customClues);
    this.teams = this.config.coop
      ? [{ name: 'Family Team', icon: '👨‍👧', color: '#ff85c0', isKids: true, score: 0 }]
      : DEFAULT_TEAMS.slice(0, this.config.teamCount).map((t) => ({ ...t, score: 0 }));
    this.teamIdx = 0;
    this.roundNum = 1;
    this.streak = 0;
    this.wildStreak = false;
    this.polaroids = [];
    this.prepareTurn();
  }

  currentTeam() {
    return this.teams[this.teamIdx] || { name: 'Family Team', icon: '👨‍👧', score: 0, isKids: true };
  }

  nextClueFromDeck(customClues = []) {
    if (this.deck.length === 0) {
      this.deck = buildClueDeck(this.config.categories, customClues);
    }
    this.currentClue = this.deck.pop();
    return this.currentClue;
  }

  prepareTurn() {
    this.phase = 'ready';
    this.clueRevealed = false;
    this.streak = 0;
    this.wildStreak = false;
    const team = this.currentTeam();
    const boost = (this.config.kidsVsGrownups && team.isKids) ? 20 : 0;
    this.timeLeft = this.config.roundSeconds + boost;
    this.nextClueFromDeck();
  }

  revealAndSpeak(muted) {
    this.clueRevealed = true;
    if (muted || !this.currentClue || typeof speechSynthesis === 'undefined') return;
    try {
      speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(this.currentClue.word);
      utt.rate = 0.95;
      utt.pitch = 1.05;
      speechSynthesis.speak(utt);
    } catch {}
  }

  beginDrawing() {
    this.phase = 'drawing';
  }

  tick(dt) {
    if (this.peekTimer > 0) this.peekTimer = Math.max(0, this.peekTimer - dt);
    if (this.phase !== 'drawing') return false;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this.finishTurn();
      return true;
    }
    return false;
  }

  markGotIt(snapshotUrl) {
    if (this.phase !== 'drawing') return { points: 0 };
    this.streak++;
    if (this.streak >= 3) this.wildStreak = true;
    const points = this.wildStreak ? 2 : 1;
    const team = this.currentTeam();
    team.score += points;
    if (snapshotUrl && this.currentClue) {
      this.polaroids.push({
        url: snapshotUrl,
        word: this.currentClue.word,
        emoji: this.currentClue.emoji,
        teamName: team.name,
        points
      });
    }
    this.nextClueFromDeck();
    return { points, wildStreak: this.wildStreak, clue: this.currentClue };
  }

  passClue() {
    if (this.phase !== 'drawing') return null;
    this.streak = 0;
    this.wildStreak = false;
    return this.nextClueFromDeck();
  }

  finishTurn() {
    if (this.config.coop) {
      this.phase = 'summary';
      return;
    }
    this.teamIdx++;
    if (this.teamIdx >= this.teams.length) {
      this.teamIdx = 0;
      this.roundNum++;
    }
    if (this.roundNum > this.config.roundsPerTeam) {
      this.phase = 'summary';
      return;
    }
    this.prepareTurn();
  }

  capturePolaroid(videoEl, sandCanvas, airCanvas, cameraOn) {
    const pw = 420;
    const ph = 320;
    const c = document.createElement('canvas');
    c.width = pw;
    c.height = ph + 72;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, c.width, c.height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(14, 14, pw - 28, ph - 20);
    ctx.clip();
    ctx.fillStyle = '#18122b';
    ctx.fillRect(14, 14, pw - 28, ph - 20);
    if (cameraOn && videoEl && videoEl.readyState >= 2) {
      ctx.save();
      ctx.translate(pw, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(videoEl, 14, 14, pw - 28, ph - 20);
      ctx.restore();
    }
    ctx.drawImage(sandCanvas, 14, 14, pw - 28, ph - 20);
    ctx.drawImage(airCanvas, 14, 14, pw - 28, ph - 20);
    ctx.restore();

    ctx.fillStyle = '#2d1e40';
    ctx.font = '700 24px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    const label = this.currentClue ? `${this.currentClue.emoji} ${this.currentClue.word}` : 'Magic Art!';
    ctx.fillText(label, pw * 0.5, ph + 34);
    return c.toDataURL('image/png');
  }

  async exportPolaroidStrip() {
    if (this.polaroids.length === 0) return null;
    const cols = Math.min(3, this.polaroids.length);
    const rows = Math.ceil(this.polaroids.length / cols);
    const cardW = 300;
    const cardH = 280;
    const strip = document.createElement('canvas');
    strip.width = cols * cardW + 40;
    strip.height = rows * cardH + 80;
    const ctx = strip.getContext('2d');
    ctx.fillStyle = '#23163b';
    ctx.fillRect(0, 0, strip.width, strip.height);
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 26px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText("Lilah's Pictionary Air Highlights!", strip.width / 2, 42);

    const imgs = await Promise.all(this.polaroids.map(loadImage));
    imgs.forEach((img, idx) => {
      const col = idx % cols;
      const row = (idx / cols) | 0;
      ctx.drawImage(img, 20 + col * cardW + 8, 60 + row * cardH + 8, cardW - 16, cardH - 16);
    });
    return strip.toDataURL('image/png');
  }
}

function loadImage(p) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = p.url;
  });
}
