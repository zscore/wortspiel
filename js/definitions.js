// Definition module - handles loading and lookup of German-English definitions

class DefinitionManager {
  constructor() {
    this.definitions = null;
    this.loaded = false;
    this.loading = false;
    this.llmCache = new Map();
  }

  async load(progressCallback) {
    if (this.loaded || this.loading) return;
    this.loading = true;

    try {
      if (progressCallback) progressCallback('Loading definitions...');

      const response = await fetch('data/definitions.json');
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      this.definitions = await response.json();

      this.loaded = true;
      if (progressCallback) {
        progressCallback(`Loaded ${Object.keys(this.definitions).length.toLocaleString()} definitions`);
      }

      // Load any cached LLM definitions from localStorage
      this.loadLLMCache();
    } catch (error) {
      console.warn('Definitions not available:', error);
      this.definitions = {};
    } finally {
      this.loading = false;
    }
  }

  getDefinition(word) {
    const normalized = word.toLowerCase().trim();

    // Check LLM cache first (runtime generated)
    if (this.llmCache.has(normalized)) {
      return this.llmCache.get(normalized);
    }

    // Check Wiktionary definitions
    if (this.definitions && this.definitions[normalized]) {
      return this.definitions[normalized];
    }

    return null;
  }

  hasDefinition(word) {
    return this.getDefinition(word) !== null;
  }

  // Add LLM-generated definition to cache (for future use)
  addLLMDefinition(word, definition) {
    const entry = {
      definitions: Array.isArray(definition) ? definition : [definition],
      source: 'llm',
      generated_at: new Date().toISOString()
    };
    this.llmCache.set(word.toLowerCase(), entry);
    this.saveLLMCache();
    return entry;
  }

  // Persist LLM cache to localStorage
  saveLLMCache() {
    try {
      const cacheObj = Object.fromEntries(this.llmCache);
      localStorage.setItem('wortspiel_llm_definitions', JSON.stringify(cacheObj));
    } catch (e) {
      console.warn('Failed to save LLM definition cache:', e);
    }
  }

  loadLLMCache() {
    try {
      const cached = localStorage.getItem('wortspiel_llm_definitions');
      if (cached) {
        const cacheObj = JSON.parse(cached);
        this.llmCache = new Map(Object.entries(cacheObj));
      }
    } catch (e) {
      console.warn('Failed to load LLM definition cache:', e);
    }
  }
}

const definitionManager = new DefinitionManager();
