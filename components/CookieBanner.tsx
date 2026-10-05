"use client";

import { useEffect, useState } from "react";
import { cookieCopy } from "@/lib/content";

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(!window.localStorage.getItem("vw-cookies"));
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-vw-line bg-white p-5 shadow-lift">
      <div className="mx-auto flex max-w-site flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="font-display text-lg font-semibold">{cookieCopy.heading}</h4>
          <p className="mt-1 max-w-3xl text-sm text-vw-muted">{cookieCopy.body}</p>
        </div>
        <button
          type="button"
          className="rounded-full bg-vw-red px-6 py-2.5 text-sm font-semibold text-white hover:bg-vw-red-dark"
          onClick={() => {
            window.localStorage.setItem("vw-cookies", "accepted");
            setVisible(false);
            window.dispatchEvent(new Event("vw-cookies-accepted"));
          }}
        >
          {cookieCopy.accept}
        </button>
      </div>
    </div>
  );
}
