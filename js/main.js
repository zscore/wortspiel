// Main UI module - handles all user interface interactions

class GameUI {
  constructor() {
    this.wordInput = null;
    this.submitBtn = null;
    this.autocompleteList = null;
    this.wordPreview = null;
    this.selectedParticles = [];
  }

  async init() {
    // Cache DOM elements
    this.wordInput = document.getElementById('word-input');
    this.submitBtn = document.getElementById('submit-btn');
    this.autocompleteList = document.getElementById('autocomplete-list');
    this.wordPreview = document.getElementById('word-preview');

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

    // Enter key in input
    this.wordInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.handleSubmit();
      } else if (e.key === 'Escape') {
        this.hideAutocomplete();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.focusAutocompleteItem(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.focusAutocompleteItem(-1);
      }
    });

    // Input changes for autocomplete
    this.wordInput.addEventListener('input', () => this.handleInputChange());

    // Click outside to close autocomplete
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.word-builder')) {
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
    this.wordInput.value = '';
    this.updateWordPreview();
    this.wordInput.focus();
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
    // Add particle to input at cursor position
    const cursorPos = this.wordInput.selectionStart;
    const before = this.wordInput.value.slice(0, cursorPos);
    const after = this.wordInput.value.slice(cursorPos);

    this.wordInput.value = before + particle.particle + after;

    // Track selected particle
    this.selectedParticles.push(particle);

    // Update preview
    this.updateWordPreview();

    // Visual feedback
    const tiles = document.querySelectorAll(`.particle-tile[data-particle="${particle.particle}"]`);
    tiles.forEach(tile => {
      tile.classList.add('pop');
      setTimeout(() => tile.classList.remove('pop'), 300);
    });

    // Focus back on input
    this.wordInput.focus();
    const newPos = cursorPos + particle.particle.length;
    this.wordInput.setSelectionRange(newPos, newPos);
  }

  handleInputChange() {
    const value = this.wordInput.value;
    this.updateWordPreview();

    // Get current word fragment (last part being typed)
    const cursorPos = this.wordInput.selectionStart;
    const textBeforeCursor = value.slice(0, cursorPos);

    // Find particles that match what's being typed
    const availableParticles = game.getAvailableParticles();
    const matches = availableParticles.filter(p =>
      p.particle.toLowerCase().startsWith(textBeforeCursor.toLowerCase()) ||
      textBeforeCursor.toLowerCase().endsWith(p.particle.slice(0, -1))
    );

    // Also check for partial matches at the end of input
    const lastChars = textBeforeCursor.slice(-5).toLowerCase();
    const partialMatches = availableParticles.filter(p =>
      p.particle.toLowerCase().startsWith(lastChars) && lastChars.length >= 2
    );

    const allMatches = [...new Set([...matches, ...partialMatches])].slice(0, 5);

    if (allMatches.length > 0 && value.length > 0) {
      this.showAutocomplete(allMatches);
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
        this.insertParticleFromAutocomplete(p);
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

  insertParticleFromAutocomplete(particle) {
    // Replace partial text with full particle
    const cursorPos = this.wordInput.selectionStart;
    const value = this.wordInput.value;

    // Find where the particle match starts
    const textBeforeCursor = value.slice(0, cursorPos);
    let insertPos = cursorPos;

    // Check if we're completing a partial match
    for (let i = 1; i <= particle.particle.length; i++) {
      const partial = particle.particle.slice(0, i);
      if (textBeforeCursor.endsWith(partial)) {
        insertPos = cursorPos - partial.length;
      }
    }

    const before = value.slice(0, insertPos);
    const after = value.slice(cursorPos);
    this.wordInput.value = before + particle.particle + after;

    this.selectedParticles.push(particle);
    this.updateWordPreview();
    this.hideAutocomplete();
    this.wordInput.focus();
  }

  updateWordPreview() {
    const word = this.wordInput.value;
    if (!word) {
      this.wordPreview.innerHTML = '<span class="preview-placeholder">Your word will appear here</span>';
      return;
    }

    // Display the word as plain text (no HTML injection issues)
    this.wordPreview.textContent = word;

    // Show detected particles below the preview (position-aware)
    const particles = game.getAvailableParticles();
    const wordLower = word.toLowerCase();
    const detected = particles.filter(p => {
      const particle = p.particle.toLowerCase();
      if (p.type === 'prefix') {
        // Prefix must be at the start
        return wordLower.startsWith(particle);
      } else if (p.type === 'suffix') {
        // Suffix must be at the end
        return wordLower.endsWith(particle);
      } else {
        // Root can be anywhere, but avoid false positives from overlapping with prefix/suffix matches
        return wordLower.includes(particle);
      }
    });

    if (detected.length > 0) {
      const detectedHtml = detected.map(p =>
        `<span class="mini-particle ${p.type}">${p.particle}</span>`
      ).join(' ');
      this.wordPreview.innerHTML = `<span class="preview-word">${this.escapeHtml(word)}</span><div class="detected-particles">${detectedHtml}</div>`;
    }
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  handleSubmit() {
    const word = this.wordInput.value.trim();

    if (!word) {
      this.showFeedback('Please enter a word', 'error');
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

    // Clear input for next guess
    this.wordInput.value = '';
    this.selectedParticles = [];
    this.updateWordPreview();
    this.hideAutocomplete();

    // Check if round is over
    if (game.isRoundOver) {
      setTimeout(() => this.showRoundSummary(), 500);
    }

    this.wordInput.focus();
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

  shakeInput() {
    this.wordInput.classList.add('shake');
    setTimeout(() => this.wordInput.classList.remove('shake'), 300);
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
