// Title Screen, Bottle Celebration, Pictionary Setup/Clue/Polaroid Summary, and Gallery/Timelapse Modals.
import { CLUE_CATEGORIES } from '../pictionary/clues.js';
import { deleteArtwork, listArtworks, listBottles, triggerPngDownload } from '../storage/gallery-db.js';
import { saveCustomClues } from '../state.js';

export class ModalManager {
  constructor(state, actions) {
    this.state = state;
    this.actions = actions;
    this.timelapseTimer = null;
    this.buildPicCategories();
    this.bindEvents();
  }

  buildPicCategories() {
    const grid = document.getElementById('pic-cat-grid');
    grid.innerHTML = '';
    for (const cat of CLUE_CATEGORIES) {
      const label = document.createElement('label');
      label.className = 'cat-check';
      const checked = ['easy', 'wearit', 'animals', 'magic'].includes(cat.id) ? 'checked' : '';
      label.innerHTML = `<input type="checkbox" value="${cat.id}" ${checked} /> <span>${cat.icon} ${cat.name} (${cat.clues.length})</span>`;
      grid.appendChild(label);
    }
  }

  bindEvents() {
    document.querySelectorAll('.title-mode-card').forEach((card) => {
      card.addEventListener('click', () => this.actions.enterMode(card.dataset.mode));
    });
    document.getElementById('btn-title-gallery').addEventListener('click', () => this.openGallery());
    document.getElementById('btn-close-gallery').addEventListener('click', () => this.closeAll());
    document.getElementById('btn-close-bottle-win').addEventListener('click', () => {
      this.closeAll();
      this.actions.nextBottleOrder();
    });
    this.bindPictionaryModalEvents();
  }

  bindPictionaryModalEvents() {
    document.getElementById('btn-pic-start-match').addEventListener('click', () => {
      const cats = Array.from(document.querySelectorAll('#pic-cat-grid input:checked')).map((el) => el.value);
      const customRaw = document.getElementById('input-custom-clues').value;
      const customList = customRaw.split(',').map((s) => s.trim()).filter(Boolean);
      if (customList.length) saveCustomClues(customList);
      const coop = document.querySelector('input[name="pic-format"]:checked')?.value !== 'teams';
      const teamCount = Number(document.getElementById('select-team-count').value) || 2;
      const roundSeconds = Number(document.getElementById('select-round-sec').value) || 60;
      const kidsBoost = document.getElementById('check-kids-boost').checked;
      this.actions.startPictionaryMatch({ coop, teamCount, roundSeconds, kidsVsGrownups: kidsBoost, categories: cats });
    });

    document.getElementById('btn-pic-reveal-clue').addEventListener('click', () => this.actions.revealClue());
    document.getElementById('btn-pic-swap-clue').addEventListener('click', () => this.actions.swapClue());
    document.getElementById('btn-pic-speak-clue').addEventListener('click', () => this.actions.speakClue());
    document.getElementById('btn-pic-begin-draw').addEventListener('click', () => this.actions.beginPictionaryTurn());
    document.getElementById('btn-pic-play-again').addEventListener('click', () => this.actions.openPicSetup());
    document.getElementById('btn-pic-download-strip').addEventListener('click', () => this.actions.downloadPolaroidStrip());
    document.querySelectorAll('.gallery-tab').forEach((t) => {
      t.addEventListener('click', () => this.renderGalleryTab(t.dataset.gtab));
    });
    document.querySelectorAll('.modal-close-btn').forEach((b) => {
      b.addEventListener('click', () => this.closeAll());
    });
  }

  showOverlay(id) {
    document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
    if (id) document.getElementById(id)?.classList.remove('hidden');
  }

  closeAll() {
    if (this.timelapseTimer) {
      clearInterval(this.timelapseTimer);
      this.timelapseTimer = null;
    }
    this.showOverlay(null);
  }

  showTitle(visible) {
    document.getElementById('title-screen').classList.toggle('hidden', !visible);
    document.getElementById('title-stars').textContent = `⭐ ${this.state.starsTotal} Stars`;
  }

  showBottleWin(res, order) {
    document.getElementById('bottle-win-stars').textContent = '⭐'.repeat(res.stars) + '☆'.repeat(3 - res.stars);
    document.getElementById('bottle-win-msg').textContent = order
      ? `${order.customer} loved your ${order.presetName} bottle!`
      : 'Gorgeous Corked Sand Bottle saved to your Shelf!';
    document.getElementById('bottle-win-stats').textContent = `Fill: ${res.fillPct}%  •  Color Match: ${res.matchPct}%`;
    this.showOverlay('modal-bottle-win');
  }

