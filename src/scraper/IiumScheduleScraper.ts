import type { IScheduleReader, SchedulePage, ScheduleQuery } from "../domain/schedule";
import type { ICourseParser, IHtmlFetcher, IPageCountParser, IScheduleUrlBuilder } from "./ports";

export class IiumScheduleScraper implements IScheduleReader {
  constructor(
    private readonly fetcher: IHtmlFetcher,
    private readonly urlBuilder: IScheduleUrlBuilder,
    private readonly courseParser: ICourseParser,
    private readonly pageCountParser: IPageCountParser,
  ) {}

  async getPage(query: ScheduleQuery): Promise<SchedulePage> {
    const html = await this.fetcher.fetchHtml(this.urlBuilder.build(query));
    return {
      courses: this.courseParser.parse(html),
      totalPages: this.pageCountParser.parse(html),
    };
  }
}
