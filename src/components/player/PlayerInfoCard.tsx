import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { RatingSparkline } from '@/components/shared/FormSparkline';
import type { PlayerDetail } from '@/lib/db/queries/player';
import type { Locale } from '@/lib/i18n/config';
import { getLocalizedCountryName } from '@/lib/constants/country-names-i18n';
import { computeAge, isUnderage } from '@/lib/utils/age';
import { INTL_LOCALE } from '@/lib/utils/date';
import type { verifiedPlayerProfile } from '@/lib/player/profile-facts';

interface PlayerInfoCardProps {
  player: PlayerDetail;
  locale: Locale;
  lastRatings: number[];
  preferredFoot: ReturnType<typeof verifiedPlayerProfile>['preferredFoot'];
}

export function PlayerInfoCard({
  player,
  locale,
  lastRatings,
  preferredFoot,
}: PlayerInfoCardProps) {
  const t = useTranslations('playerPage');
  const tMatch = useTranslations('matchDetail');
  const age = computeAge(player.birthDate);
  const underage = isUnderage(player.birthDate);
  const birthCountry = getLocalizedCountryName(player.birthCountryCode, locale);
  const birthPlace = [player.birthPlace, birthCountry].filter(Boolean).join(', ');
  const rows: { label: string; value: ReactNode }[] = [];

  if (age != null) rows.push({ label: t('age'), value: age });
  if (player.birthDate && !underage) {
    const date = new Date(player.birthDate);
    if (Number.isFinite(date.getTime())) {
      rows.push({
        label: t('dateOfBirth'),
        value: (
          <time dateTime={player.birthDate}>
            {new Intl.DateTimeFormat(INTL_LOCALE[locale], {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              timeZone: 'UTC',
            }).format(date)}
          </time>
        ),
      });
    }
  }
  if (birthPlace) rows.push({ label: t('birthPlace'), value: birthPlace });
  if (player.height && !underage) {
    rows.push({
      label: t('height'),
      value: player.height.includes('cm') ? player.height : `${player.height} cm`,
    });
  }
  if (player.weight && !underage) {
    rows.push({
      label: t('weight'),
      value: player.weight.includes('kg') ? player.weight : `${player.weight} kg`,
    });
  }

  if (preferredFoot) rows.push({ label: t('preferredFoot'), value: t(preferredFoot) });

  const ratings = lastRatings.filter((rating) => Number.isFinite(rating) && rating > 0);
  const average = ratings.length
    ? (ratings.reduce((total, rating) => total + rating, 0) / ratings.length).toFixed(1)
    : null;

  return (
    <>
      {rows.length > 0 && (
        <section className="player-section">
          <h2>{t('playerInfo')}</h2>
          <dl className="player-data-card player-info-list">
            {rows.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  <bdi>{value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {average && (
        <section className="player-section">
          <h2>{tMatch('recentForm')}</h2>
          <div className="player-data-card player-form">
            <div>
              <strong>
                <bdi>{average}</bdi>
              </strong>
              <span>{t('rating')}</span>
            </div>
            {ratings.length > 1 && (
              <span aria-hidden="true">
                <RatingSparkline ratings={ratings} width={112} height={34} />
              </span>
            )}
          </div>
        </section>
      )}
    </>
  );
}
