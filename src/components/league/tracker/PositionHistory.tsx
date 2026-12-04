import { useFormatter, useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { TeamMark } from '@/components/shared/TeamMark';
import { PeriodSelect } from '@/components/league/template/CompetitionBits';
import {
  matchweekLabelIndexes,
  positionBounds,
  positionHistoryWindow,
  positionSegments,
  smoothPositionPath,
  type PositionHistoryClub,
  type PositionHistoryWeek,
} from './position-history-model';
import './position-history.css';

interface PositionHistoryTeam {
  id: number;
  name: string;
  logoUrl?: string | null;
}

interface PositionHistoryProps {
  teams: readonly PositionHistoryTeam[];
  weeks: readonly PositionHistoryWeek[];
  selectedWeek: number;
  mode: 'top' | 'bottom';
  focus: PositionHistoryClub;
  comparisons: readonly PositionHistoryClub[];
  onAddComparison: (id: number) => void;
  onRemoveComparison: (id: number) => void;
}

type Probe = { index: number; announce: boolean } | null;

function clubMarker(style: PositionHistoryClub['style'], x: number, y: number, radius: number) {
  switch (style) {
    case 'amber':
      return <rect x={x - radius} y={y - radius} width={2 * radius} height={2 * radius} rx={1} />;
    case 'magenta':
      return (
        <path
          d={`M${x} ${y - radius * 1.25}l${radius * 1.12} ${radius * 2.1}h${-radius * 2.24}Z`}
        />
      );
    case 'teal':
      return (
        <path
          d={`M${x} ${y - radius * 1.2}l${radius * 1.2} ${radius * 1.2}l${-radius * 1.2} ${radius * 1.2}l${-radius * 1.2} ${-radius * 1.2}Z`}
        />
      );
    default:
      return <circle cx={x} cy={y} r={radius} />;
  }
}

export function PositionHistory({
  teams,
  weeks,
  selectedWeek,
  mode,
  focus,
  comparisons,
  onAddComparison,
  onRemoveComparison,
}: PositionHistoryProps) {
  const t = useTranslations('standingsTracker');
  const { number } = useFormatter();
  const id = useId();
  const plot = useRef<SVGSVGElement>(null);
  const comparisonPicker = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [range, setRange] = useState<'recent' | 'whole'>('recent');
  const [probe, setProbe] = useState<Probe>(null);
  const visibleWeeks = positionHistoryWindow(weeks, selectedWeek, range);
  const teamsById = new Map(teams.map((team) => [team.id, team]));
  const selected = [focus, ...comparisons].flatMap(({ id, style }) => {
    const team = teamsById.get(id);
    return team ? [{ team, style, primary: id === focus.id }] : [];
  });

  const hasChart = visibleWeeks.length > 0 && selected.length > 0;
  useEffect(() => {
    if (!hasChart || !plot.current) return;
    const observer = new ResizeObserver(([measurement]) => {
      const next = Math.round(measurement.contentRect.width);
      if (next > 0) setWidth(next);
    });
    observer.observe(plot.current);
    return () => observer.disconnect();
  }, [hasChart]);

  if (!hasChart) return null;

  const { min, max } = positionBounds(
    visibleWeeks,
    selected.map(({ team }) => team.id),
    teams.length,
    mode,
  );
  const last = visibleWeeks.length - 1;
  const height = Math.max(245, 52 + (max - min) * 18);
  const left = 32;
  const right = width - 16;
  const top = 20;
  const bottom = height - 29;
  const x = (index: number) => (last === 0 ? right : left + ((right - left) * index) / last);
  const y = (rank: number) =>
    min === max ? (top + bottom) / 2 : top + ((rank - min) * (bottom - top)) / (max - min);
  const labels = matchweekLabelIndexes(visibleWeeks.length, right - left);
  const inspected = probe ? visibleWeeks[probe.index] : undefined;
  const restrictedTeams = teams.filter(
    ({ id: teamId }) => !selected.some(({ team }) => team.id === teamId),
  );
  const rangeLabel = range === 'recent' ? t('lastEightWeeks') : t('fullSeason');

  function showPointer(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - rect.left) * width) / rect.width;
    const py = ((event.clientY - rect.top) * height) / rect.height;
    if (px < left - 8 || px > right + 8 || py < top - 10 || py > bottom + 10) {
      setProbe(null);
      return;
    }
    const index = Math.max(0, Math.min(last, Math.round(((px - left) * last) / (right - left))));
    const announce = event.type === 'pointerdown';
    setProbe((current) =>
      current?.index === index && current.announce === announce ? current : { index, announce },
    );
  }

  function inspectWithKeyboard(event: KeyboardEvent<SVGSVGElement>) {
    if (event.key === 'Escape') {
      setProbe(null);
      return;
    }
    const current = inspected && probe ? probe.index : last;
    let index: number;
    switch (event.key) {
      case 'Home':
        index = 0;
        break;
      case 'End':
        index = last;
        break;
      case 'ArrowLeft':
        index = Math.max(0, current - 1);
        break;
      case 'ArrowRight':
        index = Math.min(last, current + 1);
        break;
      default:
        return;
    }
    event.preventDefault();
    setProbe({ index, announce: true });
  }

  function addComparison(value: string) {
    if (value === '') return;
    const clubId = Number(value);
    onAddComparison(clubId);
    if (selected.length === 3) {
      requestAnimationFrame(() => document.getElementById(`${id}-remove-${clubId}`)?.focus());
    }
  }

  function removeComparison(clubId: number) {
    onRemoveComparison(clubId);
    requestAnimationFrame(() => comparisonPicker.current?.querySelector('select')?.focus());
  }

  const pronounceRank = (rank: number | null | undefined) =>
    rank == null ? t('noPosition') : number(rank);
  const probeX = probe ? x(probe.index) : 0;

  return (
    <section
      className="tracker-position-chart"
      data-tracker-chart
      aria-labelledby={`${id}-heading`}
    >
      <header className="tracker-chart-heading">
        <h2 id={`${id}-heading`}>{t('positionHistory')}</h2>
        <span id={`${id}-range-label`} className="sr-only">
          {t('chartRange')}
        </span>
        <PeriodSelect
          value={range}
          display={rangeLabel}
          labelledBy={`${id}-range-label`}
          onChange={(value) => {
            setProbe(null);
            setRange(value === 'whole' ? 'whole' : 'recent');
          }}
        >
          <option value="recent">{t('lastEightWeeks')}</option>
          <option value="whole">{t('fullSeason')}</option>
        </PeriodSelect>
      </header>

      <div className="tracker-chart-controls">
        <ul className="tracker-chart-legend">
          {selected.map(({ team, primary, style }) => {
            const symbol = (
              <svg
                className="tracker-chart-key"
                data-tracker-style={style}
                viewBox="0 0 42 16"
                aria-hidden="true"
              >
                <path className="tracker-chart-line" d="M2 8H40" />
                <g className="tracker-chart-marker">{clubMarker(style, 21, 8, 3.15)}</g>
              </svg>
            );
            return (
              <li key={team.id} data-tracker-club={team.id}>
                {primary ? (
                  <div className="tracker-chart-selected">
                    {symbol}
                    <TeamMark
                      className="mark"
                      size={20}
                      teamId={team.id}
                      src={team.logoUrl}
                      name={team.name}
                    />
                    <bdi>{team.name}</bdi>
                  </div>
                ) : (
                  <button
                    type="button"
                    id={`${id}-remove-${team.id}`}
                    className="tracker-chart-remove"
                    aria-label={t('removeComparison', { club: team.name })}
                    onClick={() => removeComparison(team.id)}
                  >
                    {symbol}
                    <bdi>{team.name}</bdi>
                    <X aria-hidden="true" size={14} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {selected.length < 4 && restrictedTeams.length > 0 && (
          <div className="tracker-chart-picker" ref={comparisonPicker}>
            <span id={`${id}-add-label`} className="sr-only">
              {t('addClub')}
            </span>
            <PeriodSelect
              value=""
              display={t('addClub')}
              labelledBy={`${id}-add-label`}
              onChange={addComparison}
            >
              <option value="" disabled>
                {t('addClub')}
              </option>
              {restrictedTeams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </PeriodSelect>
          </div>
        )}
      </div>

      <div className="tracker-chart-plot">
        <span id={`${id}-plot-description`} className="sr-only">
          {t('chartInstructions', { min, max })}
        </span>
        <svg
          data-tracker-plot
          ref={plot}
          className="tracker-chart-svg"
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          tabIndex={0}
          aria-label={t('chartTitle', { clubs: selected.map(({ team }) => team.name).join(', ') })}
          aria-describedby={`${id}-plot-description`}
          onPointerMove={(event) => {
            if (event.pointerType !== 'touch') showPointer(event);
          }}
          onPointerDown={showPointer}
          onPointerLeave={(event) => {
            if (event.pointerType !== 'touch') setProbe(null);
          }}
          onBlur={() => setProbe(null)}
          onKeyDown={inspectWithKeyboard}
        >
          {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((rank) => (
            <g key={rank}>
              <line className="tracker-chart-grid" x1={left} x2={right} y1={y(rank)} y2={y(rank)} />
              <text x={left - 9} y={y(rank) + 4} textAnchor="end">
                {number(rank)}
              </text>
            </g>
          ))}
          <line className="tracker-chart-axis" x1={left} x2={right} y1={bottom} y2={bottom} />
          {visibleWeeks.map((week, index) => {
            const position = x(index);
            const labelled = labels.has(index);
            return (
              <g key={week.number}>
                <line
                  className="tracker-chart-week-tick"
                  x1={position}
                  x2={position}
                  y1={bottom}
                  y2={bottom + (labelled ? 6 : 4)}
                />
                {labelled && (
                  <text x={position} y={height - 6} textAnchor="middle">
                    {number(week.number)}
                  </text>
                )}
              </g>
            );
          })}
          {inspected && (
            <line
              className="tracker-chart-crosshair"
              x1={probeX}
              x2={probeX}
              y1={top - 4}
              y2={bottom + 3}
            />
          )}
          {selected.map(({ team, primary, style }) => {
            const segments = positionSegments(
              visibleWeeks.map((week, offset) => {
                const rank = week.ranks[team.id];
                return rank == null ? null : [x(offset), y(rank)];
              }),
            );
            return (
              <g
                key={team.id}
                data-tracker-series={team.id}
                className={
                  primary
                    ? 'tracker-chart-series tracker-chart-series-primary'
                    : 'tracker-chart-series'
                }
                data-tracker-style={style}
              >
                {segments.map((segment, run) => (
                  <g key={segment[0][0]}>
                    {segment.length > 1 && (
                      <path className="tracker-chart-line" d={smoothPositionPath(segment)} />
                    )}
                    {segment.map(([px, py], point) => {
                      const endpoint = run === segments.length - 1 && point === segment.length - 1;
                      const active = inspected != null && px === probeX;
                      if (
                        !endpoint &&
                        !active &&
                        segment.length > 1 &&
                        !(selected.length === 1 && visibleWeeks.length <= 8)
                      )
                        return null;
                      return (
                        <g key={px} className="tracker-chart-marker">
                          {clubMarker(style, px, py, endpoint || active ? 4.45 : 3.1)}
                        </g>
                      );
                    })}
                  </g>
                ))}
              </g>
            );
          })}
        </svg>
        {inspected && (
          <div
            className="tracker-chart-tooltip"
            style={
              probeX > width / 2
                ? { right: width - probeX + 8, maxWidth: Math.min(215, probeX - 16) }
                : { left: probeX + 8, maxWidth: Math.min(215, width - probeX - 16) }
            }
            aria-hidden="true"
            dir="auto"
            data-tracker-tooltip
          >
            <strong>{t('matchweek', { number: inspected.number })}</strong>
            <dl>
              {selected.map(({ team, style }) => (
                <div key={team.id}>
                  <dt>
                    <svg
                      data-tracker-style={style}
                      className="tracker-chart-marker"
                      viewBox="0 0 12 12"
                      width="12"
                      height="12"
                      aria-hidden="true"
                    >
                      {clubMarker(style, 6, 6, 2.75)}
                    </svg>
                    <bdi>{team.name}</bdi>
                  </dt>
                  <dd>{pronounceRank(inspected.ranks[team.id])}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        <p className="sr-only" aria-live="polite">
          {inspected && probe?.announce
            ? `${t('matchweek', { number: inspected.number })}. ${selected.map(({ team }) => `${team.name}: ${pronounceRank(inspected.ranks[team.id])}`).join('. ')}`
            : ''}
        </p>
      </div>
    </section>
  );
}
