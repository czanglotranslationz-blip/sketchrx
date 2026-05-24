import { cn } from "@/lib/cn";
import { ui } from "@/lib/ui";

type Props = {
  src: string;
  alt: string;
  className?: string;
  /** Extra classes for the <img> element */
  imgClassName?: string;
};

/**
 * Off-white padded frame for exercise sketch images.
 * Avoids pure-white image boxes sitting on pure-white card backgrounds.
 */
export function SketchImageFrame({ src, alt, className = "", imgClassName = "" }: Props) {
  return (
    <div className={cn(ui.sketchFrame, className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className={cn("w-full object-contain", imgClassName)}
      />
    </div>
  );
}
