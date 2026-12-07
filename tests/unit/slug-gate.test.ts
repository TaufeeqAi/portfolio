import { describe, expect, it, vi } from "vitest";
import { createSlugGate } from "@/lib/content/slug-gate";

const TIMINGS = { ttlMs: 60_000, missRefreshMs: 5_000, retryAfterMs: 15_000 };

function clock(start = 0) {
  let time = start;
  return { now: () => time, advance: (ms: number) => (time += ms) };
}

describe("published slug gate", () => {
  it("answers from the cached list until it expires", async () => {
    const time = clock();
    const load = vi.fn().mockResolvedValue(["emma", "iris"]);
    const gate = createSlugGate({ load, ...TIMINGS, now: time.now });

    expect(await gate.check("emma")).toBe("published");
    expect(await gate.check("draft-project")).toBe("unknown");
    expect(load).toHaveBeenCalledTimes(1);

    load.mockResolvedValue(["emma", "iris", "new-project"]);
    time.advance(60_000);
    expect(await gate.check("new-project")).toBe("published");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("shares one load between concurrent requests", async () => {
    const load = vi.fn().mockResolvedValue(["emma"]);
    const gate = createSlugGate({ load, ...TIMINGS, now: clock().now });
    const results = await Promise.all([gate.check("emma"), gate.check("x"), gate.check("emma")]);
    expect(results).toEqual(["published", "unknown", "published"]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("fails open when the list has never loaded, and waits before retrying", async () => {
    const time = clock();
    const load = vi.fn().mockRejectedValue(new Error("network down"));
    const gate = createSlugGate({ load, ...TIMINGS, now: time.now });

    expect(await gate.check("anything")).toBe("unavailable");
    expect(await gate.check("anything")).toBe("unavailable");
    expect(load).toHaveBeenCalledTimes(1);

    load.mockResolvedValue(["emma"]);
    time.advance(15_000);
    expect(await gate.check("emma")).toBe("published");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("keeps the last good list when a refresh fails", async () => {
    const time = clock();
    const load = vi.fn().mockResolvedValue(["emma"]);
    const gate = createSlugGate({ load, ...TIMINGS, now: time.now });
    await gate.check("emma");

    load.mockRejectedValue(new Error("timeout"));
    time.advance(61_000);
    expect(await gate.check("emma")).toBe("published");
    expect(await gate.check("missing")).toBe("unknown");
  });

  it("re-checks a miss against a fresh list, at most once per interval", async () => {
    const time = clock();
    const load = vi.fn().mockResolvedValue(["emma"]);
    const gate = createSlugGate({ load, ...TIMINGS, now: time.now });
    expect(await gate.check("emma")).toBe("published");

    // Just published from the admin: the next miss after 5 s sees it.
    load.mockResolvedValue(["emma", "fresh-project"]);
    time.advance(1_000);
    expect(await gate.check("fresh-project")).toBe("unknown");
    expect(load).toHaveBeenCalledTimes(1);
    time.advance(4_000);
    expect(await gate.check("fresh-project")).toBe("published");
    expect(load).toHaveBeenCalledTimes(2);

    // A burst of unknown slugs costs no more than one load per interval.
    for (const slug of ["a", "b", "c"]) expect(await gate.check(slug)).toBe("unknown");
    expect(load).toHaveBeenCalledTimes(2);
    time.advance(5_000);
    expect(await gate.check("d")).toBe("unknown");
    expect(load).toHaveBeenCalledTimes(3);
  });
});
