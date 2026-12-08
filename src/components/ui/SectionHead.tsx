import type { ReactNode } from "react";

/** Section heading: a rule, the title, and an optional note on the right. */
export function SectionHead({ title, id, aside }: { title: string; id: string; aside?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 border-t-2 border-current pt-4">
      <h2 id={id} className="display text-[clamp(2.5rem,6vw,4.75rem)]">
        {title}
      </h2>
      {aside && <span className="meta pb-1.5">{aside}</span>}
    </div>
  );
}
