import { cn } from '@/lib/utils';

/** The surrounding layout places the two teams. Keep that direction for their scores and isolate each number. */
export function ScorePair({
  home,
  away,
  separator = '–',
  className,
}: {
  home: number | string;
  away: number | string;
  separator?: string;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex whitespace-nowrap', className)}>
      <bdi dir="ltr">{home}</bdi>
      <span>{separator}</span>
      <bdi dir="ltr">{away}</bdi>
    </span>
  );
}
