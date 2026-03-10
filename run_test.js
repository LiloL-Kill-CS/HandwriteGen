// Test the FIXED rendering logic
const testData = { "a": [{ "strokes": [{ "points": [{ "x": 100, "y": 100, "pressure": 0.5 }, { "x": 150, "y": 100, "pressure": 0.5 }, { "x": 150, "y": 150, "pressure": 0.5 }, { "x": 100, "y": 150, "pressure": 0.5 }, { "x": 100, "y": 100, "pressure": 0.5 }], "color": "#1a1a2e", "size": 3 }], "bounds": { "minX": 100, "minY": 100, "maxX": 150, "maxY": 150 } }] };

const fontSize = 28;
const margin = 50;
const lineHeight = 42;
const charData = testData;

let maxTrainedHeight = 50;
Object.values(charData).forEach(variants => {
    variants.forEach(v => {
        const h = (v.bounds.maxY - v.bounds.minY) || 1;
        if (h > maxTrainedHeight) maxTrainedHeight = h;
    });
});

const globalBaseScale = (fontSize * 1.3) / maxTrainedHeight;
console.log("maxTrainedHeight:", maxTrainedHeight);  // expect 50
console.log("globalBaseScale:", globalBaseScale.toFixed(4));  // expect 0.728

const variant = charData["a"][0];
const bounds = variant.bounds;
const charScale = globalBaseScale;
const charWidth = (bounds.maxX - bounds.minX || 1) * charScale;

const x = margin; // cursor X
const y = margin + lineHeight; // cursor Y (=92)
const scale = charScale;

console.log("charWidth:", charWidth.toFixed(2));  // expect 36.4
console.log("Translate to:", x, y);

// Verify strokes render at visible positions
const stroke = variant.strokes[0];
const pts = stroke.points;
const baseWidth = Math.max(1.5, stroke.size * scale * 5);
console.log("lineWidth:", baseWidth.toFixed(2));  // should be > 1

console.log("Stroke points mapped to canvas:");
pts.forEach((pt, i) => {
    const rx = (pt.x - bounds.minX) * scale;
    const ry = (pt.y - bounds.minY) * scale;
    const absX = x + rx;
    const absY = y + ry;
    console.log(`  pt${i}: canvas(${rx.toFixed(1)}, ${ry.toFixed(1)}) => absolute(${absX.toFixed(1)}, ${absY.toFixed(1)})`);
});

console.log("\n✅ If all absolute coordinates are positive and less than 800x1131, the fix is correct!");
