import { motion } from "motion/react";

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * The visual printed in two inks, like a risograph: an ink/paper layer, plus a vermilion
 * layer multiplied on top and left slightly off-register. The offset closes on reveal.
 */
export function PrintImage({
  alt,
  imgClassName = "",
  priority = false,
  offset = [3, -2],
}: {
  alt: string;
  imgClassName?: string;
  priority?: boolean;
  offset?: [number, number];
}) {
  const layer = (ink: "ink" | "signal") => (
    <picture>
      <source media="(max-width: 767px)" srcSet={`/images/lorna-visual-${ink}-480.webp`} />
      <img
        src={`/images/lorna-visual-${ink}.webp`}
        alt={ink === "ink" ? alt : ""}
        width={864}
        height={1152}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority && ink === "ink" ? "high" : undefined}
        decoding="async"
        className={`absolute inset-0 h-full w-full object-cover ${imgClassName}`}
      />
    </picture>
  );
  return (
    <div className="absolute inset-0 isolate overflow-hidden bg-paper">
      {layer("ink")}
      <motion.div
        aria-hidden
        className="absolute inset-0 opacity-90 mix-blend-multiply"
        initial={{ x: offset[0] * 5, y: offset[1] * 5, opacity: 0 }}
        whileInView={{ x: offset[0], y: offset[1], opacity: 0.9 }}
        viewport={{ once: true }}
        transition={{ duration: 1.6, ease, delay: 0.2 }}
      >
        {layer("signal")}
      </motion.div>
    </div>
  );
}
