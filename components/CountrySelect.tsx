"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { countryByIso, countryFlag, listCountries, type Country } from "@/lib/countries";

type Props = {
  id: string;
  value: string;
  invalid?: boolean;
  onChange: (iso: string) => void;
  onBlur: () => void;
};

export function CountrySelect({ id, value, invalid, onChange, onBlur }: Props) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [alignRight, setAlignRight] = useState(false);
  const selected = countryByIso(value) ?? countryByIso("IN");
  const results = useMemo(() => listCountries(query), [query]);

  useEffect(() => {
    if (!open) return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = Math.min(320, window.innerWidth - 48);
      setAlignRight(rect.left + menuWidth > window.innerWidth - 16);
    }
    const frame = requestAnimationFrame(() => searchRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const node = rootRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    node?.scrollIntoView({ block: "nearest" });
  }, [active, open, results]);

  function close() {
    setOpen(false);
    setQuery("");
    setActive(0);
  }

  function choose(country: Country) {
    onChange(country.iso);
    close();
  }

  function onSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const country = results[active];
      if (country) choose(country);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }

  if (!selected) return null;

  return (
    <div
      ref={rootRef}
      className="relative shrink-0"
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) {
          close();
          onBlur();
        }
      }}
    >
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`${selected.name} +${selected.dial}`}
        className={`flex h-full w-[7.75rem] items-center justify-between gap-1 border border-r-0 bg-white px-3 py-3 text-vw-ink outline-none focus:border-vw-red ${
          invalid ? "border-vw-red" : "border-vw-line"
        }`}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="text-base leading-none">
            {countryFlag(selected.iso)}
          </span>
          <span className="font-mono text-[13px] tracking-wide">+{selected.dial}</span>
        </span>
        <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3 shrink-0 text-vw-muted">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </button>
      {open ? (
        <div
          className={`absolute top-full z-30 mt-1 w-[min(20rem,calc(100vw-3rem))] border border-vw-line bg-white shadow-lift ${
            alignRight ? "right-0" : "left-0"
          }`}
          onMouseDown={(event) => {
            if (event.target !== searchRef.current) event.preventDefault();
          }}
        >
          <div className="border-b border-vw-line p-2">
            <input
              ref={searchRef}
              value={query}
              placeholder="Search country"
              aria-label="Search country"
              aria-controls={listId}
              aria-activedescendant={results[active] ? `${listId}-${results[active].iso}` : undefined}
              className="w-full border border-vw-line bg-vw-paper px-3 py-2 text-sm outline-none focus:border-vw-red"
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onSearchKey}
            />
          </div>
          <ul id={listId} role="listbox" aria-label="Countries" className="max-h-64 overflow-y-auto py-1">
            {results.length ? (
              results.map((country, index) => {
                const isSelected = country.iso === selected.iso;
                const isActive = index === active;
                return (
                  <li key={country.iso} role="presentation">
                    <button
                      id={`${listId}-${country.iso}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-active={isActive ? "true" : "false"}
                      className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm text-vw-ink ${
                        isActive ? "bg-vw-paper" : "bg-white"
                      }`}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => choose(country)}
                    >
                      <span aria-hidden="true" className="w-5 text-base leading-none">
                        {countryFlag(country.iso)}
                      </span>
                      <span className={`min-w-0 flex-1 truncate ${isSelected ? "font-semibold" : ""}`}>{country.name}</span>
                      <span className="font-mono text-[12px] text-vw-muted">+{country.dial}</span>
                    </button>
                  </li>
                );
              })
            ) : (
              <li className="px-3 py-3 text-sm text-vw-muted">No country found.</li>
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
