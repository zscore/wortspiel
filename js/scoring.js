// Scoring module - calculates points for words

class ScoringSystem {
  constructor() {
    this.basePointsPerLetter = 10;
    this.bonuses = {
      longWord: { threshold: 10, multiplier: 1.5 },
      veryLongWord: { threshold: 15, multiplier: 2.0 },
      multipleParticles: 50, // per extra particle beyond 2
      rareParticle: 25,
      perfectComposite: 100 // uses prefix + root + suffix
    };
  }

  calculateScore(word, particlesUsed) {
    let score = 0;

    // Base score: points per letter
    score += word.length * this.basePointsPerLetter;

    // Length bonuses
    if (word.length >= this.bonuses.veryLongWord.threshold) {
      score = Math.floor(score * this.bonuses.veryLongWord.multiplier);
    } else if (word.length >= this.bonuses.longWord.threshold) {
      score = Math.floor(score * this.bonuses.longWord.multiplier);
    }

    // Particle usage bonuses
    if (particlesUsed && particlesUsed.length > 0) {
      const types = new Set(particlesUsed.map(p => p.type));

      // Perfect composite bonus (prefix + root + suffix)
      if (types.has('prefix') && types.has('root') && types.has('suffix')) {
        score += this.bonuses.perfectComposite;
      }

      // Multiple particles bonus
      if (particlesUsed.length > 2) {
        score += (particlesUsed.length - 2) * this.bonuses.multipleParticles;
      }

      // Rare particle bonus
      const rareCount = particlesUsed.filter(p => p.commonality === 'low').length;
      score += rareCount * this.bonuses.rareParticle;
    }

    return Math.round(score);
  }

  // Get breakdown of score for display
  getScoreBreakdown(word, particlesUsed) {
    const breakdown = [];

    const baseScore = word.length * this.basePointsPerLetter;
    breakdown.push({ label: `${word.length} letters`, points: baseScore });

    if (word.length >= this.bonuses.veryLongWord.threshold) {
      breakdown.push({ label: 'Very long word (2x)', points: baseScore });
    } else if (word.length >= this.bonuses.longWord.threshold) {
      breakdown.push({ label: 'Long word (1.5x)', points: Math.floor(baseScore * 0.5) });
    }

    if (particlesUsed && particlesUsed.length > 0) {
      const types = new Set(particlesUsed.map(p => p.type));

      if (types.has('prefix') && types.has('root') && types.has('suffix')) {
        breakdown.push({ label: 'Perfect composite', points: this.bonuses.perfectComposite });
      }

      if (particlesUsed.length > 2) {
        const bonus = (particlesUsed.length - 2) * this.bonuses.multipleParticles;
        breakdown.push({ label: `${particlesUsed.length} particles`, points: bonus });
      }

      const rareCount = particlesUsed.filter(p => p.commonality === 'low').length;
      if (rareCount > 0) {
        breakdown.push({ label: `${rareCount} rare particle(s)`, points: rareCount * this.bonuses.rareParticle });
      }
    }

    return breakdown;
  }
}

// Export singleton instance
const scoringSystem = new ScoringSystem();
