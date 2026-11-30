'use client';

import { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';

const loadDrawer = () => import('./MobileDrawerPanel').then((module) => module.MobileDrawerPanel);
const DrawerPanel = dynamic(loadDrawer, { ssr: false });

export function MobileDrawer() {
  const t = useTranslations('topbar');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [opened, setOpened] = useState(false);
  const [open, setOpen] = useState(false);

  function warmDrawer() {
    void loadDrawer().catch(() => {});
  }

  return (
    <>
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label={t('menu')}
        data-slot="sheet-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        onFocus={warmDrawer}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') warmDrawer();
        }}
        onClick={() => {
          setOpened(true);
          setOpen(true);
        }}
      >
        <Menu className="size-5" aria-hidden="true" />
      </Button>
      {opened && <DrawerPanel open={open} onOpenChange={setOpen} triggerRef={triggerRef} />}
    </>
  );
}
