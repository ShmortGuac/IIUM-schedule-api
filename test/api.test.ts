import { afterAll, describe, expect, test } from "bun:test";
import { createApp } from "../src/app";
import { config } from "../src/config";
import type { IScheduleReader, ScheduleQuery } from "../src/domain/schedule";
import { HttpHtmlFetcher, UpstreamError } from "../src/scraper/HttpHtmlFetcher";

const request = (reader: IScheduleReader, path: string) =>
  createApp(reader).handle(new Request(`http://localhost${path}`));

const course = {
  course_code: "BICS 1301",
  course_section: "1",
  course_name: "Elements of Programming",
  course_credits: "3",
  lecturer: "DR. A",
  schedule: [{ day: 2, start_time: "1000", end_time: "1120", venue: "LAB 5" }],
};
const working: IScheduleReader = { getPage: async () => ({ courses: [course], totalPages: 6 }) };
const down: IScheduleReader = { getPage: async () => { throw new UpstreamError("IIUM schedule site is unreachable"); } };

describe("API", () => {
  test("returns courses that browsers may cache", async () => {
    const response = await request(working, "/api/schedule");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, max-age=300");
    expect(await response.json()).toEqual({ data: [course], message: "Schedules fetched successfully" });
  });

  test("returns the page total", async () => {
    const response = await request(working, "/api/schedule/pages");
    expect(await response.json()).toEqual({ data: 6, message: "Total pages fetched successfully" });
  });

  test.each(["/api/schedule", "/api/schedule/pages"])("%s gives an uncached 502 when IIUM is down", async (path) => {
    const response = await request(down, path);
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBeNull();
    expect(await response.json()).toEqual({ message: "IIUM schedule site is unreachable" });
  });

  test("rejects invalid input", async () => {
    expect((await request(working, "/api/schedule?page=0")).status).toBe(422);
  });

  test("health check works even when IIUM is down", async () => {
    const response = await request(down, "/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
});

describe("API docs", () => {
  test("list every route, with each parameter optional and described", async () => {
    const docs = await (await request(working, "/docs/json")).json();
    expect(Object.keys(docs.paths).sort()).toEqual(["/api/schedule", "/api/schedule/pages", "/health"]);

    const { parameters } = docs.paths["/api/schedule"].get;
    expect(parameters.map((p: any) => p.name)).toEqual(["page", "kuliyyah", "study", "course", "sem", "session"]);
    for (const { required, schema, description } of parameters) {
      expect(required).toBe(false);
      expect(description ?? schema.description).toBeTruthy();
    }
  });

  test("the documented defaults are the ones used", async () => {
    let used: ScheduleQuery | undefined;
    await request({ getPage: async (q) => { used = q; return { courses: [], totalPages: 1 }; } }, "/api/schedule");
    expect(used!).toEqual({ page: 1, kuliyyah: "KICT", study: "UG", course: "", sem: config.defaults.sem, session: config.defaults.session });
  });
});

describe("HttpHtmlFetcher", () => {
  const good = "<html><title>Course Schedule</title></html>";
  const site = Bun.serve({
    port: 0,
    fetch(req) {
      const path = new URL(req.url).pathname;
      if (path === "/good") return new Response(good);
      if (path === "/maintenance") return new Response("<html><title>Maintenance</title></html>");
      if (path === "/slow-body") {
        return new Response(new ReadableStream({
          async start(controller) {
            controller.enqueue(new TextEncoder().encode(good));
            await Bun.sleep(1_000);
            try { controller.close(); } catch {}
          },
        }));
      }
      return new Response(good, { status: 500 });
    },
  });
  afterAll(() => { site.stop(true); });
  const fetchHtml = (path: string) => new HttpHtmlFetcher(200).fetchHtml(`http://localhost:${site.port}${path}`);

  test("returns a schedule page", async () => {
    expect(await fetchHtml("/good")).toBe(good);
  });

  test.each(["/maintenance", "/error", "/slow-body"])("%s is an upstream error", async (path) => {
    await expect(fetchHtml(path)).rejects.toBeInstanceOf(UpstreamError);
  });
});
