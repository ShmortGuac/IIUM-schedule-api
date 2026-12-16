import { Elysia } from "elysia";
import { swagger } from "@elysiajs/swagger";
import type { IScheduleReader } from "./domain/schedule";
import { createScheduleRoutes } from "./routes/schedule";
import { healthResponse } from "./routes/schemas";

export const createApp = (reader: IScheduleReader) =>
  new Elysia()
    .use(swagger({
      path: "/docs",
      documentation: {
        info: {
          title: "IIUM Schedule API",
          version: "1.0.0",
          description: "Unofficial API for IIUM course schedules, read from the public IIUM schedule page.",
        },
        tags: [
          {name: "Schedule", description: "Course Schedule Endpoints"},
          {name: "System", description: "Service Status"}
        ]
      }
    }))
    // For uptime monitors. Deliberately doesn't contact IIUM.
    .get("/health", () => ({ status: "ok" }), {
      detail: { summary: "Check the API is running", description: "For uptime monitors. Does not contact IIUM.", tags: ["System"] },
      response: { 200: healthResponse },
    })
    .group("/api", (app) => app.use(createScheduleRoutes(reader)));
