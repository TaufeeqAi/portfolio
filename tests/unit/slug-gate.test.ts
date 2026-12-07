import { describe, expect, it, vi } from "vitest";
import { createSlugGate } from "@/lib/content/slug-gate";

function clock(start = 0) {
  let time = start;
  return { now: () => time, advance: (ms: number) => (time += ms) };
}

describe("published slug gate", () => {
  it("answers from the cached list until it expires", async () => {
    const time = clock();
    const load = vi.fn().mockResolvedValue(["emma", "iris"]);
    const gate = createSlugGate({ load, ttlMs: 60_000, retryAfterMs: 15_000, now: time.now });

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
    const gate = createSlugGate({ load, ttlMs: 60_000, retryAfterMs: 15_000, now: clock().now });
    const results = await Promise.all([gate.check("emma"), gate.check("x"), gate.check("emma")]);
    expect(results).toEqual(["published", "unknown", "published"]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("fails open when the list has never loaded, and waits before retrying", async () => {
    const time = clock();
    const load = vi.fn().mockRejectedValue(new Error("network down"));
    const gate = createSlugGate({ load, ttlMs: 60_000, retryAfterMs: 15_000, now: time.now });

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
    const gate = createSlugGate({ load, ttlMs: 60_000, retryAfterMs: 15_000, now: time.now });
    await gate.check("emma");

    load.mockRejectedValue(new Error("timeout"));
    time.advance(61_000);
    expect(await gate.check("emma")).toBe("published");
    expect(await gate.check("missing")).toBe("unknown");
  });
});
