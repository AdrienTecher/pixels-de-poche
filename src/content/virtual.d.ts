declare module "virtual:catalog" {
  export type CatalogEntry = Pick<import("./schema.ts").Lesson, "id" | "order" | "title" | "summary" | "kind" | "game">;
  const catalog: CatalogEntry[];
  export default catalog;
}

declare module "virtual:lessons" {
  export type RenderedLesson = Omit<import("./schema.ts").Lesson, "body" | "defi" | "golden" | "game"> & {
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
