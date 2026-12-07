"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { confirmLeave } from "./unsaved-changes";

/** An admin link that asks before leaving a page with unsaved edits. */
export function GuardedLink(props: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      onNavigate={(event) => {
        if (!confirmLeave()) {
          event.preventDefault();
          return;
        }
        props.onNavigate?.(event);
      }}
    />
  );
}
