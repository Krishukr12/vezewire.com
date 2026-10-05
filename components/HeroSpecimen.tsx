"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const slides = [
  {
    src: "/images/hero/hero-harness.jpg",
    alt: "Precision custom wire harness with gold-pin connectors manufactured by VezeWire USA",
  },
  {
    src: "/images/hero/wire-harness.jpg",
    alt: "Multi-branch industrial wire harness with protective conduit and connectors",
  },
  {
    src: "/images/hero/custom-cable.jpg",
    alt: "Round-jacketed flat ribbon cable harness with multi-pin connectors",
  },
  {
    src: "/images/hero/production.jpg",
    alt: "Production floor assembly of multi-branch wire harnesses",
  },
  {
    src: "/images/hero/prototyping.jpg",
    alt: "Technician building a prototype wire harness on a form board",
  },
] as const;

export function HeroSpecimen() {
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  return (
    <div className="hero-specimen relative aspect-[3/2] overflow-hidden bg-vw-black">
      {slides.map((slide, i) => (
        <Image
          key={slide.src}
          src={slide.src}
          alt={slide.alt}
          fill
          priority={i === 0}
          sizes="(max-width: 1024px) 90vw, 48vw"
          className={`object-contain object-center p-4 transition-opacity duration-500 ease-out ${
            i === index ? "z-[1] opacity-100" : "z-0 opacity-0"
          }`}
        />
      ))}

      {!reduceMotion ? (
        <span key={index} className="hero-scan-line" onAnimationEnd={() => setIndex((i) => (i + 1) % slides.length)} />
      ) : null}

      <span aria-hidden="true" className="absolute left-3 top-3 z-[2] h-4 w-4 border-l-2 border-t-2 border-vw-red" />
      <span aria-hidden="true" className="absolute right-3 top-3 z-[2] h-4 w-4 border-r-2 border-t-2 border-vw-red" />
      <span aria-hidden="true" className="absolute bottom-3 left-3 z-[2] h-4 w-4 border-b-2 border-l-2 border-vw-red" />
      <span aria-hidden="true" className="absolute bottom-3 right-3 z-[2] h-4 w-4 border-b-2 border-r-2 border-vw-red" />
      <span aria-hidden="true" className="absolute left-1/2 top-0 z-[2] h-3 w-px -translate-x-1/2 bg-vw-red" />
      <span aria-hidden="true" className="absolute bottom-0 left-1/2 z-[2] h-3 w-px -translate-x-1/2 bg-vw-red" />
      <span aria-hidden="true" className="absolute left-0 top-1/2 z-[2] h-px w-3 -translate-y-1/2 bg-vw-red" />
      <span aria-hidden="true" className="absolute right-0 top-1/2 z-[2] h-px w-3 -translate-y-1/2 bg-vw-red" />

      <p className="absolute bottom-4 left-4 z-[2] font-mono text-[10px] uppercase tracking-[0.22em] text-white/70">
        {String(index + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
      </p>
    </div>
  );
}
