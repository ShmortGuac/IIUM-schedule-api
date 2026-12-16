import { config } from "./config";
import { createApp } from "./app";
import { CachedScheduleReader } from "./cache/CachedScheduleReader";
import { HttpHtmlFetcher } from "./scraper/HttpHtmlFetcher";
import { IiumScheduleUrlBuilder } from "./scraper/IiumScheduleUrlBuilder";
import { CourseParser } from "./scraper/CourseParser";
import { PageCountParser } from "./scraper/PageCountParser";
import { IiumScheduleScraper } from "./scraper/IiumScheduleScraper";

// Composition root: the only place that knows which concrete classes are used.
const urlBuilder = new IiumScheduleUrlBuilder(config.iium.scheduleUrl, config.iium.coursesPerPage);

const scheduleReader = new CachedScheduleReader(
  new IiumScheduleScraper(
    new HttpHtmlFetcher(config.iium.timeoutMs),
    urlBuilder,
    new CourseParser(),
    new PageCountParser(),
  ),
  // The built URL is already normalized, so "bics1301" and "BICS 1301" share a cache entry.
  (query) => urlBuilder.build(query),
  config.cache,
);

const app = createApp(scheduleReader).listen(config.port);

console.log(`🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`);
