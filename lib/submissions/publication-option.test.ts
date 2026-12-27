import { describe, expect, it } from "vitest";

import {
  articleIsPaidForOption,
  isFreePublicationOffered,
  readPublicationOption,
} from "./publication-option";

function form(value?: string) {
  const data = new FormData();

  if (value !== undefined) {
    data.set("publicationOption", value);
  }

  return data;
}

const OFFERED = { apcEnabled: true, freePublicationEnabled: true };

describe("readPublicationOption", () => {
  it("accepts free publication while the journal offers it", () => {
    expect(readPublicationOption(form("FREE_PUBLICATION"), OFFERED)).toBe(
      "FREE_PUBLICATION",
    );
  });

  it("defaults to open access when nothing or junk is sent", () => {
    expect(readPublicationOption(form(), OFFERED)).toBe("OPEN_ACCESS");
    expect(readPublicationOption(form("FREE"), OFFERED)).toBe("OPEN_ACCESS");
  });

  it("ignores free publication when the switch is off", () => {
    expect(
      readPublicationOption(form("FREE_PUBLICATION"), {
        apcEnabled: true,
        freePublicationEnabled: false,
      }),
    ).toBe("OPEN_ACCESS");
  });

  it("ignores free publication when the journal charges no APC", () => {
    expect(
      readPublicationOption(form("FREE_PUBLICATION"), {
        apcEnabled: false,
        freePublicationEnabled: true,
      }),
    ).toBe("OPEN_ACCESS");
    expect(
      isFreePublicationOffered({ apcEnabled: false, freePublicationEnabled: true }),
    ).toBe(false);
  });
});

describe("articleIsPaidForOption", () => {
  it("makes free publication paid to read and open access free", () => {
    expect(articleIsPaidForOption("FREE_PUBLICATION")).toBe(true);
    expect(articleIsPaidForOption("OPEN_ACCESS")).toBe(false);
  });
});
