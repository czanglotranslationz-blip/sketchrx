import Image from "next/image";

/** White splash while the app shell loads — logo centred, SketchRx wordmark below. */
export default function Loading() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white px-6">
      <Image
        src="/sketchrx-app-icon.png"
        alt=""
        width={160}
        height={160}
        priority
        className="h-40 w-40 object-contain"
        aria-hidden
      />
      <Image
        src="/SketchRx.png"
        alt="SketchRx"
        width={220}
        height={103}
        priority
        className="mt-6 h-auto w-[min(220px,70vw)] object-contain"
      />
    </div>
  );
}
