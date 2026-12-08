"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import type { NavItem } from "@/lib/content/navigation";

/**
 * Mobile navigation (IA §5): the trigger is a button with aria-expanded; opening
 * moves focus into the panel; Esc, a click outside, or following a link closes
 * it and returns focus to the trigger. The panel fades down into place as it
 * opens (spec §10 --motion-standard); it is usable from the first frame, and
 * closing is instant.
 */
export function MobileMenu({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("a")?.focus();

    function close() {
      setOpen(false);
      triggerRef.current?.focus();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  function closeAfterNavigation() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div className="md:hidden">
      <button
        ref={triggerRef}
        type="button"
        aria-label="Menu"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="text-text hover:bg-surface-raised inline-flex size-11 items-center justify-center rounded-[var(--radius-control)] transition-colors duration-[var(--motion-quick)]"
      >
        {open ? (
          <X aria-hidden="true" className="size-5" />
        ) : (
          <Menu aria-hidden="true" className="size-5" />
        )}
      </button>
      <div
        id={panelId}
        ref={panelRef}
        hidden={!open}
        className="border-border bg-bg absolute inset-x-0 top-full border-b shadow-[0_24px_48px_rgb(0_0_0/0.45)] transition-[opacity,translate] duration-[var(--motion-standard)] ease-[var(--ease-standard)] starting:-translate-y-1.5 starting:opacity-0"
      >
        <nav aria-label="Mobile">
          <ul className="flex flex-col px-5 py-3">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={closeAfterNavigation}
                  className="text-text hover:text-accent flex min-h-12 items-center text-lg"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/resume"
                onClick={closeAfterNavigation}
                className="text-text hover:text-accent flex min-h-12 items-center text-lg"
              >
                Résumé
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}
