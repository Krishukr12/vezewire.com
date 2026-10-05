type Props = {
  eyebrow?: string;
  heading: string;
  as?: "h1" | "h2" | "h3";
  align?: "left" | "center";
  light?: boolean;
  children?: React.ReactNode;
};

export function SectionHeader({
  eyebrow,
  heading,
  as: Tag = "h2",
  align = "left",
  light = false,
  children,
}: Props) {
  return (
    <header className={`max-w-4xl ${align === "center" ? "mx-auto text-center" : ""}`}>
      {eyebrow ? (
        <p
          className={`mb-4 font-mono text-[11px] uppercase tracking-[0.28em] ${
            light ? "text-vw-red-soft" : "text-vw-red"
          }`}
        >
          {eyebrow}
        </p>
      ) : null}
      <Tag
        className={`font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl ${
          light ? "text-white" : "text-vw-ink"
        }`}
      >
        {heading}
      </Tag>
      {children ? (
        <div className={`mt-5 max-w-3xl text-base leading-7 sm:text-lg ${light ? "text-white/80" : "text-vw-muted"}`}>
          {children}
        </div>
      ) : null}
    </header>
  );
}
