import { useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { LocalTime } from '@/components/shared/LocalTime';
import { TeamMark } from '@/components/shared/TeamMark';
import type { PlayerTransfer } from '@/lib/db/queries/player';
import type { Locale } from '@/lib/i18n/config';

interface PlayerTransfersProps {
  transfers: PlayerTransfer[];
  locale: Locale;
}

function TransferTeam({ team, locale }: { team: PlayerTransfer['fromTeam']; locale: Locale }) {
  if (!team) return <span>—</span>;
  const name = team.name[locale] ?? team.name.en ?? team.code ?? '—';
  return (
    <span className="player-transfer-team">
      <TeamMark
        teamId={team.id}
        src={team.logoUrl}
        name={name}
        size={20}
        className="player-affiliation-mark"
      />
      <bdi>{name}</bdi>
    </span>
  );
}

export function PlayerTransfers({ transfers, locale }: PlayerTransfersProps) {
  const t = useTranslations('playerPage');
  if (transfers.length === 0) return null;
  return (
    <section className="player-section">
      <h2>{t('transfers')}</h2>
      <ul className="player-data-card player-transfers">
        {transfers.map((transfer) => (
          <li key={transfer.id}>
            <div className="player-transfer-route">
              <TransferTeam team={transfer.fromTeam} locale={locale} />
              <ArrowRight className="player-transfer-arrow" aria-hidden="true" />
              <TransferTeam team={transfer.toTeam} locale={locale} />
            </div>
            {(transfer.date || transfer.fee || transfer.type) && (
              <div className="player-transfer-context player-muted">
                {transfer.date && <LocalTime date={transfer.date} format="date" locale={locale} />}
                {(transfer.fee || transfer.type) && <bdi>{transfer.fee || transfer.type}</bdi>}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
