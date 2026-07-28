import { ms } from './ms.util';

describe('ms', () => {
  it('parses milliseconds', () => {
    expect(ms('500ms')).toBe(500);
  });

  it('parses seconds', () => {
    expect(ms('30s')).toBe(30 * 1000);
  });

  it('parses minutes', () => {
    expect(ms('15m')).toBe(15 * 60 * 1000);
  });

  it('parses hours', () => {
    expect(ms('2h')).toBe(2 * 60 * 60 * 1000);
  });

  it('parses days', () => {
    expect(ms('7d')).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it('trims surrounding whitespace', () => {
    expect(ms('  15m  ')).toBe(15 * 60 * 1000);
  });

  it('throws on an unrecognized unit', () => {
    expect(() => ms('15x')).toThrow('Invalid duration string');
  });

  it('throws on a value with no unit', () => {
    expect(() => ms('15')).toThrow('Invalid duration string');
  });

  it('throws on an empty string', () => {
    expect(() => ms('')).toThrow('Invalid duration string');
  });
});