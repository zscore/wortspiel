// Roguelike mode state management

const HELPER_ENDINGS = [
  { ending: 'e', meaning: 'noun/adj ending' },
  { ending: 'en', meaning: 'infinitive/plural' },
  { ending: 'er', meaning: 'comparative/agent' },
  { ending: 'es', meaning: 'genitive/adj ending' },
  { ending: 'n', meaning: 'plural/dative' },
  { ending: 't', meaning: 'verb conjugation' },
  { ending: 'st', meaning: '2nd person verb' }
];

class RoguelikeState {
  constructor() {
    this.reset();
  }

  reset() {
    this.currentRound = 1;
    this.totalScore = 0;
    this.isRunActive = false;
    this.runEnded = false;
    this.endReason = null;
    this.runSeed = null;
    this.isCustomSeed = false;

    // Starting particles (selected by player at run start)
    this.startingParticles = null;

    // Permanent particle pool (acquired through rewards)
    this.permanentPool = {
      prefixes: [],
      suffixes: [],
      roots: []
    };

    // Helper endings (earned on even rounds)
    this.helperEndings = [];

    // Words used during this run (cannot be reused)
    this.usedWords = [];
  }

  addUsedWord(word) {
    if (!this.usedWords.includes(word)) {
      this.usedWords.push(word);
    }
  }

  isWordUsed(word) {
    return this.usedWords.includes(word);
  }

  getStartingParticles() {
    if (this.startingParticles) {
      return this.startingParticles;
    }
    // Fallback if not initialized (shouldn't happen)
    return particleManager.getStartConditions();
  }

  getAllAvailableParticles() {
    const starting = this.getStartingParticles();
    return {
      prefixes: [...starting.prefixes, ...this.permanentPool.prefixes],
      suffixes: [...starting.suffixes, ...this.permanentPool.suffixes],
      roots: [...starting.roots, ...this.permanentPool.roots]
    };
  }

  getMinWordLength() {
    // Round 1: 4, Round 2: 5, etc. No cap!
    return 3 + this.currentRound;
  }

  addParticle(particle) {
    const type = particle.type;
    const pool = type === 'prefix' ? this.permanentPool.prefixes :
                 type === 'suffix' ? this.permanentPool.suffixes :
                 this.permanentPool.roots;

    if (!pool.some(p => p.particle === particle.particle)) {
      pool.push({ ...particle });
    }
  }

  addHelperEnding(ending) {
    if (!this.helperEndings.includes(ending)) {
      this.helperEndings.push(ending);
    }
  }

  hasHelperEnding(ending) {
    return this.helperEndings.includes(ending);
  }

  advanceRound() {
    this.currentRound++;
  }

  endRun(reason) {
    this.runEnded = true;
    this.endReason = reason;
    this.isRunActive = false;
  }

  startRun(seed = null) {
    this.reset();

    // Track whether seed was user-provided or auto-generated
    this.isCustomSeed = seed !== null;

    // Generate or use provided seed
    this.runSeed = seed !== null ? seed : Math.floor(Math.random() * 2147483647);

    // Starting particles will be set by player selection
    this.startingParticles = {
      prefixes: [],
      roots: [],
      suffixes: []
    };

    // Run becomes active after player selects starting particles
    this.isRunActive = false;
    console.log('Roguelike run initialized - seed:', this.runSeed);
  }

  setStartingParticles(selected) {
    this.startingParticles = {
      prefixes: selected.prefix ? [selected.prefix] : [],
      roots: selected.root ? [selected.root] : [],
      suffixes: selected.suffix ? [selected.suffix] : []
    };
    this.isRunActive = true;
    console.log('Starting particles set:',
      this.startingParticles.prefixes.map(p => p.particle).join(', '),
      this.startingParticles.roots.map(p => p.particle).join(', '),
      this.startingParticles.suffixes.map(p => p.particle).join(', ')
    );
  }

  getDefaultStartingParticles() {
    // Fallback particles if randomization fails
    return {
      prefixes: [
        { particle: 'un', meaning: 'negation', commonality: 'high', type: 'prefix' },
        { particle: 'ver', meaning: 'change/completion', commonality: 'high', type: 'prefix' }
      ],
      roots: [
        { particle: 'arbeit', meaning: 'work', commonality: 'high', type: 'root' },
        { particle: 'freund', meaning: 'friend', commonality: 'high', type: 'root' },
        { particle: 'stand', meaning: 'state', commonality: 'medium', type: 'root' }
      ],
      suffixes: [
        { particle: 'ung', meaning: 'action (noun)', commonality: 'high', type: 'suffix' },
        { particle: 'lich', meaning: 'like (adj)', commonality: 'high', type: 'suffix' }
      ]
    };
  }

  getSeed() {
    return this.runSeed;
  }

  // Generate reward options after completing a round
  generateRewardOptions() {
    const currentParticles = this.getAllAvailableParticles();
    const ownedSet = new Set([
      ...currentParticles.prefixes.map(p => p.particle),
      ...currentParticles.suffixes.map(p => p.particle),
      ...currentParticles.roots.map(p => p.particle)
    ]);

    // Get all particles from the manager and filter out owned ones
    const allParticles = particleManager.getAllParticles();
    let available = allParticles.filter(p => !ownedSet.has(p.particle));

    // Weighted particle selection: 20% prefix, 20% suffix, 60% root
    const particleRewards = [];
    for (let i = 0; i < 3; i++) {
      const roll = Math.random();
      let targetType;
      if (roll < 0.2) {
        targetType = 'prefix';
      } else if (roll < 0.4) {
        targetType = 'suffix';
      } else {
        targetType = 'root';
      }

      // Filter available particles by target type
      const availableOfType = available.filter(p => p.type === targetType);
      if (availableOfType.length > 0) {
        const shuffled = this.shuffle([...availableOfType]);
        const picked = shuffled[0];
        particleRewards.push(picked);
        // Remove from available pool to avoid duplicates
        available = available.filter(p => p.particle !== picked.particle);
      }
    }

    // Offer endings on round 2 (5-letter round) and every 5th round after
    let endingRewards = [];
    if (this.currentRound === 2 || this.currentRound % 5 === 0) {
      const availableEndings = HELPER_ENDINGS.filter(e => !this.helperEndings.includes(e.ending));
      const shuffledEndings = this.shuffle([...availableEndings]);
      endingRewards = shuffledEndings.slice(0, 2);
    }

    return {
      particles: particleRewards,
      endings: endingRewards
    };
  }

  shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }
}

const roguelikeState = new RoguelikeState();
