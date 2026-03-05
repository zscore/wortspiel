// Game engine - core game logic

class GameEngine {
  constructor() {
    this.currentRound = null;
    this.maxGuesses = 5;
    this.difficulty = 'medium';
    this.roguelikeMode = false;
    this.cheatEnabled = true;
  }

  setCheatEnabled(enabled) {
    this.cheatEnabled = enabled;
  }

  async initialize() {
    await Promise.all([
      dictionary.load((msg) => this.onLoadProgress?.(msg)),
      particleManager.load(),
      definitionManager.load((msg) => this.onLoadProgress?.(msg))
    ]);
  }

  startNewRound() {
    let particles;

    if (this.roguelikeMode) {
      // Use roguelike particle pool
      particles = roguelikeState.getAllAvailableParticles();
    } else {
      // Original behavior
      particles = particleManager.selectForRound({
        difficulty: this.difficulty,
        prefixCount: 3,
        suffixCount: 3,
        rootCount: 4
      });
    }

    this.currentRound = {
      particles,
      guesses: [],
      guessHistory: [],
      bestWord: null,
      bestScore: 0,
      totalScore: 0,
      startTime: Date.now(),
      minWordLength: this.roguelikeMode ? roguelikeState.getMinWordLength() : 0
    };

    return particles;
  }

  checkRoundSuccess() {
    if (!this.roguelikeMode || !this.currentRound) {
      return { success: true };
    }

    const minLength = this.currentRound.minWordLength;
    const bestWord = this.currentRound.bestWord;

    if (!bestWord || bestWord.length < minLength) {
      return {
        success: false,
        reason: 'failed_length',
        required: minLength,
        achieved: bestWord ? bestWord.length : 0
      };
    }

    return { success: true, wordLength: bestWord.length };
  }

  submitGuess(word) {
    if (!this.currentRound) {
      return { success: false, error: 'No active round' };
    }

    // Check if out of guesses
    if (this.currentRound.guesses.length >= this.maxGuesses) {
      return { success: false, error: 'No guesses remaining' };
    }

    const normalizedWord = word.toLowerCase().trim();

    if (!normalizedWord) {
      return { success: false, error: 'Please enter a word' };
    }

    // Check if already guessed this round
    if (this.currentRound.guesses.includes(normalizedWord)) {
      return { success: false, error: 'Already guessed', duplicate: true };
    }

    // In roguelike mode, check if word was used in a previous round
    if (this.roguelikeMode && roguelikeState.isWordUsed(normalizedWord)) {
      return { success: false, error: 'Already used in a previous round', duplicate: true };
    }

    // Validate word exists in dictionary
    const isValidWord = dictionary.isValid(normalizedWord);

    // Check particle usage
    const particleCheck = this.validateParticleUsage(normalizedWord);

    // In roguelike mode, reject words that don't use particles (without counting)
    // but invalid dictionary words DO count against guesses
    if (this.roguelikeMode) {
      if (!particleCheck.valid) {
        return { success: false, error: 'Must use the given particles', rejected: true };
      }
    }

    // Check if word meets minimum length requirement (roguelike mode)
    const minLength = this.currentRound.minWordLength || 0;
    const meetsLengthRequirement = normalizedWord.length >= minLength;

    const guess = {
      word: normalizedWord,
      isValidWord,
      usesParticles: particleCheck.valid,
      particlesUsed: particleCheck.particlesUsed,
      meetsLengthRequirement,
      score: 0,
      timestamp: Date.now(),
      definition: isValidWord ? definitionManager.getDefinition(normalizedWord) : null
    };

    // Calculate score if valid
    if (isValidWord && particleCheck.valid) {
      guess.score = scoringSystem.calculateScore(normalizedWord, particleCheck.particlesUsed);

      // Add to total score (classic mode uses sum of all valid words)
      this.currentRound.totalScore += guess.score;

      if (guess.score > this.currentRound.bestScore) {
        this.currentRound.bestWord = normalizedWord;
        this.currentRound.bestScore = guess.score;
      }

      // In roguelike mode, track used words so they can't be reused
      if (this.roguelikeMode) {
        roguelikeState.addUsedWord(normalizedWord);
      }
    }

    // Record the guess
    this.currentRound.guesses.push(normalizedWord);
    this.currentRound.guessHistory.push(guess);

    return {
      success: true,
      guess,
      guessesRemaining: this.maxGuesses - this.currentRound.guesses.length,
      isNewBest: guess.score > 0 && guess.score === this.currentRound.bestScore,
      isRoundOver: this.currentRound.guesses.length >= this.maxGuesses
    };
  }

