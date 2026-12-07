import Image from "next/image";
import type { ImageAsset } from "@/lib/content/types";
import { cn } from "@/lib/utils/cn";

/**
 * Captioned image (spec §15 "Figure with caption"). With a known size the image
 * keeps its own aspect ratio; otherwise it sits in a reserved 16:10 frame, so the
 * layout never shifts while it loads. If it fails, the browser shows the alt text.
 */
export function Figure({
  image,
  caption,
  sizes = "(min-width: 1024px) 760px, 100vw",
  fit = "contain",
  preload = false,
  className,
}: {
  image: ImageAsset;
  caption?: string;
  sizes?: string;
  fit?: "contain" | "cover";
  preload?: boolean;
  className?: string;
}) {
  const hasSize = image.width !== null && image.height !== null;
  return (
    <figure className={className}>
      <div className="border-border bg-bg-soft overflow-hidden rounded-[var(--radius-card)] border">
        {hasSize ? (
          <Image
            src={image.src}
            alt={image.alt}
            width={image.width ?? undefined}
            height={image.height ?? undefined}
            sizes={sizes}
            preload={preload}
            className="h-auto w-full"
          />
        ) : (
          <div className="relative aspect-[16/10]" data-testid="figure-frame">
            <Image
              src={image.src}
              alt={image.alt}
              fill
              sizes={sizes}
              preload={preload}
              className={cn(fit === "cover" ? "object-cover" : "object-contain")}
            />
          </div>
        )}
      </div>
      {caption ? (
        <figcaption className="text-text-subtle mt-3 text-sm">{caption}</figcaption>
      ) : null}
    </figure>
  );
}
