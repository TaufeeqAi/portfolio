import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils/cn";

/** Page-width wrapper: 1,240 px content width with the spec's gutters (§3). */
export function Container({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn("mx-auto w-full max-w-[1240px] px-5 md:px-10 lg:px-16", className)}
      {...props}
    />
  );
}
