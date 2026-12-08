import type { ReactNode } from "react";

/** Section heading: hex offset + giant condensed word set across the measure. */
export function SectionHead({ hex, title, id, aside, dark = false }: { hex: string; title: string; id: string; aside?: ReactNode; dark?: boolean }) {
  return (
    <div className="border-t-2 border-current pt-4">
      <div className="meta flex items-center justify-between">
        <span>
          <span className={`normal-case ${dark ? "text-signal" : "text-signal-deep"}`}>{hex}</span> / {title}
        </span>
        {aside}
      </div>
      <h2 id={id} className="display mt-6 text-[clamp(4rem,14vw,13rem)]">
        {title}
      </h2>
    </div>
  );
}
