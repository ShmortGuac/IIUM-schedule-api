import { t } from "elysia";
import { config } from "../config";

// The codes offered by IIUM's own search form.
const KULIYYAH_CODES =
  "AED, AHAS, BRIDG, CCC, CFL, DENT, ECONS, EDUC, ENGIN, IHART, IIBF, ISTAC, KAHS, KICT, KOS, KSTCL, LAWS, MEDIC, NURS, PHARM, PLNET, SC4SH";

export const scheduleQuery = t.Object({
  page: t.Optional(t.Integer({
    default: 1,
    minimum: 1,
    description: `Page number, with up to ${config.iium.coursesPerPage} courses per page. Pages past the last one return an empty list.`,
  })),
  kuliyyah: t.Optional(t.String({
    default: config.defaults.kuliyyah,
    description: `Kulliyyah code, in upper or lower case. One of: ${KULIYYAH_CODES}. An unknown code returns an empty list.`,
  })),
  study: t.Optional(t.Union([t.Literal("UG"), t.Literal("PG")], {
    default: "UG",
    description: "UG for undergraduate or PG for postgraduate courses.",
  })),
  course: t.Optional(t.String({
    default: "",
    description: 'Course code or the start of one, e.g. "BICS 1301", "bics1301" or "BICS". Leave empty for all courses.',
  })),
  sem: t.Optional(t.String({
    default: config.defaults.sem,
    description: "Semester: 1, 2 or 3.",
  })),
  session: t.Optional(t.String({
    default: config.defaults.session,
    description: 'Academic session, e.g. "2026/2027".',
  })),
});

const scheduleSlot = t.Object({
  day: t.Union([t.Number(), t.Literal("")], {
    description: "1 = Monday to 7 = Sunday. Empty when IIUM lists no day.",
    examples: [2],
  }),
  start_time: t.String({
    description: "24-hour HHMM. Empty when IIUM lists no usable time.",
    examples: ["1000"],
  }),
  end_time: t.String({
    description: "24-hour HHMM. Empty when IIUM lists no usable time.",
    examples: ["1120"],
  }),
  venue: t.String({
    description: "Empty when IIUM lists no venue.",
    examples: ["ICT TEACH LAB 5 LEVEL 3C"],
  }),
});

const course = t.Object({
  course_code: t.String({ description: "As written by IIUM, usually with a space.", examples: ["BICS 1301"] }),
  course_section: t.String({ examples: ["1"] }),
  course_name: t.String({ examples: ["Elements of Programming"] }),
  course_credits: t.String({ description: 'Credit hours as text. Can be a half credit, e.g. "0.5".', examples: ["3"] }),
  lecturer: t.String({
    description: "Separated by commas when there are several. Empty when none is listed.",
    examples: ["DR. A, DR. B"],
  }),
  schedule: t.Array(scheduleSlot, {
    description: "One entry per class per day. A course with no timetable has a single entry with every field empty.",
  }),
});

export const coursesResponse = t.Object({
  data: t.Array(course),
  message: t.String({ examples: ["Schedules fetched successfully"] }),
}, { description: "Matching courses. The list is empty when nothing matches." });

export const pagesResponse = t.Object({
  data: t.Number({ description: "Total pages. 1 when there are no results.", examples: [6] }),
  message: t.String({ examples: ["Total pages fetched successfully"] }),
}, { description: "Total number of pages." });

export const errorResponse = t.Object({
  message: t.String({ examples: ["IIUM schedule site is unreachable"] }),
}, { description: "IIUM's site is down or sent an unexpected page, and no saved copy is available." });

export const healthResponse = t.Object({
  status: t.String({ examples: ["ok"] }),
}, { description: "The API is running." });
