const digitsOnly = (value: string): boolean => /^\d+$/.test(value);
const checkDigit = (sum: number): number => (10 - (sum % 10)) % 10;

/** CLABE MOD 10: weights 3-7-1 repeat over the first 17 digits. */
export function isValidClabe(value: string): boolean {
  if (!/^\d{18}$/.test(value)) return false;
  const weights = [3, 7, 1] as const;
  let sum = 0;
  for (let index = 0; index < 17; index += 1) {
    sum += (Number(value[index]) * weights[index % weights.length]) % 10;
  }
  return Number(value[17]) === checkDigit(sum);
}

/** ABA routing checksum: weights 3-7-1 repeat over all nine digits. */
export function isValidAbaRouting(value: string): boolean {
  if (!digitsOnly(value) || value.length !== 9) return false;
  const weights = [3, 7, 1] as const;
  const sum = [...value].reduce((total, digit, index) => total + Number(digit) * weights[index % weights.length], 0);
  return sum % 10 === 0;
}
