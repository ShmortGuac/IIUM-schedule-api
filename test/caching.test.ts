import { describe, expect, spyOn, test } from "bun:test";
import { CachedScheduleReader } from "../src/cache/CachedScheduleReader";
import type { SchedulePage, ScheduleQuery } from "../src/domain/schedule";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const query = (course = ""): ScheduleQuery => ({ page: 1, kuliyyah: "KICT", study: "UG", course, sem: "1", session: "2026/2027" });

function setup(maxEntries = 500) {
  const state = { now: 0, calls: 0, down: false };
  const inner = {
    async getPage(): Promise<SchedulePage> {
      state.calls++;
      await Bun.sleep(1);
      if (state.down) throw new Error("IIUM is down");
      // totalPages doubles as "which fetch did this come from".
      return { courses: [], totalPages: state.calls };
    },
  };
  const options = { freshMs: 15 * MINUTE, staleMs: 24 * HOUR, retryMs: MINUTE, maxEntries };
  const reader = new CachedScheduleReader(inner, (q) => q.course, options, () => state.now);
  const get = async (course?: string) => (await reader.getPage(query(course))).totalPages;
  return { state, get };
}

describe("CachedScheduleReader", () => {
  spyOn(console, "warn").mockImplementation(() => {});

  test("reuses a page for 15 minutes, then fetches again", async () => {
    const { state, get } = setup();
    expect(await get()).toBe(1);
    state.now = 15 * MINUTE - 1;
    expect(await get()).toBe(1);
    state.now = 15 * MINUTE;
    expect(await get()).toBe(2);
  });

  test("keeps different queries apart", async () => {
    const { get } = setup();
    expect([await get("A"), await get("B"), await get("A")]).toEqual([1, 2, 1]);
  });

  test("shares one fetch between simultaneous requests", async () => {
    const { state, get } = setup();
    await Promise.all(Array.from({ length: 100 }, () => get()));
    expect(state.calls).toBe(1);
  });

  test("serves the old copy while IIUM is down, retrying once a minute", async () => {
    const { state, get } = setup();
    await get();
    state.down = true;
    state.now = HOUR;
    expect(await get()).toBe(1);
    expect(await get()).toBe(1);
    expect(state.calls).toBe(2);

    state.now += MINUTE;
    state.down = false;
    expect(await get()).toBe(3);
  });

  test("gives up on the old copy after 24 hours", async () => {
    const { state, get } = setup();
    await get();
    state.down = true;
    state.now = 24 * HOUR - 1;
    expect(await get()).toBe(1);
    state.now = 24 * HOUR;
    await expect(get()).rejects.toThrow("IIUM is down");
  });

  test("does not cache errors", async () => {
    const { state, get } = setup();
    state.down = true;
    await expect(get()).rejects.toThrow("IIUM is down");
    state.down = false;
    expect(await get()).toBe(2);
  });

  test("drops the least recently used page when full", async () => {
    const { state, get } = setup(2);
    await get("A");
    await get("B");
    await get("A");
    await get("C");
    expect(state.calls).toBe(3);
    await get("A");
    expect(state.calls).toBe(3);
    await get("B");
    expect(state.calls).toBe(4);
  });
});
