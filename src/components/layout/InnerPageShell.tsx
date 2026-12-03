import type { ReactNode } from 'react';
import './inner-page-shell.css';

interface InnerPageShellProps {
  pageHeader?: ReactNode;
  rightRailTop?: ReactNode;
  center: ReactNode;
  rightRail: ReactNode;
  belowCenter?: ReactNode;
}

/** Entity content and context inside the shared site navigation shell. */
export function InnerPageShell({
  pageHeader,
  rightRailTop,
  center,
  rightRail,
  belowCenter,
}: InnerPageShellProps) {
  return (
    <div className="ds-inner-page">
      <div className="ds-inner-layout" data-rail-top={rightRailTop ? '' : undefined}>
        {pageHeader && <div className="ds-inner-header">{pageHeader}</div>}
        <div className="ds-inner-content">{center}</div>
        {(rightRailTop || rightRail) && (
          <aside className="ds-inner-context">
            {rightRailTop}
            {rightRail}
          </aside>
        )}
        {belowCenter && <div className="ds-inner-below">{belowCenter}</div>}
      </div>
    </div>
  );
}
