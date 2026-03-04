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

  getAllAvailableParticles() {
    const starting = this.getStartingParticles();
    return {
      prefixes: [...starting.prefixes, ...this.permanentPool.prefixes],
      suffixes: [...starting.suffixes, ...this.permanentPool.suffixes],
      roots: [...starting.roots, ...this.permanentPool.roots]
    };
  }

  getMinWordLength() {
    // Round 1: 6, Round 2: 7, etc. No cap!
    return 5 + this.currentRound;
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

  startRun() {
    this.reset();
    this.isRunActive = true;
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
    const available = allParticles.filter(p => !ownedSet.has(p.particle));

    // Shuffle and take 3
    const shuffled = this.shuffle([...available]);
    const particleRewards = shuffled.slice(0, 3);

    // Offer endings on even rounds (2, 4, 6...)
    let endingRewards = [];
    if (this.currentRound % 2 === 0) {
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
