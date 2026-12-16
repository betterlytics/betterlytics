'use client';

import { createContext, useContext, type ReactNode } from 'react';

const WhatsNewContext = createContext<ReactNode>(null);

export function WhatsNewProvider({ whatsNew, children }: { whatsNew: ReactNode; children: ReactNode }) {
  return <WhatsNewContext.Provider value={whatsNew}>{children}</WhatsNewContext.Provider>;
}

export function useWhatsNew(): ReactNode {
  return useContext(WhatsNewContext);
}
