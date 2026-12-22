/**
 * Money utility functions.
 * All monetary values are stored as integers in paise (₹1 = 100 paise).
 * This prevents floating-point arithmetic errors.
 */

/**
 * Convert rupees (number or string) to paise.
 * Handles up to 2 decimal places.
 */
export function rupeesToPaise(rupees: number | string): number {
  const num = typeof rupees === 'string' ? parseFloat(rupees) : rupees;
  if (isNaN(num)) throw new Error('Invalid rupee amount');
  // Round to handle floating point edge cases like 10.10 * 100 = 1009.9999...
  return Math.round(num * 100);
}

/**
 * Convert paise to rupees for display.
 */
export function paiseToRupees(paise: number): number {
  return paise / 100;
}

/**
 * Format paise as INR string (e.g., ₹10,000.00).
 * Uses Indian numbering system.
 */
export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/**
 * Validate that a value is a positive integer (paise).
 */
export function isValidPaise(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/**
 * Validate that a value is a non-negative integer (paise).
 */
export function isValidPaiseOrZero(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/**
 * Safely add paise amounts. Validates all inputs.
 */
export function addPaise(...amounts: number[]): number {
  let total = 0;
  for (const amt of amounts) {
    if (!Number.isInteger(amt)) throw new Error(`Invalid paise value: ${amt}`);
    total += amt;
  }
  return total;
}

/**
 * Safely subtract paise amounts.
 */
export function subtractPaise(a: number, b: number): number {
  if (!Number.isInteger(a) || !Number.isInteger(b)) {
    throw new Error('Invalid paise values');
  }
  return a - b;
}
