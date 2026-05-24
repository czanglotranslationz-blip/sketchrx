type Props = {
  className?: string;
  /** Height in pixels; width scales with the image aspect ratio */
  height?: number;
};

export function MoveSketchLogo({ className = "", height = 48 }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/SketchRx.png"
      alt="SketchRx"
      className={`w-auto object-contain ${className}`}
      style={{ height: `${height}px` }}
    />
  );
}
