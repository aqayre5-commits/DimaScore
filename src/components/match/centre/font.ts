import { Inter } from 'next/font/google';

/**
 * Template typeface (Inter, variable). Scoped to the match centre through --mc-font; the navbar,
 * ticker and footer keep the site font. Arabic falls back to the site's Arabic face for script
 * glyphs (see match-centre.css). Use the size-adjusted fallback on a slow first visit so the
 * scoreboard can paint once without waiting for a late font swap.
 */
export const mcFont = Inter({
  subsets: ['latin'],
  display: 'optional',
  preload: false,
  adjustFontFallback: true,
  variable: '--mc-font',
});
