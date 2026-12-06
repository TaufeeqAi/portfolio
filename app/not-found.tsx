import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col justify-center px-5 py-24 md:px-10 lg:px-16"
    >
      <p className="text-accent font-mono text-xs tracking-[0.16em] uppercase">404</p>
      <h1 className="mt-4 text-4xl font-semibold">This page isn&apos;t part of the system.</h1>
      <div className="mt-8 flex gap-5 text-sm">
        <Link href="/" className="text-accent">
          Home
        </Link>
        <Link href="/projects" className="text-accent">
          Selected work
        </Link>
      </div>
    </main>
  );
}
