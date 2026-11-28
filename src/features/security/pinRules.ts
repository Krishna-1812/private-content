export const PIN_LENGTH = 6;

export type PinProblem = 'length' | 'repeated' | 'sequence' | 'common';

/** PINs so common they'd be guessed in the first handful of tries. */
const COMMON = new Set([
  '123123',
  '121212',
  '112233',
  '696969',
  '159753',
  '147258',
  '102030',
  '520520',
  '111222',
  '789456',
  '000000',
]);

/** Returns why a PIN is too weak, or `null` if it's acceptable. */
export function pinProblem(pin: string): PinProblem | null {
  if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) return 'length';
  if (/^(\d)\1+$/.test(pin)) return 'repeated';
  const digits = [...pin].map(Number);
  const asc = digits.every((d, i) => i === 0 || d === (digits[i - 1]! + 1) % 10);
  const desc = digits.every((d, i) => i === 0 || d === (digits[i - 1]! + 9) % 10);
  if (asc || desc) return 'sequence';
  if (COMMON.has(pin)) return 'common';
  return null;
}
