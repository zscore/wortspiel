// Particles module - handles particle data and random selection

class ParticleManager {
  constructor() {
    this.data = null;
    this.loaded = false;
    this.seed = null;
  }

  // Seeded random number generator (mulberry32)
  seededRandom() {
    if (this.seed === null) {
      return Math.random();
    }
    this.seed |= 0;
    this.seed = this.seed + 0x6D2B79F5 | 0;
    let t = Math.imul(this.seed ^ this.seed >>> 15, 1 | this.seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }

  setSeed(seed) {
    this.seed = seed;
  }

  clearSeed() {
    this.seed = null;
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

    // Use weighted selection for roots, uniform for prefixes/suffixes
    if (type === 'root') {
      return this.weightedSelectByCommonality([...filtered], count, type);
    }

    // Shuffle and take first 'count' items
    const shuffled = this.shuffle([...filtered]);
    return shuffled.slice(0, count).map(p => ({
      ...p,
      type
    }));
  }

  weightedSelectByCommonality(pool, count, type) {
    const weights = { high: 0.80, medium: 0.15, low: 0.05 };
    const selected = [];

    for (let i = 0; i < count && pool.length > 0; i++) {
      // Group remaining particles by commonality
      const byCommonality = {
        high: pool.filter(p => p.commonality === 'high'),
        medium: pool.filter(p => p.commonality === 'medium'),
        low: pool.filter(p => p.commonality === 'low')
      };

      // Calculate available weights (only tiers with particles)
      let totalWeight = 0;
      const availableWeights = {};
      for (const [tier, particles] of Object.entries(byCommonality)) {
        if (particles.length > 0) {
          availableWeights[tier] = weights[tier];
          totalWeight += weights[tier];
        }
      }

      // Normalize weights and pick a tier
      const roll = this.seededRandom() * totalWeight;
      let cumulative = 0;
      let chosenTier = null;

      for (const [tier, weight] of Object.entries(availableWeights)) {
        cumulative += weight;
        if (roll < cumulative) {
          chosenTier = tier;
          break;
        }
      }

      // Fallback to any available tier
      if (!chosenTier) {
        chosenTier = Object.keys(availableWeights)[0];
      }

      // Pick random particle from chosen tier
      const tierPool = byCommonality[chosenTier];
      const idx = Math.floor(this.seededRandom() * tierPool.length);
      const particle = tierPool[idx];

      selected.push({ ...particle, type });

      // Remove from pool to avoid duplicates
      const poolIdx = pool.findIndex(p => p.particle === particle.particle);
      if (poolIdx !== -1) {
        pool.splice(poolIdx, 1);
      }
    }

    return selected;
  }

  shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(this.seededRandom() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  // Get randomized start conditions
  getStartConditions(difficulty = 'medium') {
    if (!this.loaded || !this.data) {
      console.warn('Particles not loaded, cannot get start conditions');
      return null;
    }

    const { rootCount = 3, suffixCount = 2, prefixCount = 2 } = this.data.startConditions || {};
    console.log('getStartConditions - counts:', { rootCount, suffixCount, prefixCount });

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
