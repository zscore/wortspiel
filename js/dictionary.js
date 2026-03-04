// Dictionary module - handles loading and validating German words

class Dictionary {
  constructor() {
    this.words = null;
    this.loaded = false;
    this.loading = false;
    this._sortedByLength = null;
  }

  async load(progressCallback) {
    if (this.loaded) return;
    if (this.loading) return;

    this.loading = true;

    try {
      if (progressCallback) progressCallback('Fetching dictionary...');

      const response = await fetch('data/dictionary.txt');
      const text = await response.text();

      if (progressCallback) progressCallback('Processing words...');

      // Split into lines and create a Set for O(1) lookups
      // Store lowercase versions for case-insensitive matching
      const lines = text.split('\n');
      this.words = new Set();

      for (const line of lines) {
        const word = line.trim().toLowerCase();
        if (word) {
          this.words.add(word);
        }
      }

      this.loaded = true;
      if (progressCallback) progressCallback(`Loaded ${this.words.size.toLocaleString()} words`);

    } catch (error) {
      console.error('Failed to load dictionary:', error);
      throw error;
    } finally {
      this.loading = false;
    }
  }

  isValid(word) {
    if (!this.loaded) {
      throw new Error('Dictionary not loaded');
    }
    return this.words.has(word.toLowerCase());
  }

  // Find all valid words that start with the given prefix
  findWordsStartingWith(prefix, limit = 10) {
    if (!this.loaded) return [];

    const results = [];
    const lowerPrefix = prefix.toLowerCase();

    for (const word of this.words) {
      if (word.startsWith(lowerPrefix)) {
        results.push(word);
        if (results.length >= limit) break;
      }
    }

    return results;
  }

  // Get words sorted by length (longest first), cached for performance
  getSortedByLength() {
    if (!this.loaded) return [];

    if (!this._sortedByLength) {
      this._sortedByLength = [...this.words].sort((a, b) => b.length - a.length);
    }

    return this._sortedByLength;
  }

  // Get total word count
  get size() {
    return this.words ? this.words.size : 0;
  }
}

// Export singleton instance
const dictionary = new Dictionary();
