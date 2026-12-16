import type { IHtmlFetcher } from "./ports";

export class UpstreamError extends Error {}

// Present on every real schedule page, including empty results, but not on a maintenance or error page.
const SCHEDULE_PAGE_MARKER = "<title>Course Schedule</title>";

export class HttpHtmlFetcher implements IHtmlFetcher {
  constructor(private readonly timeoutMs: number) {}

  async fetchHtml(url: string): Promise<string> {
    let response: Response;
    let html: string;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(this.timeoutMs) });
      // Inside the try because the timeout can also hit while the body is downloading.
      html = await response.text();
    } catch (cause) {
      throw new UpstreamError("IIUM schedule site is unreachable", { cause });
    }

    if (!response.ok) {
      throw new UpstreamError(`IIUM schedule site responded with HTTP ${response.status}`);
    }
    if (!html.includes(SCHEDULE_PAGE_MARKER)) {
      throw new UpstreamError("IIUM schedule site returned an unexpected page");
    }
    return html;
  }
}
