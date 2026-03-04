#!/usr/bin/env node

// Process kaikki.org German dictionary JSONL into optimized definitions.json
// Usage: node process-definitions.js <path-to-jsonl-file>
//
// Download the file from: https://kaikki.org/dictionary/German/index.html
// Look for: kaikki.org-dictionary-German.jsonl (or .jsonl.gz)

const fs = require('fs');
const readline = require('readline');
const path = require('path');
const zlib = require('zlib');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DICTIONARY_PATH = path.join(DATA_DIR, 'dictionary.txt');
const OUTPUT_PATH = path.join(DATA_DIR, 'definitions.json');

async function loadDictionary() {
  console.log('Loading dictionary.txt...');
  const content = fs.readFileSync(DICTIONARY_PATH, 'utf-8');
  const words = new Set(
    content.split('\n')
      .map(w => w.trim().toLowerCase())
      .filter(w => w)
  );
  console.log(`Loaded ${words.size.toLocaleString()} words from dictionary`);
  return words;
}

async function processDefinitions(inputPath) {
  const dictionary = await loadDictionary();
  const definitions = {};
  let processed = 0;
  let matched = 0;

  console.log(`\nProcessing ${inputPath}...`);

  // Handle both .jsonl and .jsonl.gz files
  let inputStream;
  if (inputPath.endsWith('.gz')) {
    inputStream = fs.createReadStream(inputPath).pipe(zlib.createGunzip());
  } else {
    inputStream = fs.createReadStream(inputPath);
  }

  const rl = readline.createInterface({
    input: inputStream,
    crlfDelay: Infinity
  });

  for await (const line of rl) {
    processed++;
    if (processed % 50000 === 0) {
      console.log(`  Processed ${processed.toLocaleString()} entries, matched ${matched.toLocaleString()}`);
    }

    try {
      const entry = JSON.parse(line);
      const word = entry.word?.toLowerCase();

      if (!word) continue;

      // Only include words in our dictionary
      if (!dictionary.has(word)) continue;

      // Skip if already have a definition (keep first)
      if (definitions[word]) continue;

      // Extract glosses from senses
      const glosses = [];
      if (entry.senses && Array.isArray(entry.senses)) {
        for (const sense of entry.senses) {
          if (sense.glosses && Array.isArray(sense.glosses) && sense.glosses.length > 0) {
            // Take first gloss from each sense
            glosses.push(sense.glosses[0]);
          }
        }
      }

      if (glosses.length > 0) {
        definitions[word] = {
          definitions: glosses.slice(0, 3), // Max 3 definitions
          pos: entry.pos || null,
          source: 'wiktionary'
        };
        matched++;
      }
    } catch (e) {
      // Skip malformed lines
    }
  }

  console.log(`\nProcessed ${processed.toLocaleString()} total entries`);
  console.log(`Matched ${matched.toLocaleString()} words with definitions`);

  // Write output
  console.log(`\nWriting ${OUTPUT_PATH}...`);
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(definitions));

  const stats = fs.statSync(OUTPUT_PATH);
  console.log(`Output file size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
  console.log('Done!');
}

// Main
const inputPath = process.argv[2];

if (!inputPath) {
  console.log('Usage: node process-definitions.js <path-to-kaikki-jsonl>');
  console.log('');
  console.log('Download the German dictionary from:');
  console.log('  https://kaikki.org/dictionary/German/index.html');
  console.log('');
  console.log('Look for: kaikki.org-dictionary-German.jsonl');
  process.exit(1);
}

if (!fs.existsSync(inputPath)) {
  console.error(`Error: File not found: ${inputPath}`);
  process.exit(1);
}

processDefinitions(inputPath);
