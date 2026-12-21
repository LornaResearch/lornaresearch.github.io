/** The logo is an opaque square on its own cream plate. */
export function Logo({ size, className = "" }: { size: number; className?: string }) {
  return (
    <span className={`inline-block ${className}`} style={{ width: size, height: size }}>
      <img
        src="/images/lorna-logo-160.webp"
        srcSet="/images/lorna-logo-160.webp 160w, /images/lorna-logo-480.webp 480w"
        sizes={`${size}px`}
        width={size}
        height={size}
        alt="Lorna Research"
        className="h-full w-full"
      />
    </span>
  );
}
