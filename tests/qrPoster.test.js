import { describe, it, expect } from 'vitest';
import { shopLink, shortCode } from '../components/qrPoster';

describe('counter poster', () => {
  it('links the QR to the shop page and nothing else', () => {
    expect(shopLink('https://printa-app.vercel.app', 'abc123')).toBe('https://printa-app.vercel.app/p/abc123');
  });
  it('never puts bank details in the link', () => {
    expect(shopLink('https://x.test', 'u1')).not.toMatch(/account|bank|\?/);
  });
  it('shows the code customers type, without the PRNTA- prefix', () => {
    expect(shortCode('PRNTA-7K2Q9X')).toBe('7K2Q9X');
    expect(shortCode(undefined)).toBe('');
  });
});
