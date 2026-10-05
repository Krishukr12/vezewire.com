"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { emails, industriesNav, phones, productsNav } from "@/lib/site";

const links = [
  { href: "/", label: "Home" },
  { href: "/about-us", label: "About Us" },
  {
    href: "/industries-we-serve",
    label: "Industries",
    children: [...industriesNav, { href: "/industries-we-serve", label: "industries we serve" }],
  },
  { href: "/wire-harness-assembly", label: "Products", children: [...productsNav] },
  { href: "/why-vezewire", label: "Why VEZEWIRE" },
  { href: "/contact-us", label: "Contact Us" },
  { href: "/blogs-1", label: "Blogs" },
];

function linkIsActive(pathname: string, href: string, children?: { href: string }[]) {
  if (href === "/") return pathname === "/";
  if (pathname === href || pathname.startsWith(`${href}/`)) return true;
  return Boolean(children?.some((child) => pathname === child.href || pathname.startsWith(`${child.href}/`)));
}

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [menuLocked, setMenuLocked] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  function closeDesktopMenu() {
    setMenuLocked(true);
  }

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        scrolled || open ? "bg-vw-black/95 shadow-[0_12px_40px_rgba(0,0,0,0.35)] backdrop-blur-md" : "bg-transparent"
      }`}
    >
      <div className="hidden border-b border-white/10 bg-vw-black lg:block">
        <div className="mx-auto flex max-w-site items-center justify-between px-6 py-1.5">
          <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.22em] text-white/55">
            <span className="h-px w-7 bg-vw-red" aria-hidden="true" />
            An ISO 13485:2016 Certified Company
          </p>
          <div className="flex items-center font-mono text-[10px] uppercase tracking-[0.16em] text-white/55">
            {phones.map((phone, index) => (
              <span key={phone.href} className="flex items-center">
                {index > 0 ? <span className="mx-3 h-3 w-px bg-white/15" aria-hidden="true" /> : null}
                <a href={phone.href} className="transition hover:text-white">
                  {phone.label}
                </a>
              </span>
            ))}
            <span className="mx-3 h-3 w-px bg-white/15" aria-hidden="true" />
            <a href={emails[0].href} className="text-white/80 transition hover:text-white">
              {emails[0].label}
            </a>
          </div>
        </div>
      </div>

      <div
        className={`relative mx-auto flex max-w-site items-center justify-between gap-4 px-5 py-3 lg:px-6 ${
          scrolled || open ? "" : "bg-gradient-to-b from-black/75 to-transparent"
        }`}
      >
        <Logo priority className="h-11 w-auto lg:h-12" />

        <nav className="hidden items-center lg:flex" aria-label="Main">
          {links.map((item) => {
            const current = linkIsActive(pathname, item.href, item.children);
            const itemClass = `relative flex items-center gap-1.5 whitespace-nowrap px-2.5 py-2 font-display text-[13px] font-semibold uppercase tracking-[0.14em] transition-colors ${
              current ? "text-white" : "text-white/70 hover:text-white"
            } after:absolute after:bottom-1 after:left-2.5 after:right-2.5 after:h-px after:origin-left after:bg-vw-red after:transition-transform after:duration-300 ${
              current ? "after:scale-x-100" : "after:scale-x-0 hover:after:scale-x-100"
            }`;

            if (item.children) {
              return (
                <div
                  key={item.label}
                  className="group relative"
                  onMouseLeave={() => setMenuLocked(false)}
                >
                  <Link href={item.href} className={itemClass} onClick={closeDesktopMenu}>
                    {item.label}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 12 12"
                      className={`h-2.5 w-2.5 transition-transform duration-200 ${
                        menuLocked ? "" : "group-hover:rotate-180 group-focus-within:rotate-180"
                      }`}
                      fill="none"
                    >
                      <path d="M2 4.5 L6 8.5 L10 4.5" stroke="currentColor" strokeWidth="1.4" />
                    </svg>
                  </Link>
                  <div
                    className={`absolute left-0 top-full z-20 min-w-[18rem] pt-2 transition ${
                      menuLocked
                        ? "invisible pointer-events-none opacity-0"
                        : "invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
                    }`}
                  >
                    <div className="border border-white/10 bg-vw-black/95 shadow-lift backdrop-blur-md">
                      <span className="block h-px w-full bg-vw-red" />
                      <div className="p-2">
                        {item.children.map((child, index) => (
                          <Link
                            key={child.href + child.label}
                            href={child.href}
                            onClick={closeDesktopMenu}
                            className="group/item flex items-center gap-3 px-3 py-2.5 text-sm text-white/75 transition hover:bg-white/5 hover:text-white"
                          >
                            <span aria-hidden="true" className="font-mono text-[10px] text-vw-red/80">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <span className="border-l border-white/10 pl-3 group-hover/item:border-vw-red">
                              {child.label}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <Link key={item.label} href={item.href} className={itemClass}>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/contact-us"
            className="hidden items-center bg-vw-red px-4 py-2.5 font-display text-[13px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-vw-red-dark sm:inline-flex"
          >
            Contact Us
          </Link>
          <button
            type="button"
            className="relative inline-flex h-11 w-11 items-center justify-center text-white lg:hidden"
            aria-label={open ? "Close menu" : "Hamburger Site Navigation Icon"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span className="pointer-events-none absolute inset-0 border border-white/25" />
            <span className="pointer-events-none absolute left-0 top-0 h-2 w-2 border-l border-t border-vw-red" />
            <span className="pointer-events-none absolute right-0 top-0 h-2 w-2 border-r border-t border-vw-red" />
            <span className="pointer-events-none absolute bottom-0 left-0 h-2 w-2 border-b border-l border-vw-red" />
            <span className="pointer-events-none absolute bottom-0 right-0 h-2 w-2 border-b border-r border-vw-red" />
            <span className="sr-only">Menu</span>
            <span className="flex flex-col gap-1.5">
              <span className={`block h-px w-5 bg-white transition ${open ? "translate-y-2 rotate-45" : ""}`} />
              <span className={`block h-px w-5 bg-white transition ${open ? "opacity-0" : ""}`} />
              <span className={`block h-px w-5 bg-white transition ${open ? "-translate-y-2 -rotate-45" : ""}`} />
            </span>
          </button>
        </div>
      </div>

      {scrolled ? <span className="hairline block h-px w-full" /> : null}

      {open ? (
        <div className="max-h-[calc(100vh-4.5rem)] overflow-y-auto border-t border-white/10 bg-vw-black lg:hidden">
          <nav className="flex flex-col px-6 py-4 text-white" aria-label="Main">
            {links.map((item, index) => (
              <div key={item.label} className="border-b border-white/10 py-4">
                <Link
                  href={item.href}
                  className="flex items-baseline gap-3 font-display text-2xl font-semibold uppercase tracking-wide"
                  onClick={() => setOpen(false)}
                >
                  <span aria-hidden="true" className="font-mono text-[11px] text-vw-red">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {item.label}
                </Link>
                {item.children ? (
                  <div className="mt-3 grid gap-1 border-l border-white/15 pl-4">
                    {item.children.map((child) => (
                      <Link
                        key={child.href + child.label}
                        href={child.href}
                        className="py-1.5 text-sm text-white/65 transition hover:text-white"
                        onClick={() => setOpen(false)}
                      >
                        {child.label}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
            <div className="space-y-2 pt-6 font-mono text-[11px] uppercase tracking-[0.16em] text-white/55">
              <a href={emails[0].href} className="block hover:text-white">
                {emails[0].label}
              </a>
              <a href={phones[2].href} className="block hover:text-white">
                {phones[2].label}
              </a>
            </div>
            <Link
              href="/contact-us"
              className="mt-6 inline-flex items-center justify-center bg-vw-red px-5 py-3 text-center font-display text-sm font-semibold uppercase tracking-[0.16em] text-white"
              onClick={() => setOpen(false)}
            >
              Contact Us
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
