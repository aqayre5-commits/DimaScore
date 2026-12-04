import { DEFAULT_SHARE_IMAGE } from '@/lib/seo/default-share-image';

export const alt = 'DimaScore';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OGImage() {
  return Response.redirect(DEFAULT_SHARE_IMAGE.url, 308);
}
