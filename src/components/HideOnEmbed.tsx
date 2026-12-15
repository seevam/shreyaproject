"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Pages under /embed/ are shown inside other sites, so they get no site chrome. */
export const isEmbedPath = (path: string | null) => (path ?? "").startsWith("/embed");

export function HideOnEmbed({ children }: { children: ReactNode }) {
  return isEmbedPath(usePathname()) ? null : <>{children}</>;
}
