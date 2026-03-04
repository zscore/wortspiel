const fs = require('fs');
const path = require('path');

// Load dictionary
const dictionaryPath = path.join(__dirname, '../data/dictionary.txt');
const dictionary = fs.readFileSync(dictionaryPath, 'utf-8')
    .split('\n')
    .map(w => w.trim().toLowerCase())
    .filter(w => w.length > 0);

console.log(`Dictionary loaded: ${dictionary.length} words\n`);

// Load particles
const particlesPath = path.join(__dirname, '../data/particles.json');
const particles = JSON.parse(fs.readFileSync(particlesPath, 'utf-8'));

// Combine all roots
const allRoots = [
    ...particles.roots_nouns.map(r => ({ ...r, category: 'noun' })),
    ...particles.roots_adjectives.map(r => ({ ...r, category: 'adjective' })),
    ...particles.roots_verbs.map(r => ({ ...r, category: 'verb' })),
    ...particles.roots_body.map(r => ({ ...r, category: 'body' }))
];

console.log(`Total roots to analyze: ${allRoots.length}\n`);

// Analyze each root
const results = allRoots.map(root => {
    const rootLower = root.particle.toLowerCase();
    const matchingWords = dictionary.filter(word => word.includes(rootLower));
    return {
        root: root.particle,
        meaning: root.meaning,
        category: root.category,
        currentCommonality: root.commonality,
        matchCount: matchingWords.length,
        sampleWords: matchingWords.slice(0, 5)
    };
});

// Sort by match count (descending)
results.sort((a, b) => b.matchCount - a.matchCount);

// Calculate percentiles for categorization
const counts = results.map(r => r.matchCount);
const maxCount = Math.max(...counts);
const minCount = Math.min(...counts);

// Define thresholds based on distribution
const p75 = counts[Math.floor(counts.length * 0.25)]; // top 25%
const p50 = counts[Math.floor(counts.length * 0.50)]; // top 50%
const p25 = counts[Math.floor(counts.length * 0.75)]; // bottom 25%

console.log('=== DISTRIBUTION STATISTICS ===');
console.log(`Max matches: ${maxCount}`);
console.log(`Min matches: ${minCount}`);
console.log(`Top 25% threshold (very common): >= ${p75} matches`);
console.log(`Top 50% threshold (common): >= ${p50} matches`);
console.log(`Bottom 25% threshold (rare): < ${p25} matches`);
console.log('');

// Categorize
const categorize = (count) => {
    if (count >= p75) return 'very_common';
    if (count >= p50) return 'common';
    if (count >= p25) return 'uncommon';
    return 'rare';
};

// Add suggested category
results.forEach(r => {
    r.suggestedCommonality = categorize(r.matchCount);
});

// Print results grouped by suggested category
console.log('=== VERY COMMON (top 25%) ===');
console.log('Root\t\tMatches\tMeaning\t\t\tCategory\tCurrent\t\tSample Words');
console.log('-'.repeat(120));
results.filter(r => r.suggestedCommonality === 'very_common').forEach(r => {
    const rootPad = r.root.padEnd(12);
    const meaningPad = r.meaning.padEnd(20);
    const catPad = r.category.padEnd(10);
    const currPad = r.currentCommonality.padEnd(10);
    console.log(`${rootPad}\t${r.matchCount}\t${meaningPad}\t${catPad}\t${currPad}\t${r.sampleWords.join(', ')}`);
});

console.log('\n=== COMMON (top 50%) ===');
console.log('Root\t\tMatches\tMeaning\t\t\tCategory\tCurrent\t\tSample Words');
console.log('-'.repeat(120));
results.filter(r => r.suggestedCommonality === 'common').forEach(r => {
    const rootPad = r.root.padEnd(12);
    const meaningPad = r.meaning.padEnd(20);
    const catPad = r.category.padEnd(10);
    const currPad = r.currentCommonality.padEnd(10);
    console.log(`${rootPad}\t${r.matchCount}\t${meaningPad}\t${catPad}\t${currPad}\t${r.sampleWords.join(', ')}`);
});

