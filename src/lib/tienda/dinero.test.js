import { describe, it, expect } from 'vitest';
import { formatARS } from '@/lib/tienda/dinero';

const NBSP = String.fromCharCode(160);

describe('formatARS', () => {
  it('formato argentino, sin decimales', () => {
    expect(formatARS(50000)).toBe('$' + NBSP + '50.000');
    expect(formatARS(7200)).toBe('$' + NBSP + '7.200');
    expect(formatARS(1250000)).toBe('$' + NBSP + '1.250.000');
  });
  it('el espacio entre el $ y el número NO se puede partir en dos líneas', () => {
    expect(formatARS(24000).startsWith('$' + NBSP)).toBe(true);
    expect(formatARS(24000).includes(' ')).toBe(false);   // ningún espacio común
  });
  it('tolera basura sin romper', () => {
    expect(formatARS(undefined)).toBe('$' + NBSP + '0');
    expect(formatARS('abc')).toBe('$' + NBSP + '0');
  });
});
