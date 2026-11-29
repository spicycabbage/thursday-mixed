'use client';

import { useSyncExternalStore } from 'react';

const TABLET_QUERY = '(min-width: 768px) and (min-height: 600px)';

function subscribeTabletLayout(onChange: () => void) {
  const media = window.matchMedia(TABLET_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getTabletLayoutSnapshot(): boolean | null {
  return window.matchMedia(TABLET_QUERY).matches;
}

function getTabletLayoutServerSnapshot(): boolean | null {
  return null;
}

export function useTabletLayout(): boolean | null {
  return useSyncExternalStore(subscribeTabletLayout, getTabletLayoutSnapshot, getTabletLayoutServerSnapshot);
}
