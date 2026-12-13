"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const subscribe = () => () => {};

/** Renders `children` only in a browser that is on `host`, never on the server. */
export default function OnlyOnHost({ host, children }: { host: string; children: ReactNode }) {
  const onHost = useSyncExternalStore(
    subscribe,
    () => window.location.host === host,
    () => false,
  );
  return onHost ? children : null;
}
