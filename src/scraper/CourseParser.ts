import * as cheerio from "cheerio";
import type { Course, ScheduleSlot } from "../domain/schedule";
import type { ICourseParser } from "./ports";
import { ParseDays } from "../parsers/ParseDay";
import { ParseTimeRange } from "../parsers/ParseTime";

const COURSE_ROW_SELECTOR = 'tr[bgcolor="ddddf5"], tr[bgcolor="f5f5f5"]';

export class CourseParser implements ICourseParser {
  parse(html: string): Course[] {
    const $ = cheerio.load(html);
    const courses: Course[] = [];

    $(COURSE_ROW_SELECTOR).each((_, row) => {
      courses.push(this.parseCourseRow($, $(row)));
    });

    return courses;
  }

  private parseCourseRow($: cheerio.CheerioAPI, row: cheerio.Cheerio<any>): Course {
    const cells = row.find(">td");
    // IIUM repeats the whole row for each lecturer of a team-taught class, so slots are keyed to drop repeats.
    const slots = new Map<string, ScheduleSlot>();
    // Only some slot rows name a lecturer, and team-taught courses name several.
    const lecturers = new Set<string>();

    $(cells[4]).find("tr").each((_, sRow) => {
      const sCells = $(sRow).find(">td");
      const day = cleanText($(sCells[0]).text());
      const time = cleanText($(sCells[1]).text());
      const venue = cleanText($(sCells[2]).text());
      const lecturer = cleanText($(sCells[3]).text());

      if (lecturer) lecturers.add(lecturer);
      for (const slot of this.toSlots(day, time, venue)) {
        slots.set(JSON.stringify(slot), slot);
      }
    });

    return {
      course_code: cleanText($(cells[0]).text()),
      course_section: cleanText($(cells[1]).text()),
      course_name: cleanText($(cells[2]).text()),
      course_credits: formatCredits(cleanText($(cells[3]).text())),
      lecturer: [...lecturers].join(", "),
      schedule: [...slots.values()],
    };
  }

  // "M-W" becomes one slot per day.
  private toSlots(day: string, time: string, venue: string): ScheduleSlot[] {
    const [start_time, end_time] = ParseTimeRange(time);
    return ParseDays(day).map((d) => ({ day: d, start_time, end_time, venue }));
  }
}

// Collapses IIUM's stray double spaces and treats its "-" placeholder as empty.
function cleanText(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean === "-" ? "" : clean;
}

// IIUM writes half-credit courses as ".5".
function formatCredits(credits: string): string {
  return credits.startsWith(".") ? `0${credits}` : credits;
}
