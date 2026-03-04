// Game engine - core game logic

class GameEngine {
  constructor() {
    this.currentRound = null;
    this.maxGuesses = 5;
    this.difficulty = 'medium';
  }

  async initialize() {
    await Promise.all([
      dictionary.load((msg) => this.onLoadProgress?.(msg)),
      particleManager.load()
    ]);
  }

  startNewRound() {
    const particles = particleManager.selectForRound({
      difficulty: this.difficulty,
      prefixCount: 3,
      suffixCount: 3,
      rootCount: 4
    });

    this.currentRound = {
      particles,
      guesses: [],
      guessHistory: [],
      bestWord: null,
      bestScore: 0,
      startTime: Date.now()
    };

    return particles;
  }

  submitGuess(word) {
    if (!this.currentRound) {
      return { success: false, error: 'No active round' };
    }

    if (this.currentRound.guesses.length >= this.maxGuesses) {
      return { success: false, error: 'No guesses remaining' };
    }

    const normalizedWord = word.toLowerCase().trim();

    if (!normalizedWord) {
      return { success: false, error: 'Please enter a word' };
    }

    // Check if already guessed
    if (this.currentRound.guesses.includes(normalizedWord)) {
      return { success: false, error: 'Already guessed', duplicate: true };
    }

    // Validate word exists in dictionary
    const isValidWord = dictionary.isValid(normalizedWord);

    // Check particle usage
    const particleCheck = this.validateParticleUsage(normalizedWord);

    const guess = {
      word: normalizedWord,
      isValidWord,
      usesParticles: particleCheck.valid,
      particlesUsed: particleCheck.particlesUsed,
      score: 0,
      timestamp: Date.now()
    };

    // Calculate score if valid
    if (isValidWord && particleCheck.valid) {
      guess.score = scoringSystem.calculateScore(normalizedWord, particleCheck.particlesUsed);

      if (guess.score > this.currentRound.bestScore) {
        this.currentRound.bestWord = normalizedWord;
        this.currentRound.bestScore = guess.score;
      }
    }

    // Record the guess
    this.currentRound.guesses.push(normalizedWord);
    this.currentRound.guessHistory.push(guess);

    return {
      success: true,
      guess,
      guessesRemaining: this.maxGuesses - this.currentRound.guesses.length,
      isNewBest: guess.score > 0 && guess.score === this.currentRound.bestScore
    };
  }

  validateParticleUsage(word) {
    const { prefixes, suffixes, roots } = this.currentRound.particles;
    const usedParticles = [];
    let remaining = word;

    // Try prefixes first (from the start of the word)
    for (const prefix of prefixes) {
      if (remaining.startsWith(prefix.particle)) {
        usedParticles.push(prefix);
        remaining = remaining.slice(prefix.particle.length);
        break; // Only allow one prefix
      }
    }

    // Try suffixes (from the end of the word)
    for (const suffix of suffixes) {
      if (remaining.endsWith(suffix.particle)) {
        usedParticles.push(suffix);
        remaining = remaining.slice(0, -suffix.particle.length);
        break; // Only allow one suffix
      }
    }

    // Check if remaining contains a root
    let hasRoot = false;
    for (const root of roots) {
      if (remaining.includes(root.particle)) {
        usedParticles.push(root);
        hasRoot = true;
        // Don't break - could have multiple roots in compound words
      }
    }

    // Also check original word for roots (they might overlap with prefix/suffix)
    if (!hasRoot) {
      for (const root of roots) {
        if (word.includes(root.particle)) {
          usedParticles.push(root);
          hasRoot = true;
          break;
        }
      }
    }

    // Valid if uses at least 2 particles OR contains a root
    return {
      valid: usedParticles.length >= 2 || hasRoot,
      particlesUsed: usedParticles,
      remaining
    };
  }

  // Get all available particles as flat array for autocomplete
  getAvailableParticles() {
    if (!this.currentRound) return [];

    const { prefixes, suffixes, roots } = this.currentRound.particles;
    return [...prefixes, ...roots, ...suffixes];
  }

  getRoundSummary() {
    if (!this.currentRound) return null;

    return {
      bestWord: this.currentRound.bestWord,
      bestScore: this.currentRound.bestScore,
      totalGuesses: this.currentRound.guesses.length,
      maxGuesses: this.maxGuesses,
      guessHistory: this.currentRound.guessHistory,
      duration: Date.now() - this.currentRound.startTime,
      particles: this.currentRound.particles
    };
  }

  // Check if a word can be entirely composed of available particles
  canBeComposedOfParticles(word, particles, usedParticles = []) {
    // Base case: word fully consumed
    if (word === '') {
      return { valid: true, particlesUsed: usedParticles };
    }

    // Try each particle - see if it matches the front of the word
    for (const particle of particles) {
      if (word.startsWith(particle.particle)) {
        // Recursively try to consume the rest
        const remaining = word.slice(particle.particle.length);
        const result = this.canBeComposedOfParticles(remaining, particles, [...usedParticles, particle]);
        if (result.valid) {
          return result;
        }
      }
    }

    // No particle matched - word cannot be composed
    return { valid: false, particlesUsed: [] };
  }

  // Find the longest possible word using the current particles
  findLongestPossibleWord() {
    if (!this.currentRound || !dictionary.loaded) return null;

    const particles = this.getAvailableParticles();
    let longestWord = null;
    let longestLength = 0;

    // Search through dictionary for words that can be entirely composed of our particles
    for (const word of dictionary.words) {
      // Skip very short or very long words for performance
      if (word.length < 4 || word.length > 25) continue;

      // Check if this word can be entirely composed of our particles
      const particleCheck = this.canBeComposedOfParticles(word, particles);

      if (particleCheck.valid && word.length > longestLength) {
        longestWord = word;
        longestLength = word.length;
      }
    }

    return longestWord;
  }

  // Validate particle usage for any word (not just current round)
  validateParticleUsageForWord(word, particles) {
    const prefixes = particles.filter(p => p.type === 'prefix');
    const suffixes = particles.filter(p => p.type === 'suffix');
    const roots = particles.filter(p => p.type === 'root');

    const usedParticles = [];
    let remaining = word;

    // Try prefixes first
    for (const prefix of prefixes) {
      if (remaining.startsWith(prefix.particle)) {
        usedParticles.push(prefix);
        remaining = remaining.slice(prefix.particle.length);
        break;
      }
    }

    // Try suffixes
    for (const suffix of suffixes) {
      if (remaining.endsWith(suffix.particle)) {
        usedParticles.push(suffix);
        remaining = remaining.slice(0, -suffix.particle.length);
        break;
      }
    }

    // Check for roots
    let hasRoot = false;
    for (const root of roots) {
      if (word.includes(root.particle)) {
        usedParticles.push(root);
        hasRoot = true;
      }
    }

    return {
      valid: usedParticles.length >= 2 || hasRoot,
      particlesUsed: usedParticles
    };
  }

  get guessesRemaining() {
    if (!this.currentRound) return 0;
    return this.maxGuesses - this.currentRound.guesses.length;
  }

  get isRoundOver() {
    return this.currentRound && this.currentRound.guesses.length >= this.maxGuesses;
  }
}

// Export singleton instance
const game = new GameEngine();
