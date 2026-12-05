'use client';

import { useTranslations } from 'next-intl';
import { FollowStar } from '@/components/shared/FollowStar';
import { useFollows } from '@/hooks/useFollows';

export function PlayerFollowButton({
  playerId,
  name,
  slug,
}: {
  playerId: number;
  name: string;
  slug: string;
}) {
  const t = useTranslations('homepage');
  const { followedPlayers, togglePlayer } = useFollows();
  const active = followedPlayers.has(playerId);

  return (
    <FollowStar
      active={active}
      className="pl-pin player-follow"
      iconClassName="size-5"
      label={t(active ? 'unfollowAria' : 'followAria', { name })}
      onToggle={() => togglePlayer(playerId, { n: name, slug })}
    />
  );
}
