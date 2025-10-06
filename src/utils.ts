/**
 * Utility functions for LimeSurvey automation
 */

/**
 * Normalize Czech text for comparison (remove diacritics, lowercase, trim)
 */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

/**
 * Generate random multiplier between 0.30 and 0.50
 */
export function randomMultiplier(): number {
  return Math.random() * 0.2 + 0.3; // 0.3 to 0.5
}

/**
 * Calculate count with multiplier and round to nearest integer
 */
export function calculateCount(baseCount: number, multiplier?: number): number {
  const mult = multiplier ?? randomMultiplier();
  return Math.round(baseCount * mult);
}

/**
 * Convert JSON year format to UI format
 * @example "2022-2023" → "2022/2023"
 */
export function yearFormat(jsonYear: string): string {
  return jsonYear.replace("-", "/");
}

/**
 * Log with emoji for better readability
 */
export function log(emoji: string, message: string): void {
  console.log(`${emoji} ${message}`);
}
