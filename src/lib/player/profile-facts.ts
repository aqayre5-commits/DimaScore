import type { PlayerDetail } from '@/lib/db/queries/player';
import { isUnderage } from '@/lib/utils/age';

/**
 * Verified first-party profile facts. Scope shirt numbers to the club and season
 * covered by the source because the same player can wear a different national shirt.
 */
const hakimiPsgProfile = {
  playerId: 9,
  clubId: 85,
  seasonYear: 2026,
  shirtNumber: 2,
  position: 'rightBack',
  preferredFoot: 'rightFoot',
  // PSG names his preferred foot, squad number and role.
  clubSource: 'https://www.psg.fr/en/players/achraf-hakimi',
  // UEFA confirms the club squad number for 2026/27.
  squadSource: 'https://www.uefa.com/uefachampionsleague/clubs/players/250088061--achraf-hakimi/',
  // FIFA confirms his position and preferred foot.
  playerSource: 'https://www.fifa.com/ar/articles/all-you-need-to-know-about-achraf-hakimi-ar',
} as const;

type ProfilePlayer = Pick<
  PlayerDetail,
  'id' | 'birthDate' | 'currentClub' | 'currentTeam' | 'shirtNumber'
>;

export function verifiedPlayerProfile(player: ProfilePlayer, seasonYear: number) {
  const verified = player.id === hakimiPsgProfile.playerId ? hakimiPsgProfile : null;
  const stillWithClub = verified != null && player.currentClub?.id === verified.clubId;
  const providerShirt =
    player.currentClub != null &&
    player.currentClub.id === player.currentTeam?.id &&
    Number.isInteger(player.shirtNumber) &&
    (player.shirtNumber ?? 0) > 0
      ? player.shirtNumber
      : null;
  const verifiedShirt =
    stillWithClub && seasonYear === verified.seasonYear ? verified.shirtNumber : null;

  return {
    clubShirt: isUnderage(player.birthDate) ? null : (providerShirt ?? verifiedShirt),
    position: stillWithClub ? verified.position : null,
    preferredFoot: verified?.preferredFoot ?? null,
  };
}