console.log('\n=== UNCOMMON (bottom 50%) ===');
console.log('Root\t\tMatches\tMeaning\t\t\tCategory\tCurrent\t\tSample Words');
console.log('-'.repeat(120));
results.filter(r => r.suggestedCommonality === 'uncommon').forEach(r => {
    const rootPad = r.root.padEnd(12);
    const meaningPad = r.meaning.padEnd(20);
    const catPad = r.category.padEnd(10);
    const currPad = r.currentCommonality.padEnd(10);
    console.log(`${rootPad}\t${r.matchCount}\t${meaningPad}\t${catPad}\t${currPad}\t${r.sampleWords.join(', ')}`);
});

console.log('\n=== RARE (bottom 25%) ===');
console.log('Root\t\tMatches\tMeaning\t\t\tCategory\tCurrent\t\tSample Words');
console.log('-'.repeat(120));
results.filter(r => r.suggestedCommonality === 'rare').forEach(r => {
    const rootPad = r.root.padEnd(12);
    const meaningPad = r.meaning.padEnd(20);
    const catPad = r.category.padEnd(10);
    const currPad = r.currentCommonality.padEnd(10);
    console.log(`${rootPad}\t${r.matchCount}\t${meaningPad}\t${catPad}\t${currPad}\t${r.sampleWords.join(', ')}`);
});

// Summary statistics
console.log('\n=== SUMMARY ===');
console.log(`Very Common: ${results.filter(r => r.suggestedCommonality === 'very_common').length} roots`);
console.log(`Common: ${results.filter(r => r.suggestedCommonality === 'common').length} roots`);
console.log(`Uncommon: ${results.filter(r => r.suggestedCommonality === 'uncommon').length} roots`);
console.log(`Rare: ${results.filter(r => r.suggestedCommonality === 'rare').length} roots`);

// Check for mismatches between current and suggested commonality
console.log('\n=== COMMONALITY MISMATCHES (current vs suggested) ===');
const mismatches = results.filter(r => {
    const current = r.currentCommonality;
    const suggested = r.suggestedCommonality;
    // Map suggested to the original scale
    const suggestedSimple = suggested === 'very_common' ? 'high' :
                            suggested === 'common' ? 'high' :
                            suggested === 'uncommon' ? 'medium' : 'low';
    return current !== suggestedSimple;
});

console.log(`Found ${mismatches.length} potential mismatches:\n`);
mismatches.forEach(r => {
    const suggestedSimple = r.suggestedCommonality === 'very_common' ? 'high' :
                            r.suggestedCommonality === 'common' ? 'high' :
                            r.suggestedCommonality === 'uncommon' ? 'medium' : 'low';
    console.log(`${r.root}: current=${r.currentCommonality}, suggested=${suggestedSimple} (${r.matchCount} matches)`);
});

// Output JSON for easy updating
console.log('\n=== JSON OUTPUT FOR UPDATING particles.json ===');
const updateData = {};
results.forEach(r => {
    const suggestedSimple = r.suggestedCommonality === 'very_common' ? 'high' :
                            r.suggestedCommonality === 'common' ? 'high' :
                            r.suggestedCommonality === 'uncommon' ? 'medium' : 'low';
    updateData[r.root] = {
        matchCount: r.matchCount,
        currentCommonality: r.currentCommonality,
        suggestedCommonality: suggestedSimple
    };
});

// Save detailed results to a JSON file
const outputPath = path.join(__dirname, '../data/root-analysis.json');
fs.writeFileSync(outputPath, JSON.stringify({
    analyzedAt: new Date().toISOString(),
    dictionarySize: dictionary.length,
    totalRoots: allRoots.length,
    thresholds: { p75, p50, p25 },
    results: results
}, null, 2));

console.log(`\nDetailed results saved to: ${outputPath}`);
