/**
 * Pure ONI radiation calculation utilities.
 *
 * This file deliberately contains no DOM code, making the observed game rules
 * easy to test and reuse independently of the interface.
 */
(function exposeRadiationMath(root, factory) {
  const api = factory();
  root.RadiationMath = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createRadiationMath() {
  "use strict";

  const RADS_PER_KG = 0.165;

  // Indexed by absolute [dy][dx]. The mask reaches two cells in every direction.
  const FALLOFF_MASK = Object.freeze([
    Object.freeze([1, 0.75, 0.25]),
    Object.freeze([0.75, 0.5, 0.15]),
    Object.freeze([0.25, 0.15, 0.1]),
  ]);

  function ceilToOneDecimal(value) {
    return Math.ceil(value * 10) / 10;
  }

  function getFalloffMultiplier(source, target) {
    const dx = Math.abs(target.x - source.x);
    const dy = Math.abs(target.y - source.y);
    return dx <= 2 && dy <= 2 ? FALLOFF_MASK[dy][dx] : 0;
  }

  function getMultiplierSum(sources, target) {
    return sources.reduce(
      (sum, source) => sum + getFalloffMultiplier(source, target),
      0,
    );
  }

  function calculateRadiationAtCell(sources, target, equalMassKg) {
    const multiplierSum = getMultiplierSum(sources, target);
    const actualRads = RADS_PER_KG * equalMassKg * multiplierSum;
    return {
      ...target,
      multiplierSum,
      actualRads,
      displayedRads: Math.round(actualRads),
    };
  }

  function calculateRadiationField(sources, cells, equalMassKg) {
    return cells.map((cell) => calculateRadiationAtCell(sources, cell, equalMassKg));
  }

  /**
   * Returns the equal-mass solution for a whole-number overlay target.
   * The lower rounding boundary is inclusive; the upper boundary is exclusive.
   */
  function calculateEqualMass(sources, target, desiredDisplayedRads) {
    const multiplierSum = getMultiplierSum(sources, target);

    if (multiplierSum === 0) {
      return { error: "The selected source tiles do not affect the chosen target cell." };
    }

    const minimumMassEach =
      (desiredDisplayedRads - 0.5) / (RADS_PER_KG * multiplierSum);
    const maximumMassEach =
      (desiredDisplayedRads + 0.5) / (RADS_PER_KG * multiplierSum);
    const recommendedMassEach = ceilToOneDecimal(minimumMassEach);
    const actualRads = RADS_PER_KG * recommendedMassEach * multiplierSum;

    return {
      desiredDisplayedRads,
      multiplierSum,
      minimumMassEach,
      maximumMassEach,
      recommendedMassEach,
      totalRecommendedMass: recommendedMassEach * sources.length,
      actualRads,
      displayedRads: Math.round(actualRads),
      sources: sources.map((source) => {
        const multiplier = getFalloffMultiplier(source, target);
        return {
          ...source,
          dx: source.x - target.x,
          dy: source.y - target.y,
          multiplier,
          mass: recommendedMassEach,
          contribution: RADS_PER_KG * recommendedMassEach * multiplier,
        };
      }),
    };
  }

  return Object.freeze({
    RADS_PER_KG,
    FALLOFF_MASK,
    ceilToOneDecimal,
    getFalloffMultiplier,
    getMultiplierSum,
    calculateRadiationAtCell,
    calculateRadiationField,
    calculateEqualMass,
  });
});
