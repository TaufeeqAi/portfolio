"use client";

import { useEffect } from "react";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col justify-center px-5 py-24 md:px-10 lg:px-16"
    >
      <h1 className="text-3xl font-semibold">Something went wrong.</h1>
      <button
        type="button"
        onClick={() => retry()}
        className="border-border mt-8 w-fit rounded-full border px-5 py-2 text-sm"
      >
        Try again
      </button>
    </main>
  );
}
