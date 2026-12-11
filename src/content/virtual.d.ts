declare module "virtual:lessons" {
  export type RenderedLesson = import("./schema.ts").Lesson & {
    bodyHtml: string;
    defiHtml: string;
  };
  const lessons: RenderedLesson[];
  export default lessons;
}

declare module "virtual:pages" {
  const pages: Record<string, string>;
  export default pages;
}
