'use client';

import dynamic from 'next/dynamic';

export const CountryMatches = dynamic(() =>
  import('./CountryMatches').then((module) => module.CountryMatches),
);
