const assert = require("node:assert/strict");
const { calculateEqualMass, calculateRadiationField } = require("./calculator.js");

const target = { x: 0, y: 0 };

function allCells() {
  const cells = [];
  for (let y = 2; y >= -2; y -= 1) {
    for (let x = -2; x <= 2; x += 1) cells.push({ x, y });
  }
  return cells;
}

const centerOnly = calculateEqualMass([{ x: 0, y: 0 }], target, 250);
assert.equal(centerOnly.recommendedMassEach, 1512.2);
assert.equal(centerOnly.displayedRads, 250);

const centerField = calculateRadiationField(
  [{ x: 0, y: 0 }],
  [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 2 }],
  centerOnly.recommendedMassEach,
);
assert.deepEqual(centerField.map((cell) => cell.displayedRads), [250, 187, 25]);

const zeroReach = calculateRadiationField(
  [{ x: -2, y: 2 }],
  [{ x: 2, y: -2 }],
  1000,
);
assert.equal(zeroReach[0].actualRads, 0);
assert.equal(zeroReach[0].displayedRads, 0);

const all25 = calculateEqualMass(allCells(), target, 600);
assert.ok(Math.abs(all25.multiplierSum - 8.6) < 1e-12);
assert.equal(all25.recommendedMassEach, 422.5);
assert.equal(all25.totalRecommendedMass, 10562.5);
assert.equal(all25.displayedRads, 600);

const corners = [
  { x: -2, y: 2 }, { x: 2, y: 2 }, { x: -2, y: -2 }, { x: 2, y: -2 },
];
const fourCorners = calculateEqualMass(corners, target, 600);
assert.ok(Math.abs(fourCorners.multiplierSum - 0.4) < 1e-12);
assert.equal(fourCorners.recommendedMassEach, 9083.4);
assert.equal(fourCorners.totalRecommendedMass, 36333.6);
assert.equal(fourCorners.displayedRads, 600);

console.log("All required radiation calculation cases passed.");
