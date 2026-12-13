export type Route =
  | { kind: "home" | "sandbox" | "device" | "missing" }
  | { kind: "lesson"; id: string };

export const routes = {
  home: "#/",
  course: "#parcours",
  sandbox: "#/bac-a-sable",
  device: "#/sur-ta-calculatrice",
  lesson: (id: string) => `#/lecon/${id}`,
};

export function currentRoute(hash: string): Route {
  switch (hash) {
    case "":
    case routes.course:
    case routes.home: return { kind: "home" };
    case routes.sandbox: return { kind: "sandbox" };
    case routes.device: return { kind: "device" };
    default: {
      const match = /^#\/lecon\/(\d{2}-[a-z0-9-]+)$/.exec(hash);
      return match?.[1] ? { kind: "lesson", id: match[1] } : { kind: "missing" };
    }
  }
}
