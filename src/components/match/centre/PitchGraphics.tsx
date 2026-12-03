'use client';

import { createContext, useContext, useId, type ReactNode } from 'react';

const PitchGraphicsContext = createContext<string | null>(null);

/** Share one set of pitch and shirt definitions within this scope. */
export function PitchGraphics({ children }: { children: ReactNode }) {
  const id = useId();
  return (
    <PitchGraphicsContext.Provider value={id}>
      <svg
        aria-hidden="true"
        style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
      >
        <defs>
          <symbol id={`${id}-field`} viewBox="0 0 68 105">
            <g fill="none" stroke="#f6fff8" strokeWidth=".26" opacity=".95">
              <path d="M.15 .15h67.7v104.7H.15zM0 52.5h68" />
              <circle cx="34" cy="52.5" r="9.15" />
              <circle cx="34" cy="52.5" r=".28" fill="#fff" />
              <g id={`${id}-endlines`}>
                <path d="M13.84 .15v16.35h40.32V.15M24.84 .15V5.5h18.32V.15M26.69 16.5a9.15 9.15 0 0 0 14.62 0M1 .15a1 1 0 0 1-.85.85M67 .15a1 1 0 0 0 .85.85" />
                <circle cx="34" cy="11" r=".25" fill="white" />
              </g>
              <use href={`#${id}-endlines`} transform="rotate(180 34 52.5)" />
            </g>
          </symbol>
          <symbol id={`${id}-jersey`} viewBox="0 0 52 44">
            <path
              d="M18.8 2.4C21.6 3.9 30.4 3.9 33.2 2.4L39.8 4.6Q41.6 5.2 43 6.9L50.5 16.4L44.4 22.1L38.5 17.3L39 38.5Q39.2 40.8 37 41.1Q26 43 15 41.1Q12.8 40.8 13 38.5L13.5 17.3L7.6 22.1L1.5 16.4L9 6.9Q10.4 5.2 12.2 4.6Z"
              fill="var(--kit,#8ecff2)"
              stroke="var(--shirt-edge,#293d46)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <g fill="var(--shirt-sleeve,#75b7dc)">
              <path d="M12.5 5.1L17.9 3.5L15.5 8.8Q13.8 12.2 13.7 16.4L7.6 21.2L2.4 16.4L9.6 7.3Q10.7 5.8 12.5 5.1Z" />
              <path d="M39.5 5.1L34.1 3.5L36.5 8.8Q38.2 12.2 38.3 16.4L44.4 21.2L49.6 16.4L42.4 7.3Q41.3 5.8 39.5 5.1Z" />
            </g>
            <g fill="var(--shirt-trim,#f3faff)">
              <path d="M2.4 16.4L3.9 14.4L9.2 19.8L7.6 21.2Z" />
              <path d="M49.6 16.4L48.1 14.4L42.8 19.8L44.4 21.2Z" />
              <path d="M18.7 2.6Q26 5.2 33.3 2.6L32 6Q26 9.4 20 6Z" />
            </g>
            <path
              d="M21 3.7Q26 5 31 3.7L30.4 5.3Q26 7.5 21.6 5.3Z"
              fill="var(--shirt-edge,#293d46)"
            />
            <path
              d="M15 38.9Q26 40.4 37 38.9"
              fill="none"
              stroke="var(--shirt-edge,#293d46)"
              strokeWidth=".9"
              opacity=".36"
            />
          </symbol>
        </defs>
      </svg>
      {children}
    </PitchGraphicsContext.Provider>
  );
}

function usePitchGraphicsId() {
  const id = useContext(PitchGraphicsContext);
  if (id == null) throw new Error('Pitch graphics must be rendered inside PitchGraphics.');
  return id;
}

export function PitchField() {
  const id = usePitchGraphicsId();
  return (
    <svg className="lu-lines" aria-hidden="true" viewBox="0 0 68 105">
      <use href={`#${id}-field`} />
    </svg>
  );
}

export function PitchShirt({ number }: { number?: string | number | null }) {
  const id = usePitchGraphicsId();
  return (
    <svg viewBox="0 0 52 44" className="lu-shirt" aria-hidden="true">
      <use href={`#${id}-jersey`} />
      <text x="25.8" y="30" textAnchor="middle">
        {number ?? ''}
      </text>
    </svg>
  );
}