  showPicReady(party) {
    const team = party.currentTeam();
    document.getElementById('pic-ready-team').textContent = `${team.icon} ${team.name}'s Turn! (Round ${party.roundNum})`;
    document.getElementById('pic-clue-box').classList.toggle('hidden', !party.clueRevealed);
    document.getElementById('btn-pic-reveal-clue').classList.toggle('hidden', party.clueRevealed);
    document.getElementById('btn-pic-begin-draw').classList.toggle('hidden', !party.clueRevealed);
    if (party.currentClue) {
      document.getElementById('pic-clue-emoji').textContent = party.currentClue.emoji;
      document.getElementById('pic-clue-word').textContent = party.currentClue.word;
      document.getElementById('pic-clue-cat').textContent = party.currentClue.category + (party.currentClue.isProp ? ' • Try 📌 Pin Prop to Head!' : '');
    }
    this.showOverlay('modal-pic-ready');
  }

  showPicSummary(party) {
    const board = document.getElementById('pic-summary-scores');
    board.innerHTML = party.teams
      .map((t) => `<div class="score-chip" style="border-color:${t.color}">${t.icon} ${t.name}: <b>${t.score}</b></div>`)
      .join('');
    const strip = document.getElementById('pic-polaroid-grid');
    strip.innerHTML = party.polaroids.length
      ? party.polaroids.map((p) => `<div class="polaroid-card"><img src="${p.url}" alt="${p.word}" /><span>${p.teamName} (+${p.points}⭐)</span></div>`).join('')
      : '<p class="empty-note">No clues guessed yet — try drawing with your hand or mouse next round!</p>';
    this.showOverlay('modal-pic-summary');
  }

  async openGallery() {
    this.showOverlay('modal-gallery');
    await this.renderGalleryTab('artworks');
  }

  async renderGalleryTab(tab) {
    document.querySelectorAll('.gallery-tab').forEach((b) => b.classList.toggle('active', b.dataset.gtab === tab));
    const grid = document.getElementById('gallery-grid');
    grid.innerHTML = '<p class="empty-note">Loading...</p>';
    if (tab === 'bottles') {
      const bottles = await listBottles();
      grid.innerHTML = bottles.length ? '' : '<p class="empty-note">No corked bottles yet! Visit the Sand Bottle Shop to cork one.</p>';
      for (const b of bottles) {
        const card = document.createElement('div');
        card.className = 'gallery-card';
        card.innerHTML = `<img src="${b.pngUrl}" alt="${b.bottleId}" /><div class="g-meta"><b>${'⭐'.repeat(b.stars)}</b><span>${b.customer}</span></div>`;
        grid.appendChild(card);
      }
      return;
    }
    const items = await listArtworks();
    grid.innerHTML = items.length ? '' : '<p class="empty-note">No saved sand art yet — click 💾 Save to add your first masterpiece!</p>';
    for (const item of items) {
      grid.appendChild(this.buildArtworkCard(item));
    }
  }

  buildArtworkCard(item) {
    const card = document.createElement('div');
    card.className = 'gallery-card';
    card.innerHTML = `
      <img src="${item.pngUrl}" alt="${item.title}" />
      <div class="g-meta"><b>${item.title}</b><span>by ${item.artist}</span></div>
      <div class="g-actions">
        <button type="button" class="pill-btn small g-load">🎨 Load</button>
        ${item.timelapse?.length > 1 ? '<button type="button" class="pill-btn small g-play">▶️ Timelapse</button>' : ''}
        <button type="button" class="pill-btn small g-dl">⬇️</button>
        <button type="button" class="pill-btn small g-del">🗑️</button>
      </div>`;
    card.querySelector('.g-load').addEventListener('click', () => {
      this.actions.loadSavedArtwork(item);
      this.closeAll();
    });
    card.querySelector('.g-dl').addEventListener('click', () => triggerPngDownload(item.pngUrl, `lilah-sand-${item.id}.png`));
    card.querySelector('.g-del').addEventListener('click', async () => {
      await deleteArtwork(item.id);
      this.renderGalleryTab('artworks');
    });
    const playBtn = card.querySelector('.g-play');
    if (playBtn) {
      playBtn.addEventListener('click', () => this.playTimelapse(card.querySelector('img'), item.timelapse));
    }
    return card;
  }

  playTimelapse(imgEl, frames) {
    if (this.timelapseTimer) clearInterval(this.timelapseTimer);
    let idx = 0;
    this.timelapseTimer = setInterval(() => {
      imgEl.src = frames[idx];
      idx++;
      if (idx >= frames.length) {
        clearInterval(this.timelapseTimer);
        this.timelapseTimer = null;
      }
    }, 180);
  }
}
