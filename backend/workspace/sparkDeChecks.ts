'use strict';

/**
 * Spark DE Knowledge checks — retired. Kept as a no-op so old imports do not crash.
 */

export function sparkDeChecksFor(_challengeId: string): null {
  return null;
}

export function gradeSparkDeChecks(
  _challengeId: string,
  _answersRaw: unknown,
): {
  applicable: boolean;
  passed: boolean;
  checks: [];
  packCheck: null;
} {
  return { applicable: false, passed: true, checks: [], packCheck: null };
}

module.exports = {
  sparkDeChecksFor,
  gradeSparkDeChecks,
};
