import { cn } from "cn";

interface MaterialIconProps {
  name: string;
  className?: string;
  filled?: boolean;
}

/**
 * Renders a Material Symbols Outlined glyph with optional filled weight,
 * hidden from assistive technologies since icons accompany visible labels.
 */
export function MaterialIcon({
  name,
  className,
  filled = false,
}: MaterialIconProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "material-symbols-outlined select-none leading-none",
        filled && "material-symbols-filled",
        className
      )}
    >
      {name}
    </span>
  );
}
