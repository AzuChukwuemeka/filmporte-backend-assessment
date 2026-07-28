const UNIT_MS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export default function ms(input: string): number {
  const match = /^(\d+)(ms|s|m|h|d)$/.exec(input.trim());
  if (!match) {
    throw new Error(
      `Invalid duration string: "${input}". Expected formats like "15m", "7d".`,
    );
  }
  const [, value, unit] = match;
  return Number(value) * UNIT_MS[unit];
}
