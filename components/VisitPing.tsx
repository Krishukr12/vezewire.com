"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function VisitPing() {
  const pathname = usePathname();

  useEffect(() => {
    void fetch("/api/traffic", { method: "POST", keepalive: true });
  }, [pathname]);

  return null;
}
