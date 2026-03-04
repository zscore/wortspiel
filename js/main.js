// Main UI module - handles all user interface interactions

class GameUI {
  constructor() {
    this.particleSearch = null;
    this.submitBtn = null;
    this.autocompleteList = null;
    this.selectedParticlesContainer = null;
    this.combinedWordDisplay = null;
    this.selectedParticles = [];
    this.draggedChip = null;
    this.draggedIndex = null;
  }

  async init() {
    // Cache DOM elements
    this.particleSearch = document.getElementById('particle-search');
    this.submitBtn = document.getElementById('submit-btn');
    this.autocompleteList = document.getElementById('autocomplete-list');
    this.selectedParticlesContainer = document.getElementById('selected-particles');
    this.combinedWordDisplay = document.getElementById('combined-word');

    // Set up event listeners
    this.setupEventListeners();

    // Show loading state
    this.showScreen('loading');
    this.updateLoadingStatus('Initializing...');

    try {
      // Initialize game engine
      game.onLoadProgress = (msg) => this.updateLoadingStatus(msg);
      await game.initialize();

      this.updateLoadingStatus('Starting game...');

      // Start first round
      try {
        this.startNewRound();
      } catch (roundError) {
        console.error('Failed to start round:', roundError);
      }

      // Switch to game screen (even if startNewRound had issues)
      this.showScreen('game');

    } catch (error) {
      this.updateLoadingStatus('Failed to load: ' + error.message);
      console.error('Initialization failed:', error);
    }
  }