  validateParticleUsage(word) {
    const { prefixes, suffixes, roots } = this.currentRound.particles;
    const usedParticles = [];
    let remaining = word;
    let usedHelperEnding = null;

    // Try prefixes first (from the start of the word)
    for (const prefix of prefixes) {
      if (remaining.startsWith(prefix.particle)) {
        usedParticles.push(prefix);
        remaining = remaining.slice(prefix.particle.length);
        break; // Only allow one prefix
      }
    }

    // In roguelike mode, check for helper endings before suffix check
    if (this.roguelikeMode && roguelikeState.helperEndings.length > 0) {
      // Sort by length descending to match longer endings first
      const sortedEndings = [...roguelikeState.helperEndings].sort((a, b) => b.length - a.length);
      for (const ending of sortedEndings) {
        if (remaining.endsWith(ending)) {
          usedHelperEnding = ending;
          remaining = remaining.slice(0, -ending.length);
          break;
        }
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
      helperEndingUsed: usedHelperEnding,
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

    const summary = {
      bestWord: this.currentRound.bestWord,
      bestScore: this.currentRound.bestScore,
      totalScore: this.currentRound.totalScore,
      totalGuesses: this.currentRound.guesses.length,
      maxGuesses: this.maxGuesses,
      guessHistory: this.currentRound.guessHistory,
      duration: Date.now() - this.currentRound.startTime,
      particles: this.currentRound.particles
    };

    if (this.roguelikeMode) {
      const roundCheck = this.checkRoundSuccess();
      summary.roguelike = {
        roundNumber: roguelikeState.currentRound,
        minWordLength: this.currentRound.minWordLength,
        roundPassed: roundCheck.success,
        failReason: roundCheck.reason,
        totalScore: roguelikeState.totalScore
      };
    }

    return summary;
  }

  // Check if a word can be entirely composed of available particles using DP
  canBeComposedOfParticles(word, particles) {
    const n = word.length;
    // dp[i] = true if word[0:i] can be composed of particles
    const dp = new Array(n + 1).fill(false);
    dp[0] = true;

    for (let i = 1; i <= n; i++) {
      for (const particle of particles) {
        const pLen = particle.particle.length;
        if (pLen <= i && dp[i - pLen]) {
          const substr = word.slice(i - pLen, i);
          if (substr === particle.particle) {
            dp[i] = true;
            break;
          }
        }
      }
    }

    return { valid: dp[n], particlesUsed: [] };
  }

  // Get all words that have been used (this round + roguelike previous rounds)
  getUsedWords() {
    const usedWords = new Set();

    // Add words guessed this round
    if (this.currentRound) {
      for (const word of this.currentRound.guesses) {
        usedWords.add(word.toLowerCase());
      }
    }

    // In roguelike mode, add words from previous rounds
    if (this.roguelikeMode && roguelikeState.usedWords) {
      for (const word of roguelikeState.usedWords) {
        usedWords.add(word.toLowerCase());
      }
    }

    return usedWords;
  }

  // Find the longest possible word using the current particles
  findLongestPossibleWord() {
    if (!this.currentRound || !dictionary.loaded) return null;

    const particles = this.getAvailableParticles();

    // Build a set of particle strings for quick lookup
    const particleStrings = particles.map(p => p.particle);

    // Include helper endings in roguelike mode
    if (this.roguelikeMode && roguelikeState.helperEndings.length > 0) {
      particleStrings.push(...roguelikeState.helperEndings);
    }

    // Get words already used
    const usedWords = this.getUsedWords();

    // Get words sorted by length descending (longest first)
    // This lets us return early once we find a match
    const sortedWords = dictionary.getSortedByLength();

    for (const word of sortedWords) {
      if (word.length < 4) continue; // Skip very short words
      if (usedWords.has(word)) continue; // Skip already used words

      if (this.canBeComposedOfParticlesOptimized(word, particleStrings)) {
        return word;
      }
    }

    return null;
  }

  // Find the shortest valid word that meets the minimum length requirement
  findMinValidWord() {
    if (!this.currentRound || !dictionary.loaded) return null;

    const particles = this.getAvailableParticles();
    const particleStrings = particles.map(p => p.particle);

    // Include helper endings in roguelike mode
    if (this.roguelikeMode && roguelikeState.helperEndings.length > 0) {
      particleStrings.push(...roguelikeState.helperEndings);
    }

    const minLength = this.currentRound.minWordLength || 4;

    // Get words already used
    const usedWords = this.getUsedWords();

    // Get words sorted by length ascending (shortest first)
    const sortedWords = dictionary.getSortedByLength().slice().reverse();

    for (const word of sortedWords) {
      if (word.length < minLength) continue; // Skip words below minimum
      if (word.length < 4) continue; // Skip very short words
      if (usedWords.has(word)) continue; // Skip already used words

      if (this.canBeComposedOfParticlesOptimized(word, particleStrings)) {
        return word;
      }
    }

    return null;
  }

  // Optimized version that works with string array for better performance
  // Each particle can only be used once
  canBeComposedOfParticlesOptimized(word, particleStrings) {
    // Use backtracking with a set to track used particle indices
    const used = new Set();
    return this._canComposeSingleUse(word, 0, particleStrings, used);
  }

  // Recursive helper that ensures each particle is used at most once
  _canComposeSingleUse(word, pos, particleStrings, used) {
    if (pos === word.length) return true;

    for (let i = 0; i < particleStrings.length; i++) {
      if (used.has(i)) continue;

      const particle = particleStrings[i];
      const pLen = particle.length;

      if (pos + pLen <= word.length && word.slice(pos, pos + pLen) === particle) {
        used.add(i);
        if (this._canComposeSingleUse(word, pos + pLen, particleStrings, used)) {
          return true;
        }
        used.delete(i);
      }
    }

    return false;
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

  setRoguelikeMode(enabled, seed = null) {
    this.roguelikeMode = enabled;
    if (enabled) {
      roguelikeState.startRun(seed);
    }
  }
}

// Export singleton instance
const game = new GameEngine();
