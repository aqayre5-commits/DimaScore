'use client';

import { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Settings } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

const loadSettings = () =>
  import('./SettingsSheetPanel').then((module) => module.SettingsSheetPanel);
const SettingsPanel = dynamic(loadSettings, { ssr: false });

export function SettingsSheet({ className }: { className: string }) {
  const t = useTranslations('mobileTabBar');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [opened, setOpened] = useState(false);
  const [open, setOpen] = useState(false);

  function warmSettings() {
    void loadSettings().catch(() => {});
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={t('settings')}
        data-slot="sheet-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(className, 'text-text-tertiary')}
        onFocus={warmSettings}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') warmSettings();
        }}
        onClick={() => {
          setOpened(true);
          setOpen(true);
        }}
      >
        <Settings className="size-5" aria-hidden="true" />
        <span className="text-xs font-medium">{t('settings')}</span>
      </button>
      {opened && <SettingsPanel open={open} onOpenChange={setOpen} triggerRef={triggerRef} />}
    </>
  );
}
