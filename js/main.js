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
    this.pendingRewards = null;
    this.selectedParticleReward = null;
    this.selectedEndingReward = null;
    // Starter selection
    this.selectedStarterPrefix = null;
    this.selectedStarterRoot = null;
    this.selectedStarterSuffix = null;
    // Classic mode seed tracking
    this.classicSeed = null;
    this.classicIsCustomSeed = false;
    // Classic mode helper ending
    this.classicHelperEnding = null;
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

      this.updateLoadingStatus('Ready!');

      // Show mode selection
      this.showScreen('mode');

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

    // Play again button in modal (classic mode)
    document.getElementById('play-again-btn').addEventListener('click', () => {
      this.hideModal();
      this.startNewRound();
    });

    // Mode selection buttons
    document.getElementById('classic-mode-btn').addEventListener('click', () => {
      const cheatEnabled = document.getElementById('cheat-toggle').checked;
      game.setCheatEnabled(cheatEnabled);
      game.setRoguelikeMode(false);

      // Handle seed for classic mode
      const seedInput = document.getElementById('seed-input');
      const seedValue = seedInput.value.trim();
      if (seedValue) {
        this.classicSeed = parseInt(seedValue, 10);
        this.classicIsCustomSeed = true;
        particleManager.setSeed(this.classicSeed);
      } else {
        this.classicSeed = Math.floor(Math.random() * 2147483647);
        this.classicIsCustomSeed = false;
        particleManager.setSeed(this.classicSeed);
      }
      seedInput.value = '';

      // Pick a random helper ending for classic mode
      this.classicHelperEnding = HELPER_ENDINGS[Math.floor(Math.random() * HELPER_ENDINGS.length)].ending;

      this.startGame();
    });

    document.getElementById('roguelike-mode-btn').addEventListener('click', () => {
      const cheatEnabled = document.getElementById('cheat-toggle').checked;
      game.setCheatEnabled(cheatEnabled);
      const seedInput = document.getElementById('seed-input');
      const seedValue = seedInput.value.trim();
      const seed = seedValue ? parseInt(seedValue, 10) : null;
      seedInput.value = '';
      game.setRoguelikeMode(true, seed);
      this.showStarterSelection();
    });

    // Start run button (starter selection screen)
    document.getElementById('start-run-btn').addEventListener('click', () => {
      if (this.selectedStarterPrefix && this.selectedStarterRoot && this.selectedStarterSuffix) {
        roguelikeState.setStartingParticles({
          prefix: this.selectedStarterPrefix,
          root: this.selectedStarterRoot,
          suffix: this.selectedStarterSuffix
        });
        this.startGame();
      }
    });

    // New run button (game over modal)
    document.getElementById('new-run-btn').addEventListener('click', () => {
      this.hideGameOverModal();
      this.showScreen('mode');
    });

    // Cheat buttons
    document.getElementById('cheat-min-btn').addEventListener('click', () => {
      this.showCheatMinWord();
    });

    document.getElementById('cheat-max-btn').addEventListener('click', () => {
      this.showCheatMaxWord();
    });

    // Capitulate button (roguelike mode)
    document.getElementById('capitulate-btn').addEventListener('click', () => {
      this.handleCapitulate();
    });

    // Exit button (classic mode)
    document.getElementById('classic-exit-btn').addEventListener('click', () => {
      this.handleClassicExit();
    });

    // Share button in classic panel
    document.getElementById('classic-share-btn').addEventListener('click', () => {
      this.shareClassicResults();
    });

    // Share buttons
    document.getElementById('share-classic-btn').addEventListener('click', () => {
      this.shareClassicResults();
    });

    document.getElementById('share-roguelike-btn').addEventListener('click', () => {
      this.shareRoguelikeResults();
    });
  }

  handleCapitulate() {
    if (confirm('Are you sure you want to give up this run?')) {
      const summary = game.getRoundSummary();
      roguelikeState.endRun('capitulated');
      this.showGameOver(summary);
    }
  }

  handleClassicExit() {
    if (confirm('Are you sure you want to exit? Your current progress will be lost.')) {
      particleManager.clearSeed();
      this.classicSeed = null;
      this.classicIsCustomSeed = false;
      this.classicHelperEnding = null;
      this.showScreen('mode');
    }
  }

  showCheatMinWord() {
    const resultPanel = document.getElementById('cheat-result');
    const minWordEl = document.getElementById('cheat-min-word');

    resultPanel.classList.remove('hidden');
    minWordEl.textContent = 'Computing...';
    minWordEl.classList.add('computing');

    setTimeout(() => {
      const minWord = game.findMinValidWord();
      minWordEl.classList.remove('computing');
      if (minWord) {
        minWordEl.textContent = `${minWord} (${minWord.length} letters)`;
        this.populateParticlesForWord(minWord);
      } else {
        minWordEl.textContent = 'None found';
      }
    }, 50);
  }

  showCheatMaxWord() {
    const resultPanel = document.getElementById('cheat-result');
    const maxWordEl = document.getElementById('cheat-max-word');

    resultPanel.classList.remove('hidden');
    maxWordEl.textContent = 'Computing...';
    maxWordEl.classList.add('computing');

    setTimeout(() => {
      const maxWord = game.findLongestPossibleWord();
      maxWordEl.classList.remove('computing');
      if (maxWord) {
        maxWordEl.textContent = `${maxWord} (${maxWord.length} letters)`;
        this.populateParticlesForWord(maxWord);
      } else {
        maxWordEl.textContent = 'None found';
      }
    }, 50);
  }

  // Populate the selected particles to form the given word
  populateParticlesForWord(word) {
    const particles = game.getAvailableParticles();
    const particleStrings = particles.map(p => p.particle);

    // Include helper endings in roguelike mode
    const helperEndings = [];
    if (game.roguelikeMode && roguelikeState.helperEndings.length > 0) {
      helperEndings.push(...roguelikeState.helperEndings);
    }

    // Find which particles compose this word
    const decomposition = this.decomposeWord(word, particles, helperEndings);

    if (decomposition) {
      this.selectedParticles = decomposition;
      this.renderSelectedParticles();
      this.updateCombinedWord();
    }
  }

  // Find a valid decomposition of the word into particles
  decomposeWord(word, particles, helperEndings = []) {
    const used = new Set();
    const result = [];

    // Build combined list with helper endings as pseudo-particles
    const allItems = [
      ...particles.map((p, i) => ({ ...p, index: i, isHelper: false })),
      ...helperEndings.map((e, i) => ({
        particle: e,
        type: 'ending',
        meaning: 'Helper ending',
        index: particles.length + i,
        isHelper: true
      }))
    ];

    if (this._decomposeRecursive(word, 0, allItems, used, result)) {
      return result;
    }
    return null;
  }

  _decomposeRecursive(word, pos, allItems, used, result) {
    if (pos === word.length) return true;

    for (const item of allItems) {
      if (used.has(item.index)) continue;

      const pLen = item.particle.length;
      if (pos + pLen <= word.length && word.slice(pos, pos + pLen) === item.particle) {
        used.add(item.index);
        result.push({ particle: item.particle, type: item.type, meaning: item.meaning });

        if (this._decomposeRecursive(word, pos + pLen, allItems, used, result)) {
          return true;
        }

        result.pop();
        used.delete(item.index);
      }
    }

    return false;
  }

  startGame() {
    this.showScreen('game');
    this.updateRoguelikeUI();
    this.updateCheatPanelVisibility();
    this.startNewRound();
  }

  updateCheatPanelVisibility() {
    const cheatPanel = document.getElementById('cheat-panel');
    if (game.cheatEnabled) {
      cheatPanel.classList.remove('hidden');
    } else {
      cheatPanel.classList.add('hidden');
    }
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
    this.updateRoguelikeUI();
    this.renderHelperEndings();
    this.particleSearch.focus();
  }

  updateRoguelikeUI() {
    const roguelikePanel = document.getElementById('roguelike-panel');
    const classicPanel = document.getElementById('classic-panel');
    const newRoundBtn = document.getElementById('new-round-btn');
    const usedWordsSection = document.getElementById('used-words-section');
    const capitulateBtnEl = document.getElementById('capitulate-btn');

    if (game.roguelikeMode) {
      roguelikePanel.classList.remove('hidden');
      classicPanel.classList.add('hidden');
      newRoundBtn.style.display = 'none';
      usedWordsSection.classList.remove('hidden');
      capitulateBtnEl.classList.remove('hidden');

      document.getElementById('roguelike-round').textContent = roguelikeState.currentRound;
      document.getElementById('min-length-req').textContent = roguelikeState.getMinWordLength();
      document.getElementById('roguelike-total-score').textContent = roguelikeState.totalScore;
      document.getElementById('roguelike-seed').textContent = roguelikeState.runSeed;

      this.renderUsedWords();
    } else {
      roguelikePanel.classList.add('hidden');
      classicPanel.classList.remove('hidden');
      newRoundBtn.style.display = '';
      usedWordsSection.classList.add('hidden');
      capitulateBtnEl.classList.add('hidden');

      // Update classic mode seed display
      document.getElementById('classic-seed').textContent = this.classicSeed || '-';
    }
  }

  renderUsedWords() {
    const container = document.getElementById('used-words-list');
    if (!container) return;

    const usedWords = roguelikeState.usedWords;
    if (usedWords.length === 0) {
      container.innerHTML = '<span class="no-words">No words used yet</span>';
      return;
    }

    container.innerHTML = usedWords
      .map(word => `<span class="used-word">${word}</span>`)
      .join('');
  }

  renderHelperEndings() {
    const section = document.getElementById('helper-endings-section');
    const container = document.getElementById('helper-endings-tiles');

    // Determine which endings to show based on mode
    let endings = [];
    if (game.roguelikeMode) {
      endings = roguelikeState.helperEndings;
    } else if (this.classicHelperEnding) {
      endings = [this.classicHelperEnding];
    }

    if (endings.length === 0) {
      section.classList.add('hidden');
      return;
    }

    section.classList.remove('hidden');
    container.innerHTML = '';

    for (const ending of endings) {
      const tile = document.createElement('span');
      tile.className = 'helper-ending-tile';
      tile.textContent = ending;
      tile.title = 'Helper ending - adds to your word';
      tile.addEventListener('click', () => this.addHelperEndingToWord(ending));
      container.appendChild(tile);
    }
  }

  addHelperEndingToWord(ending) {
    // Check if this helper ending is already used
    const helperParticle = {
      particle: ending,
      type: 'ending',
      meaning: 'Helper ending'
    };

    if (this.isParticleAlreadyUsed(helperParticle)) {
      this.showFeedback('Ending already used', 'warning');
      return;
    }

    // Add helper ending as a pseudo-particle for display
    this.selectedParticles.push(helperParticle);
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

  isParticleAlreadyUsed(particle) {
    // Check if this exact particle is already in the selected list
    return this.selectedParticles.some(p =>
      p.particle === particle.particle && p.type === particle.type
    );
  }

  handleParticleClick(particle) {
    // Check if particle is already used
    if (this.isParticleAlreadyUsed(particle)) {
      this.showFeedback('Particle already used', 'warning');
      return;
    }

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
    // Check if particle is already used
    if (this.isParticleAlreadyUsed(particle)) {
      this.showFeedback('Particle already used', 'warning');
      this.particleSearch.value = '';
      this.hideAutocomplete();
      this.particleSearch.focus();
      return;
    }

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
      if (result.rejected) {
        // In roguelike mode, invalid words are rejected without penalty
        this.showFeedback(result.error, 'warning');
      } else {
        this.showFeedback(result.error, result.duplicate ? 'warning' : 'error');
        this.shakeInput();
      }
      return;
    }

    // Add to history
    this.addGuessToHistory(result.guess);

    // Update displays
    this.updateGuessesDisplay();

    if (result.guess.isValidWord && result.guess.usesParticles) {
      // Check if word meets length requirement in roguelike mode
      if (game.roguelikeMode && !result.guess.meetsLengthRequirement) {
        const minLength = roguelikeState.getMinWordLength();
        this.showFeedback(`Need ${minLength}+ letters (got ${result.guess.word.length})`, 'warning');
        // Still update best word display (but don't celebrate)
        if (result.isNewBest) {
          this.updateBestWord();
        }
      } else {
        this.showFeedback(`+${result.guess.score} points!`, 'success');
        if (result.isNewBest) {
          this.updateBestWord();
          this.celebrateBestWord();
        }
      }
      // Show definition if available
      if (result.guess.definition) {
        this.showDefinition(result.guess.word, result.guess.definition);
      }
      // Update used words display in roguelike mode
      if (game.roguelikeMode) {
        this.renderUsedWords();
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
    let roundComplete = false;

    if (game.roguelikeMode) {
      // In roguelike mode, round completes when target length is met OR guesses exhausted
      if (result.guess.isValidWord && result.guess.usesParticles) {
        const minLength = roguelikeState.getMinWordLength();
        if (result.guess.word.length >= minLength) {
          roundComplete = true;
          this.showFeedback(`Target reached! ${result.guess.word.length} letters`, 'success');
        }
      }
      // Also complete if out of guesses
      if (result.isRoundOver) {
        roundComplete = true;
      }
    } else {
      // Classic mode - round over when guesses exhausted
      roundComplete = game.isRoundOver;
    }

    if (roundComplete) {
      setTimeout(() => this.handleRoundComplete(), 500);
    }

    this.particleSearch.focus();
  }

  handleRoundComplete() {
    const summary = game.getRoundSummary();

    if (game.roguelikeMode) {
      const roundCheck = game.checkRoundSuccess();

      if (!roundCheck.success) {
        // Game over - failed to meet minimum length
        roguelikeState.endRun('failed_length');
        this.showGameOver(summary);
        return;
      }

      // Round passed - add score and show rewards
      roguelikeState.totalScore += summary.bestScore;
      this.updateRoguelikeUI();

      // Generate and show reward selection
      this.pendingRewards = roguelikeState.generateRewardOptions();
      this.showRewardSelection(summary);
    } else {
      // Classic mode
      this.showRoundSummary();
    }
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
      // In roguelike mode, mark as warning if word is too short
      if (game.roguelikeMode && !guess.meetsLengthRequirement) {
        statusClass = 'warning';
        statusIcon = '⚠';
      } else {
        statusClass = 'valid';
        statusIcon = '✓';
      }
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

  showDefinition(word, definition) {
    const display = document.getElementById('definition-display');
    if (!display) return;

    const wordEl = display.querySelector('.definition-word');
    const textEl = display.querySelector('.definition-text');

    wordEl.textContent = word;

    // Format definition(s)
    const defs = definition.definitions || [definition];
    textEl.textContent = defs.slice(0, 2).join('; ');

    display.classList.remove('hidden');
    display.classList.add('show');

    // Auto-hide after 4 seconds
    setTimeout(() => {
      display.classList.add('hidden');
      display.classList.remove('show');
    }, 4000);
  }

  hideDefinition() {
    const display = document.getElementById('definition-display');
    if (display) {
      display.classList.add('hidden');
      display.classList.remove('show');
    }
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
    document.getElementById('best-word-score').textContent = summary.bestScore;
    document.getElementById('final-score').textContent = summary.totalScore;

    // Build particles used display
    const particlesUsed = document.getElementById('particles-used');
    const finalDefinition = document.getElementById('final-definition');
    const bestGuess = summary.bestWord ? summary.guessHistory.find(g => g.word === summary.bestWord) : null;

    if (bestGuess && bestGuess.particlesUsed && particlesUsed) {
      particlesUsed.innerHTML = bestGuess.particlesUsed
        .map(p => `<span class="mini-particle ${p.type}">${p.particle}</span>`)
        .join(' + ');
    } else if (particlesUsed) {
      particlesUsed.innerHTML = '';
    }

    // Show definition if available
    if (bestGuess && bestGuess.definition && finalDefinition) {
      const defs = bestGuess.definition.definitions || [bestGuess.definition];
      finalDefinition.textContent = defs.slice(0, 2).join('; ');
    } else if (finalDefinition) {
      finalDefinition.textContent = '';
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

  showRewardSelection(summary) {
    const modal = document.getElementById('reward-modal');

    // Show round summary
    document.getElementById('reward-best-word').textContent = summary.bestWord || 'None';
    document.getElementById('reward-score').textContent = summary.bestScore;

    // Show definition if available
    const rewardDefinition = document.getElementById('reward-definition');
    const bestGuess = summary.bestWord ? summary.guessHistory.find(g => g.word === summary.bestWord) : null;
    if (bestGuess && bestGuess.definition && rewardDefinition) {
      const defs = bestGuess.definition.definitions || [bestGuess.definition];
      rewardDefinition.textContent = defs.slice(0, 2).join('; ');
    } else if (rewardDefinition) {
      rewardDefinition.textContent = '';
    }

    // Render particle rewards
    const particleContainer = document.getElementById('reward-particles');
    particleContainer.innerHTML = '';

    // Reset selection tracking
    this.selectedParticleReward = null;
    this.selectedEndingReward = null;

    this.pendingRewards.particles.forEach(particle => {
      const card = this.createRewardCard(particle, 'particle');
      card.addEventListener('click', () => this.selectReward(particle, 'particle', card));
      particleContainer.appendChild(card);
    });

    // Render ending rewards if available
    const endingsSection = document.getElementById('reward-endings-section');
    const endingsContainer = document.getElementById('reward-endings');
    const hasEndings = this.pendingRewards.endings && this.pendingRewards.endings.length > 0;

    // Update instruction text based on whether endings are available
    const mainInstruction = modal.querySelector('.reward-instruction');
    const endingInstruction = endingsSection.querySelector('.reward-instruction');
    if (hasEndings) {
      mainInstruction.textContent = 'Pick a particle AND a helper ending:';
      endingInstruction.textContent = 'Also pick a helper ending:';
    } else {
      mainInstruction.textContent = 'Choose a reward to add to your toolkit:';
    }

    if (hasEndings) {
      endingsSection.classList.remove('hidden');
      endingsContainer.innerHTML = '';

      this.pendingRewards.endings.forEach(ending => {
        const card = this.createRewardCard(ending, 'ending');
        card.addEventListener('click', () => this.selectReward(ending, 'ending', card));
        endingsContainer.appendChild(card);
      });
    } else {
      endingsSection.classList.add('hidden');
    }

    modal.classList.remove('hidden');
  }

  createRewardCard(item, type) {
    const card = document.createElement('div');

    if (type === 'particle') {
      card.className = `reward-card ${item.type}`;
      card.innerHTML = `
        <div class="reward-particle">${item.particle}</div>
        <div class="reward-type">${item.type}</div>
        <div class="reward-meaning">${item.meaning}</div>
      `;
    } else {
      card.className = 'reward-card ending';
      card.innerHTML = `
        <div class="reward-ending">${item.ending}</div>
        <div class="reward-type">Helper Ending</div>
        <div class="reward-meaning">${item.meaning}</div>
      `;
    }

    return card;
  }

  selectReward(item, type, cardElement) {
    const hasEndingsAvailable = this.pendingRewards.endings && this.pendingRewards.endings.length > 0;

    if (type === 'particle') {
      // If already selected a particle, ignore
      if (this.selectedParticleReward) return;

      this.selectedParticleReward = item;
      roguelikeState.addParticle(item);

      // Mark the card as selected and disable other particle cards
      cardElement.classList.add('selected');
      document.querySelectorAll('#reward-particles .reward-card').forEach(card => {
        if (card !== cardElement) {
          card.classList.add('disabled');
        }
      });
    } else {
      // If already selected an ending, ignore
      if (this.selectedEndingReward) return;

      this.selectedEndingReward = item;
      roguelikeState.addHelperEnding(item.ending);

      // Mark the card as selected and disable other ending cards
      cardElement.classList.add('selected');
      document.querySelectorAll('#reward-endings .reward-card').forEach(card => {
        if (card !== cardElement) {
          card.classList.add('disabled');
        }
      });
    }

    // Check if we've made all required selections
    const particlePicked = this.selectedParticleReward !== null;
    const endingPicked = this.selectedEndingReward !== null;

    // On 5th rounds (when endings available), need both; otherwise just particle
    const allDone = hasEndingsAvailable ? (particlePicked && endingPicked) : particlePicked;

    if (allDone) {
      this.hideRewardModal();
      roguelikeState.advanceRound();
      this.startNewRound();
    }
  }

  hideRewardModal() {
    document.getElementById('reward-modal').classList.add('hidden');
    this.pendingRewards = null;
  }

  showGameOver(summary) {
    const modal = document.getElementById('game-over-modal');

    // Set reason based on end type
    const reasonEl = document.getElementById('game-over-reason');
    if (roguelikeState.endReason === 'capitulated') {
      reasonEl.textContent = 'You gave up.';
    } else {
      const minLength = summary.roguelike?.minWordLength || roguelikeState.getMinWordLength();
      const achieved = summary.bestWord ? summary.bestWord.length : 0;
      reasonEl.textContent = `Needed a ${minLength}+ letter word, but your best was ${achieved} letters.`;
    }

    // Set stats
    document.getElementById('final-round').textContent = roguelikeState.currentRound;
    document.getElementById('final-total-score').textContent = roguelikeState.totalScore;

    // Show collected particles
    this.renderCollectedParticles();

    modal.classList.remove('hidden');
  }

  renderCollectedParticles() {
    const container = document.getElementById('collected-list');
    container.innerHTML = '';

    const pool = roguelikeState.permanentPool;
    const allCollected = [
      ...pool.prefixes.map(p => ({ ...p, type: 'prefix' })),
      ...pool.roots.map(p => ({ ...p, type: 'root' })),
      ...pool.suffixes.map(p => ({ ...p, type: 'suffix' }))
    ];

    if (allCollected.length === 0 && roguelikeState.helperEndings.length === 0) {
      container.innerHTML = '<span style="color: var(--color-text-muted)">None collected</span>';
      return;
    }

    allCollected.forEach(p => {
      const chip = document.createElement('span');
      chip.className = `mini-particle ${p.type}`;
      chip.textContent = p.particle;
      container.appendChild(chip);
    });

    roguelikeState.helperEndings.forEach(ending => {
      const chip = document.createElement('span');
      chip.className = 'helper-ending-tile';
      chip.style.fontSize = '0.8rem';
      chip.style.padding = '0.2rem 0.5rem';
      chip.textContent = ending;
      container.appendChild(chip);
    });
  }

  hideGameOverModal() {
    document.getElementById('game-over-modal').classList.add('hidden');
  }

  // Starter selection methods
  showStarterSelection() {
    this.showScreen('starter');
    this.resetStarterSelections();
    this.renderStarterOptions();
  }

  resetStarterSelections() {
    this.selectedStarterPrefix = null;
    this.selectedStarterRoot = null;
    this.selectedStarterSuffix = null;
    this.updateStarterDisplay();
    document.getElementById('start-run-btn').disabled = true;
  }

  renderStarterOptions() {
    const allParticles = particleManager.getAllParticles();

    // Filter by type and show high/medium commonality only
    const prefixes = allParticles.filter(p => p.type === 'prefix' && p.commonality !== 'low');
    const roots = allParticles.filter(p => p.type === 'root' && p.commonality !== 'low');
    const suffixes = allParticles.filter(p => p.type === 'suffix' && p.commonality !== 'low');

    // Shuffle and take a subset
    const shuffleTake = (arr, count) => {
      const shuffled = [...arr].sort(() => Math.random() - 0.5);
      return shuffled.slice(0, count);
    };

    this.renderStarterGroup('starter-prefixes', shuffleTake(prefixes, 6), 'prefix');
    this.renderStarterGroup('starter-roots', shuffleTake(roots, 8), 'root');
    this.renderStarterGroup('starter-suffixes', shuffleTake(suffixes, 6), 'suffix');
  }

  renderStarterGroup(containerId, particles, type) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';

    particles.forEach(p => {
      const card = document.createElement('button');
      card.className = `starter-card ${type}`;
      card.innerHTML = `
        <span class="starter-card-particle">${p.particle}</span>
        <span class="starter-card-meaning">${p.meaning}</span>
      `;
      card.addEventListener('click', (e) => this.selectStarter(p, type, e.currentTarget));
      container.appendChild(card);
    });
  }

  selectStarter(particle, type, cardElement) {
    // Find the container for this type
    const containerId = type === 'prefix' ? 'starter-prefixes' :
                        type === 'root' ? 'starter-roots' : 'starter-suffixes';
    const container = document.getElementById(containerId);

    // Clear previous selection of this type
    container.querySelectorAll('.starter-card').forEach(card => {
      card.classList.remove('selected');
    });

    // Select this one
    cardElement.classList.add('selected');

    // Store selection
    if (type === 'prefix') {
      this.selectedStarterPrefix = particle;
    } else if (type === 'root') {
      this.selectedStarterRoot = particle;
    } else {
      this.selectedStarterSuffix = particle;
    }

    this.updateStarterDisplay();
    this.checkStarterComplete();
  }

  updateStarterDisplay() {
    document.getElementById('selected-prefix').textContent =
      this.selectedStarterPrefix ? this.selectedStarterPrefix.particle : '-';
    document.getElementById('selected-root').textContent =
      this.selectedStarterRoot ? this.selectedStarterRoot.particle : '-';
    document.getElementById('selected-suffix').textContent =
      this.selectedStarterSuffix ? this.selectedStarterSuffix.particle : '-';
  }

  checkStarterComplete() {
    const allSelected = this.selectedStarterPrefix &&
                        this.selectedStarterRoot &&
                        this.selectedStarterSuffix;
    document.getElementById('start-run-btn').disabled = !allSelected;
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

  shareClassicResults() {
    const summary = game.getRoundSummary();
    const cheatStatus = game.cheatEnabled ? 'On' : 'Off';
    const wordLength = summary.bestWord ? summary.bestWord.length : 0;
    const seedType = this.classicIsCustomSeed ? 'custom' : 'random';
    const validWords = summary.guessHistory.filter(g => g.isValidWord && g.usesParticles).length;

    const text = `Wortspiel - Classic Mode
Seed: ${this.classicSeed} (${seedType})
Best Word: ${summary.bestWord || 'None'} (${wordLength} letters, ${summary.bestScore} pts)
Total Score: ${summary.totalScore} pts (${validWords} valid words)
Cheat Panel: ${cheatStatus}`;

    this.copyToClipboard(text, 'share-classic-feedback');
  }

  shareRoguelikeResults() {
    const seedType = roguelikeState.isCustomSeed ? 'custom' : 'random';
    const cheatStatus = game.cheatEnabled ? 'On' : 'Off';

    let endInfo = '';
    if (roguelikeState.endReason === 'capitulated') {
      endInfo = '\nEnded: Gave up';
    } else if (roguelikeState.endReason === 'failed_length') {
      const minLength = roguelikeState.getMinWordLength();
      endInfo = `\nEnded: Failed at ${minLength}-letter requirement`;
    }

    const text = `Wortspiel - Roguelike Mode
Seed: ${roguelikeState.runSeed} (${seedType})
Rounds Survived: ${roguelikeState.currentRound}
Total Score: ${roguelikeState.totalScore} pts
Cheat Panel: ${cheatStatus}${endInfo}`;

    this.copyToClipboard(text, 'share-roguelike-feedback');
  }

  async copyToClipboard(text, feedbackElementId) {
    try {
      await navigator.clipboard.writeText(text);
      this.showCopyFeedback(feedbackElementId);
    } catch (err) {
      // Fallback for older browsers
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      this.showCopyFeedback(feedbackElementId);
    }
  }

  showCopyFeedback(feedbackElementId) {
    const feedback = document.getElementById(feedbackElementId);
    feedback.classList.remove('hidden');
    setTimeout(() => feedback.classList.add('hidden'), 2000);
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const ui = new GameUI();
  ui.init();
});
