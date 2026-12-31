"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPendulum, type Pendulum, type PendulumOptions } from "@/lib/pendulum/engine";
import "@/lib/pendulum/pendulum.css";

type Props = PendulumOptions & {
  /** a CSS font-family for the headline, e.g. "var(--font-anton)" */
  font?: string;
  /** the headline's letter-spacing, e.g. "-0.035em" (pulled in) or "0.01em" for a narrow font */
  tracking?: string;
  className?: string;
  /** whatever sits at the bottom of the hero (a line, a button): the tile always hangs clear of it */
  children?: ReactNode;
  onHeadlineClick?: (href: string) => void;
};

const text = (q: PendulumOptions["questions"][number]) => (typeof q === "string" ? q : q.text);

export function PendulumHero({ font, tracking, className, children, onHeadlineClick, ...options }: Props) {
  const ref = useRef<HTMLElement>(null);
  const engine = useRef<Pendulum | null>(null);
  const [first] = useState(options);
  const latest = useRef(options);

  useEffect(() => {
    if (!ref.current) return;
    const p = createPendulum(ref.current, latest.current);
    engine.current = p;
    return () => { p.destroy(); engine.current = null; };
  }, []);

  const key = JSON.stringify(options);
  useEffect(() => {
    latest.current = options;
    engine.current?.update(options);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <section
      ref={ref}
      className={`pd pd-upper${first.wipe ? " pd-wipe-on" : ""}${className ? ` ${className}` : ""}`}
      style={{ ...(font ? { "--pd-font": font } : {}), ...(tracking ? { "--pd-track": tracking } : {}) } as React.CSSProperties}
    >
      <div className="pd-wipe" aria-hidden="true" />
      <div className="pd-glow" aria-hidden="true" />
      <h1 className="pd-sr" data-sr>{`${first.questions.map(text).join(" ")} ${first.answer}`}</h1>
      <div className="pd-lines" aria-hidden="true">
        <p className="pd-line pd-q"><span data-q>{text(first.questions[0] ?? "Need a hand?")}</span></p>
        <p className="pd-line pd-a"><span data-a>{first.answer}</span></p>
      </div>
      <a
        className="pd-hit"
        href={first.answerLink || "#workspace"}
        aria-label={first.answer}
        onClick={(e) => {
          if (onHeadlineClick) {
            e.preventDefault();
            onHeadlineClick(e.currentTarget.getAttribute("href") || "#workspace");
          }
        }}
      />
      <div className="pd-shadow" aria-hidden="true" />
      <svg className="pd-cord" aria-hidden="true"><line /><circle r="3.4" /></svg>
      <canvas className="pd-gl" aria-hidden="true" />
      <span className="pd-grab" aria-hidden="true" title="Grab and throw the tile" />
      {children ? <div className="pd-foot">{children}</div> : null}
    </section>
  );
}
