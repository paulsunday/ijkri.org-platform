import { describe, expect, it } from "vitest";

import { sanitizeCallbackPath } from "./safe-callback";

describe("sanitizeCallbackPath", () => {
  it("keeps same-site paths with their query", () => {
    expect(sanitizeCallbackPath("/toolkit/new?topic=leadership")).toBe(
      "/toolkit/new?topic=leadership",
    );
  });

  it("rejects off-site and auth-page targets", () => {
    expect(sanitizeCallbackPath("https://evil.example")).toBeNull();
    expect(sanitizeCallbackPath("//evil.example")).toBeNull();
    expect(sanitizeCallbackPath("/\\evil.example")).toBeNull();
    expect(sanitizeCallbackPath("/login?x=1")).toBeNull();
    expect(sanitizeCallbackPath("/register")).toBeNull();
    expect(sanitizeCallbackPath(null)).toBeNull();
  });
});
