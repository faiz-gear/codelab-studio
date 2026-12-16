import type { CourseLanguage } from "../../core/contracts";

const STROKES = {
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM15.5 15.5 21 21",
  add: "M12 5v14M5 12h14",
  grid: "M3 4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM14 4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1zM3 15a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM14 15a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1z",
  books: "M4 4v16m4-16v16m4-16v16m3-15 5 14",
  outline: "M4 5h1M4 12h1M4 19h1M10 5h10M10 12h10M10 19h10",
  moon: "M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5",
  expand: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  shrink: "M4 9h5V4M15 4v5h5M20 15h-5v5M9 20v-5H4",
  arrow: "M4 12h16M14 6l6 6-6 6",
  compare: "M6 17V8m0 0 3 3M6 8l-3 3M18 7v9m0 0 3-3m-3 3-3-3M4 4h4M16 20h4",
  tick: "m5 12 4 4L19 6",
  flame: "M5 14c0-4 4-5 4-9 2 0 4 3 4 6 2-1 3-4 3-6 4 5 5 11 2 14a8 8 0 0 1-11 0C6 18 5 16 5 14Z",
  award: "M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM9 12l2 2 4-4M9 19l-2 3m8-3 2 3",
  code: "m7 7-5 5 5 5m10-10 5 5-5 5m-3-14-4 18",
  keyboard: "M2 7q0-2 2-2h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2ZM6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M9 15h6",
} as const;

export type StudioGlyphName = keyof typeof STROKES;

export function StudioGlyph({
  name,
  size = 17,
}: {
  name: StudioGlyphName;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={STROKES[name]} />
    </svg>
  );
}

export function StudioBrand({ title }: { title: string }) {
  return (
    <span className="lab-brand">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="var(--scene-accent)" />
        <path
          d="M5 20 11 10h4l-6 10h5l-2 3H7Zm10 3 7-13h4l-7 13Zm7 0 3-6 3 6Z"
          fill="var(--scene-on-accent)"
        />
      </svg>
      <span>{title}</span>
    </span>
  );
}

export type LanguageMarkKind = "ts" | "python" | "go" | "java" | "generic";

export function mapCourseLanguageToMark(language: CourseLanguage | null): LanguageMarkKind {
  switch (language) {
    case "JS/TS":
      return "ts";
    case "Python":
      return "python";
    case "Go":
      return "go";
    case "Java":
      return "java";
    default:
      return "generic";
  }
}

export function LanguageMark({
  language,
  size = "sm",
}: {
  language: CourseLanguage | null;
  size?: "sm" | "md";
}) {
  const kind = mapCourseLanguageToMark(language);
  return (
    <span
      className={size === "md" ? "lang-mark lang-mark--md" : "lang-mark"}
      data-type={kind}
      aria-hidden="true"
    >
      {kind === "ts" && (
        <svg viewBox="0 0 32 32">
          <rect x="1" y="1" width="30" height="30" rx="5" fill="#307bd3" />
          <path
            fill="#ffffff"
            d="M7 14h11v2.6h-4v11h-3v-11H7Zm20 3c-3-1.3-6-.9-5 .9 1.5 1.8 6.3 2 6.3 6 0 4.8-6 4.9-9 3.3v-3c2 1.2 5.8 2.2 5.8-.3 0-2.1-6-2-6-6.1 0-3.8 4.3-4.9 7.9-3.6Z"
          />
        </svg>
      )}
      {kind === "python" && (
        <svg viewBox="0 0 32 32">
          <path
            fill="#3274a8"
            d="M16 1Q9 1 9 5v4h7v1H5Q1 10 1 16t4 6h3v-2q0-5 5-5h6q4 0 4-4V5q0-4-7-4"
          />
          <circle cx="12.5" cy="5" r="1.5" fill="#ffffff" />
          <path
            fill="#f9bb2a"
            d="M16 31q7 0 7-4v-4h-7v-1h11q4 0 4-6t-4-6h-3v2q0 5-5 5h-6q-4 0-4 4v6q0 4 7 4"
          />
          <circle cx="19.5" cy="27" r="1.5" fill="#ffffff" />
        </svg>
      )}
      {kind === "go" && (
        <svg viewBox="0 0 40 30" fill="#009dc3">
          <path d="M1 10h7l-1 1H1ZM0 13h6l-.6 1H0Zm2 3h3v1H2ZM22 11l-4 1c-3-5-10 2-7 6 2 2 5 1 6-1h-4l1-3h8a10 10 0 0 1-10 9C3 23 5 10 13 7q7-2 9 4Z" />
          <path
            fillRule="evenodd"
            d="M32 6c12 0 8 17-3 17S21 6 32 6Zm-1 4c-6 1-7 11-1 9s7-10 1-9Z"
          />
        </svg>
      )}
      {kind === "java" && (
        <svg viewBox="0 0 32 32">
          <path
            fill="#e55f28"
            d="M19 0c5 7-11 8-4 16C3 7 21 6 19 0Zm5 6c-10 7-1 7-7 11 3-4-7-6 7-11Z"
          />
          <path
            fill="#3974a5"
            d="M11 16c-12 3 8 3 12 1-1 3-23 5-17 0l5-1Zm0 5c-5 3 8 1 10 0l2 1c-4 3-20 3-12-1Zm2 4c-3 2 4 1 7 0l2 1c-4 3-17 1-9-1Zm11-8c8-4 6 5-1 7 5-3 6-8 1-7ZM7 26c-11 5 21 3 22 1-3 6-38 4-22-1Z"
          />
        </svg>
      )}
      {kind === "generic" && <StudioGlyph name="code" size={size === "md" ? 20 : 16} />}
    </span>
  );
}
