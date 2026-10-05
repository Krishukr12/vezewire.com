import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        vw: {
          red: "#F72333",
          "red-dark": "#D91827",
          "red-deep": "#9B1220",
          "red-soft": "#F34555",
          ink: "#151515",
          black: "#0E0E0E",
          muted: "#5E5E5E",
          line: "#E4E4E4",
          paper: "#F7F7F7",
          tan: "#CCB9A5",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Barlow Condensed", "sans-serif"],
        sans: ["var(--font-sans)", "Source Sans 3", "sans-serif"],
        mono: ["var(--font-mono)", "IBM Plex Mono", "monospace"],
      },
      boxShadow: {
        card: "0 18px 50px rgba(14, 14, 14, 0.08)",
        lift: "0 24px 60px rgba(14, 14, 14, 0.16)",
      },
      backgroundImage: {
        grid: "linear-gradient(to right, rgba(21,21,21,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(21,21,21,0.06) 1px, transparent 1px)",
        "grid-light": "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
      },
      backgroundSize: {
        grid: "48px 48px",
      },
      maxWidth: {
        site: "80rem",
      },
    },
  },
  plugins: [],
};

export default config;
