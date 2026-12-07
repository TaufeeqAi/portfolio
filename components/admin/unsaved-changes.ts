"use client";

import { useSyncExternalStore } from "react";

/**
 * Tracks admin forms with unsaved edits. While any form is dirty the browser
 * asks before closing or reloading the tab, and admin links ask before leaving
 * (GuardedLink). A form that Activity hides or that unmounts stops counting.
 */
const dirtyForms = new Set<string>();
const listeners = new Set<() => void>();
let listening = false;

function onBeforeUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
  // Older browsers need returnValue set to show the prompt.
  event.returnValue = "";
}

export function setFormDirty(formKey: string, dirty: boolean): void {
  const before = dirtyForms.size;
  if (dirty) dirtyForms.add(formKey);
  else dirtyForms.delete(formKey);

  if (dirtyForms.size > 0 && !listening) {
    window.addEventListener("beforeunload", onBeforeUnload);
    listening = true;
  } else if (dirtyForms.size === 0 && listening) {
    window.removeEventListener("beforeunload", onBeforeUnload);
    listening = false;
  }
  if (before > 0 !== dirtyForms.size > 0) for (const listener of listeners) listener();
}

/** True when it's fine to navigate away: nothing is unsaved, or the owner confirms. */
export function confirmLeave(): boolean {
  if (dirtyForms.size === 0) return true;
  return window.confirm("You have unsaved changes. Leave this page without saving them?");
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Whether any admin form on the page has unsaved edits. */
export function useHasUnsavedChanges(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => dirtyForms.size > 0,
    () => false,
  );
}
