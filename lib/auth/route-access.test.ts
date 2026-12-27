import { readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { classifyRoute } from "./route-access";

/** Top-level route segments under app/, looking inside (group) folders. */
function topLevelSegments(): string[] {
  const appDir = path.resolve(__dirname, "../../app");
  const segments: string[] = [];

  const visit = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name === "api") continue;
      if (entry.name.startsWith("(") && entry.name.endsWith(")")) {
        visit(path.join(dir, entry.name));
      } else if (
        // Names with a dot (feed.xml) are skipped by the proxy matcher.
        !entry.name.includes(".") &&
        !entry.name.startsWith("[") &&
        !entry.name.startsWith("_")
      ) {
        segments.push(entry.name);
      }
    }
  };

  visit(appDir);
  return segments;
}

describe("classifyRoute", () => {
  it("lets mistyped addresses through to the 404 page", () => {
    expect(classifyRoute("/abuot")).toBe("unknown");
    expect(classifyRoute("/wp-admin")).toBe("unknown");
  });

  it("keeps private sections behind sign-in", () => {
    expect(classifyRoute("/admin")).toBe("protected");
    expect(classifyRoute("/editor/submissions/1")).toBe("protected");
    expect(classifyRoute("/toolkit/abc")).toBe("protected");
    expect(classifyRoute("/reviewer")).toBe("protected");
  });

  it("keeps public and sign-in pages as they were", () => {
    expect(classifyRoute("/")).toBe("public");
    expect(classifyRoute("/toolkit")).toBe("public");
    expect(classifyRoute("/reviewer-centre")).toBe("public");
    expect(classifyRoute("/articles/some-slug")).toBe("public");
    expect(classifyRoute("/login")).toBe("auth");
  });

  it("lists every real top-level page, so none is left unprotected by accident", () => {
    const unlisted = topLevelSegments().filter(
      (segment) => classifyRoute(`/${segment}`) === "unknown",
    );
    expect(unlisted).toEqual([]);
  });
});
