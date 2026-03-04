// Particles module - handles particle data and random selection

class ParticleManager {
  constructor() {
    this.data = null;
    this.loaded = false;
  }

  async load() {
    if (this.loaded) return;

    try {
      const response = await fetch('data/particles.json');
      const rawData = await response.json();

      // Combine all root categories into a single roots array
      this.data = {
        prefixes: rawData.prefixes,
        suffixes: rawData.suffixes,
        roots: [
          ...(rawData.roots_nouns || []),
          ...(rawData.roots_adjectives || []),
          ...(rawData.roots_verbs || []),
          ...(rawData.roots_body || [])
        ],
        startConditions: rawData.startConditions || {
          rootCount: 3,
          suffixCount: 2,
          prefixCount: 2
        }
      };

      this.loaded = true;
    } catch (error) {
      console.error('Failed to load particles:', error);
      throw error;
    }
  }

  // Select random particles for a round
  selectForRound(config = {}) {
    if (!this.loaded) {
      throw new Error('Particles not loaded');
    }

    const {
      prefixCount = 3,
      suffixCount = 3,
      rootCount = 4,
      difficulty = 'medium'
    } = config;

    return {
      prefixes: this.selectRandom(this.data.prefixes, prefixCount, difficulty, 'prefix'),
      suffixes: this.selectRandom(this.data.suffixes, suffixCount, difficulty, 'suffix'),
      roots: this.selectRandom(this.data.roots, rootCount, difficulty, 'root')
    };
  }

  selectRandom(pool, count, difficulty, type) {
    // Filter by difficulty
    let filtered = pool;

    if (difficulty === 'easy') {
      filtered = pool.filter(p => p.commonality === 'high');
    } else if (difficulty === 'medium') {
      filtered = pool.filter(p => p.commonality !== 'low');
    }
    // 'hard' uses all particles

    // Shuffle and take first 'count' items
    const shuffled = this.shuffle([...filtered]);
    return shuffled.slice(0, count).map(p => ({
      ...p,
      type
    }));
  }

  shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  // Get randomized start conditions
  getStartConditions(difficulty = 'medium') {
    if (!this.loaded) {
      throw new Error('Particles not loaded');
    }

    const { rootCount, suffixCount, prefixCount } = this.data.startConditions;

    return {
      roots: this.selectRandom(this.data.roots, rootCount, difficulty, 'root'),
      suffixes: this.selectRandom(this.data.suffixes, suffixCount, difficulty, 'suffix'),
      prefixes: this.selectRandom(this.data.prefixes, prefixCount, difficulty, 'prefix')
    };
  }

  // Get all particles as a flat array
  getAllParticles() {
    if (!this.loaded) return [];

    return [
      ...this.data.prefixes.map(p => ({ ...p, type: 'prefix' })),
      ...this.data.roots.map(p => ({ ...p, type: 'root' })),
      ...this.data.suffixes.map(p => ({ ...p, type: 'suffix' }))
    ];
  }
}

// Export singleton instance
const particleManager = new ParticleManager();
