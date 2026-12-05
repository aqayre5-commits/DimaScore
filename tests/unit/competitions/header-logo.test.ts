import { describe, expect, it } from 'vitest';
import {
  COMPETITION_LOGO_FULL,
  COMPETITION_LOGO_OVERRIDES,
  resolveCompetitionHeaderLogo,
  resolveCompetitionLogo,
  resolveCompetitionRailLogos,
} from '@/lib/constants/competition-logos';

describe('competition logo resolvers', () => {
  it.each([
    [200, '/competitions/rail/200.svg'],
    [233, '/competitions/egyptian-premier-league.svg'],
  ])('uses the approved shared crest for competition %i', (id, path) => {
    const providerLogo = 'https://example.com/provider-logo.png';
    expect(resolveCompetitionLogo(id, providerLogo)).toBe(path);
    expect(resolveCompetitionHeaderLogo(id, providerLogo)).toBe(path);
    expect(resolveCompetitionRailLogos(id, providerLogo)).toEqual({ logo: path });
  });

  it('keeps the separate Botola Pro 2 rail crest', () => {
    expect(resolveCompetitionRailLogos(201, null)).toEqual({
      logo: '/competitions/rail/201.svg',
    });
  });

  it('keeps the compact WebP on ordinary surfaces for the senior World Cup', () => {
    expect(resolveCompetitionLogo(1, 'https://example.com/api-shield.png')).toBe(
      COMPETITION_LOGO_OVERRIDES[1],
    );
    expect(COMPETITION_LOGO_OVERRIDES[1]).toBe('/competitions/wc-2026-128.webp');
  });

  it('uses the full SVG only for the big competition-page header', () => {
    expect(resolveCompetitionHeaderLogo(1, 'https://example.com/api-shield.png')).toBe(
      COMPETITION_LOGO_FULL[1],
    );
    expect(COMPETITION_LOGO_FULL[1]).toBe('/competitions/wc-2026.svg');
  });
});
