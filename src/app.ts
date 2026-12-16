import { Elysia } from "elysia";
import { swagger } from "@elysiajs/swagger";
import type { IScheduleReader } from "./domain/schedule";
import { createScheduleRoutes } from "./routes/schedule";

export const createApp = (reader: IScheduleReader) =>
  new Elysia()
    .use(swagger({
      path: "/docs",
      documentation: {
        info: {
          title: "IIUM Schedule API",
          version: "1.0.0",
          description: "API to fetch IIUM course schedules based on various parameters.",
        },
        tags: [
          {name: "Schedule", description: "Course Schedule Endpoints"}
        ]
      }
    }))
    // For uptime monitors. Deliberately doesn't contact IIUM.
    .get("/health", () => ({ status: "ok" }), { detail: { hide: true } })
    .group("/api", (app) => app.use(createScheduleRoutes(reader)));
