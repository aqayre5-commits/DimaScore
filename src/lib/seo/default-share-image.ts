import { BASE_URL } from '@/lib/constants/site';

export const DEFAULT_SHARE_IMAGE = {
  url: new URL('/opengraph-image-1200x630.png', BASE_URL).href,
  width: 1200,
  height: 630,
  alt: 'DimaScore',
  type: 'image/png',
};