  setupEventListeners() {
    // Submit button
    this.submitBtn.addEventListener('click', () => this.handleSubmit());

    // Enter key in search input
    this.particleSearch.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        // If autocomplete is showing with a focused item, select it
        const focused = this.autocompleteList.querySelector('.autocomplete-item.focused');
        if (focused && !this.autocompleteList.classList.contains('hidden')) {
          focused.click();
        } else if (this.autocompleteList.querySelectorAll('.autocomplete-item').length === 1) {
          // Auto-select if only one match
          this.autocompleteList.querySelector('.autocomplete-item').click();
        } else if (this.selectedParticles.length > 0) {
          // Submit the word if we have particles selected
          this.handleSubmit();
        }
      } else if (e.key === 'Escape') {
        this.hideAutocomplete();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.focusAutocompleteItem(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.focusAutocompleteItem(-1);
      } else if (e.key === 'Backspace' && this.particleSearch.value === '' && this.selectedParticles.length > 0) {
        // Remove last particle when backspace on empty input
        e.preventDefault();
        this.removeParticle(this.selectedParticles.length - 1);
      }
    });

    // Input changes for autocomplete
    this.particleSearch.addEventListener('input', () => this.handleSearchInput());

    // Click outside to close autocomplete
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.particle-search-wrapper')) {
        this.hideAutocomplete();
      }
    });

    // New round button
    document.getElementById('new-round-btn').addEventListener('click', () => {
      this.startNewRound();
    });

    // Play again button in modal
    document.getElementById('play-again-btn').addEventListener('click', () => {
      this.hideModal();
      this.startNewRound();
    });
  }

  startNewRound() {
    const particles = game.startNewRound();
    this.selectedParticles = [];
    this.renderParticles(particles);
    this.updateGuessesDisplay();
    this.updateBestWord();
    this.clearGuessHistory();
    this.particleSearch.value = '';
    this.renderSelectedParticles();
    this.updateCombinedWord();
    this.particleSearch.focus();
  }

  renderParticles(particles) {
    this.renderParticleGroup('prefix-tiles', particles.prefixes, 'prefix');
    this.renderParticleGroup('root-tiles', particles.roots, 'root');
    this.renderParticleGroup('suffix-tiles', particles.suffixes, 'suffix');
  }

  renderParticleGroup(containerId, particles, type) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';

    particles.forEach(p => {
      const tile = document.createElement('button');
      tile.className = `particle-tile ${type}`;
      tile.textContent = p.particle;
      tile.dataset.particle = p.particle;
      tile.dataset.type = type;
      tile.title = p.meaning;

      tile.addEventListener('click', () => this.handleParticleClick(p));

      container.appendChild(tile);
    });
  }

  handleParticleClick(particle) {
    // Add particle to selected list
    this.selectedParticles.push({ ...particle });
    this.renderSelectedParticles();
    this.updateCombinedWord();

    // Visual feedback on the tile
    const tiles = document.querySelectorAll(`.particle-tile[data-particle="${particle.particle}"]`);
    tiles.forEach(tile => {
      tile.classList.add('pop');
      setTimeout(() => tile.classList.remove('pop'), 300);
    });

    // Focus back on search
    this.particleSearch.focus();
  }

  renderSelectedParticles() {
    this.selectedParticlesContainer.innerHTML = '';

    this.selectedParticles.forEach((particle, index) => {
      const chip = document.createElement('div');
      chip.className = `particle-chip ${particle.type}`;
      chip.draggable = true;
      chip.dataset.index = index;

      const text = document.createElement('span');
      text.className = 'chip-text';
      text.textContent = particle.particle;

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'chip-delete';
      deleteBtn.textContent = '×';
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.removeParticle(index);
      });

      chip.appendChild(text);
      chip.appendChild(deleteBtn);

      // Drag events
      chip.addEventListener('dragstart', (e) => this.handleDragStart(e, index));
      chip.addEventListener('dragend', (e) => this.handleDragEnd(e));
      chip.addEventListener('dragover', (e) => this.handleDragOver(e, index));
      chip.addEventListener('dragleave', (e) => this.handleDragLeave(e));
      chip.addEventListener('drop', (e) => this.handleDrop(e, index));

      this.selectedParticlesContainer.appendChild(chip);
    });

    // Container drag events for dropping at end
    this.selectedParticlesContainer.addEventListener('dragover', (e) => {
      e.preventDefault();
      this.selectedParticlesContainer.classList.add('drag-over');
    });
    this.selectedParticlesContainer.addEventListener('dragleave', (e) => {
      if (!e.relatedTarget || !this.selectedParticlesContainer.contains(e.relatedTarget)) {
        this.selectedParticlesContainer.classList.remove('drag-over');
      }
    });
    this.selectedParticlesContainer.addEventListener('drop', () => {
      this.selectedParticlesContainer.classList.remove('drag-over');
    });
  }

  removeParticle(index) {
    this.selectedParticles.splice(index, 1);
    this.renderSelectedParticles();
    this.updateCombinedWord();
  }

  // Drag and drop handlers
  handleDragStart(e, index) {
    this.draggedIndex = index;
    this.draggedChip = e.target;
    e.target.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index);
  }

  handleDragEnd(e) {
    e.target.classList.remove('dragging');
    this.draggedIndex = null;
    this.draggedChip = null;
    // Clean up all drag-over classes
    document.querySelectorAll('.particle-chip').forEach(chip => {
      chip.classList.remove('drag-over-left', 'drag-over-right');
    });
    this.selectedParticlesContainer.classList.remove('drag-over');
  }

  handleDragOver(e, index) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    const chip = e.currentTarget;
    const rect = chip.getBoundingClientRect();
    const midX = rect.left + rect.width / 2;

    // Clear other chips' indicators
    document.querySelectorAll('.particle-chip').forEach(c => {
      if (c !== chip) {
        c.classList.remove('drag-over-left', 'drag-over-right');
      }
    });

    if (index !== this.draggedIndex) {
      if (e.clientX < midX) {
        chip.classList.add('drag-over-left');
        chip.classList.remove('drag-over-right');
      } else {
        chip.classList.add('drag-over-right');
        chip.classList.remove('drag-over-left');
      }
    }
  }

  handleDragLeave(e) {
    e.currentTarget.classList.remove('drag-over-left', 'drag-over-right');
  }

  handleDrop(e, targetIndex) {
    e.preventDefault();
    const chip = e.currentTarget;
    chip.classList.remove('drag-over-left', 'drag-over-right');

    if (this.draggedIndex === null || this.draggedIndex === targetIndex) return;

    const rect = chip.getBoundingClientRect();
    const midX = rect.left + rect.width / 2;
    const insertBefore = e.clientX < midX;

    // Reorder the array
    const [moved] = this.selectedParticles.splice(this.draggedIndex, 1);

    let newIndex = targetIndex;
    if (this.draggedIndex < targetIndex) {
      newIndex = insertBefore ? targetIndex - 1 : targetIndex;
    } else {
      newIndex = insertBefore ? targetIndex : targetIndex + 1;
    }

    this.selectedParticles.splice(newIndex, 0, moved);
    this.renderSelectedParticles();
    this.updateCombinedWord();
  }

  updateCombinedWord() {
    const combinedText = this.selectedParticles.map(p => p.particle).join('');
    const textSpan = this.combinedWordDisplay.querySelector('.combined-word-text');
    textSpan.textContent = combinedText;
  }

  getCombinedWord() {
    return this.selectedParticles.map(p => p.particle).join('');
  }

  handleSearchInput() {
    const value = this.particleSearch.value.trim().toLowerCase();

    if (!value) {
      this.hideAutocomplete();
      return;
    }

    // Find matching particles
    const availableParticles = game.getAvailableParticles();
    const matches = availableParticles.filter(p =>
      p.particle.toLowerCase().startsWith(value) ||
      p.particle.toLowerCase().includes(value)
    );

    // Sort: prefix matches first, then by length
    matches.sort((a, b) => {
      const aStarts = a.particle.toLowerCase().startsWith(value);
      const bStarts = b.particle.toLowerCase().startsWith(value);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;
      return a.particle.length - b.particle.length;
    });

    const topMatches = matches.slice(0, 6);

    if (topMatches.length > 0) {
      this.showAutocomplete(topMatches);
    } else {
      this.hideAutocomplete();
    }
  }

  showAutocomplete(particles) {
    this.autocompleteList.innerHTML = '';

    particles.forEach((p, index) => {
      const item = document.createElement('div');
      item.className = `autocomplete-item ${p.type}`;
      item.innerHTML = `
        <span class="particle-name">${p.particle}</span>
        <span class="particle-type">${p.type}</span>
      `;
      item.dataset.index = index;

      item.addEventListener('click', () => {
        this.addParticleFromAutocomplete(p);
      });

      this.autocompleteList.appendChild(item);
    });

    this.autocompleteList.classList.remove('hidden');
  }

  hideAutocomplete() {
    this.autocompleteList.classList.add('hidden');
  }

  focusAutocompleteItem(direction) {
    const items = this.autocompleteList.querySelectorAll('.autocomplete-item');
    if (items.length === 0) return;

    const current = this.autocompleteList.querySelector('.autocomplete-item.focused');
    let nextIndex = 0;

    if (current) {
      current.classList.remove('focused');
      nextIndex = parseInt(current.dataset.index) + direction;
      if (nextIndex < 0) nextIndex = items.length - 1;
      if (nextIndex >= items.length) nextIndex = 0;
    }

    items[nextIndex].classList.add('focused');
  }

  addParticleFromAutocomplete(particle) {
    this.selectedParticles.push({ ...particle });
    this.renderSelectedParticles();
    this.updateCombinedWord();
    this.particleSearch.value = '';
    this.hideAutocomplete();
    this.particleSearch.focus();

    // Visual feedback on the tile
    const tiles = document.querySelectorAll(`.particle-tile[data-particle="${particle.particle}"]`);
    tiles.forEach(tile => {
      tile.classList.add('pop');
      setTimeout(() => tile.classList.remove('pop'), 300);
    });
  }

  handleSubmit() {
    const word = this.getCombinedWord();

    if (!word) {
      this.showFeedback('Please select some particles', 'error');
      return;
    }

    const result = game.submitGuess(word);

    if (!result.success) {
      this.showFeedback(result.error, result.duplicate ? 'warning' : 'error');
      this.shakeInput();
      return;
    }

    // Add to history
    this.addGuessToHistory(result.guess);

    // Update displays
    this.updateGuessesDisplay();

    if (result.guess.isValidWord && result.guess.usesParticles) {
      this.showFeedback(`+${result.guess.score} points!`, 'success');
      if (result.isNewBest) {
        this.updateBestWord();
        this.celebrateBestWord();
      }
    } else if (!result.guess.isValidWord) {
      this.showFeedback('Not a valid German word', 'error');
    } else {
      this.showFeedback('Must use the given particles', 'warning');
    }

    // Clear selection for next guess
    this.selectedParticles = [];
    this.renderSelectedParticles();
    this.updateCombinedWord();
    this.hideAutocomplete();

    // Check if round is over
    if (game.isRoundOver) {
      setTimeout(() => this.showRoundSummary(), 500);
    }

    this.particleSearch.focus();
  }

  shakeInput() {
    this.selectedParticlesContainer.classList.add('shake');
    setTimeout(() => this.selectedParticlesContainer.classList.remove('shake'), 300);
  }

  addGuessToHistory(guess) {
    const list = document.getElementById('guess-list');
    const item = document.createElement('li');

    let statusClass = 'invalid';
    let statusIcon = '✗';

    if (guess.isValidWord && guess.usesParticles) {
      statusClass = 'valid';
      statusIcon = '✓';
    } else if (guess.isValidWord) {
      statusClass = 'warning';
      statusIcon = '~';
    }

    item.className = `guess-item ${statusClass}`;
    item.innerHTML = `
      <span class="guess-word">${guess.word}</span>
      <span class="guess-score">${guess.score > 0 ? `+${guess.score}` : statusIcon}</span>
    `;

    list.insertBefore(item, list.firstChild);
  }

  clearGuessHistory() {
    document.getElementById('guess-list').innerHTML = '';
  }

  updateGuessesDisplay() {
    document.getElementById('guesses-left').textContent = game.guessesRemaining;
  }

  updateBestWord() {
    const summary = game.getRoundSummary();
    if (summary && summary.bestWord) {
      document.getElementById('best-word').textContent = summary.bestWord;
      document.getElementById('best-score').textContent = summary.bestScore;
    } else {
      document.getElementById('best-word').textContent = '-';
      document.getElementById('best-score').textContent = '0';
    }
  }

  showFeedback(message, type) {
    const feedback = document.getElementById('feedback');
    feedback.textContent = message;
    feedback.className = `feedback ${type}`;
    feedback.classList.remove('hidden');

    setTimeout(() => {
      feedback.classList.add('hidden');
    }, 2000);
  }

  celebrateBestWord() {
    const bestDisplay = document.querySelector('.best-word-display');
    if (bestDisplay) {
      bestDisplay.classList.add('celebrate');
      setTimeout(() => bestDisplay.classList.remove('celebrate'), 500);
    }
  }

  showRoundSummary() {
    const summary = game.getRoundSummary();

    document.getElementById('final-word').textContent = summary.bestWord || 'No valid words';
    document.getElementById('final-score').textContent = summary.bestScore;

    // Build particles used display
    const particlesUsed = document.getElementById('particles-used');
    if (summary.bestWord && particlesUsed) {
      const bestGuess = summary.guessHistory.find(g => g.word === summary.bestWord);
      if (bestGuess && bestGuess.particlesUsed) {
        particlesUsed.innerHTML = bestGuess.particlesUsed
          .map(p => `<span class="mini-particle ${p.type}">${p.particle}</span>`)
          .join(' + ');
      }
    } else {
      particlesUsed.innerHTML = '';
    }

    // Show computing state for longest possible word
    const bestPossibleWord = document.getElementById('best-possible-word');
    const computingText = document.getElementById('best-possible-computing');
    bestPossibleWord.textContent = '';
    computingText.style.display = 'block';

    document.getElementById('results-modal').classList.remove('hidden');

    // Compute longest possible word asynchronously (can be slow)
    setTimeout(() => {
      const longestWord = game.findLongestPossibleWord();
      computingText.style.display = 'none';
      if (longestWord) {
        bestPossibleWord.textContent = longestWord;
      } else {
        bestPossibleWord.textContent = 'None found';
      }
    }, 100);
  }

  hideModal() {
    document.getElementById('results-modal').classList.add('hidden');
  }

  showScreen(screenName) {
    // Hide all screens
    document.querySelectorAll('.screen').forEach(screen => {
      screen.classList.add('hidden');
      screen.style.display = 'none';
    });
    // Show target screen
    const target = document.getElementById(`${screenName}-screen`);
    if (target) {
      target.classList.remove('hidden');
      target.style.display = '';
    }
  }

  updateLoadingStatus(message) {
    const status = document.getElementById('loading-status');
    if (status) {
      status.textContent = message;
    }
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const ui = new GameUI();
  ui.init();
});
