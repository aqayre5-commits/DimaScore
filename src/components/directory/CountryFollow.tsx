'use client';

import { useRef } from 'react';
import { Star } from 'lucide-react';
import { useFollows } from '@/hooks/useFollows';

interface FollowOption {
  id: number;
  name: string;
  label: string;
  href: string;
  logoUrl: string | null;
}

export function CountryFollow({
  teams,
  follow,
  following,
  label,
}: {
  teams: FollowOption[];
  follow: string;
  following: string;
  label: string;
}) {
  const { followedTeams, toggleTeam } = useFollows();
  const trigger = useRef<HTMLElement>(null);
  if (!teams.length) return null;
  const anyFollowed = teams.some((team) => followedTeams.has(team.id));

  return (
    <details
      className="country-follow"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.preventDefault();
          event.currentTarget.open = false;
          trigger.current?.focus();
        }
      }}
    >
      <summary
        ref={trigger}
        className="pl-pin country-follow-trigger"
        data-following={anyFollowed}
        title={anyFollowed ? following : follow}
      >
        <Star aria-hidden="true" />
        <span className="sr-only">{anyFollowed ? following : follow}</span>
      </summary>
      <div className="country-follow-options" role="group" aria-label={label}>
        {teams.map((team) => {
          const followed = followedTeams.has(team.id);
          return (
            <button
              aria-pressed={followed}
              key={team.id}
              onClick={() =>
                toggleTeam(team.id, {
                  n: team.name,
                  h: team.href,
                  ...(team.logoUrl ? { l: team.logoUrl } : {}),
                })
              }
              type="button"
            >
              <Star aria-hidden="true" />
              {team.label}
            </button>
          );
        })}
      </div>
    </details>
  );
}
