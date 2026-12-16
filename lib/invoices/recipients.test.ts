import { describe, expect, it } from "vitest";

import { defaultInvoiceRecipients, parseEmailList } from "./recipients";

describe("parseEmailList", () => {
  it("accepts commas, semicolons, spaces and new lines", () => {
    expect(
      parseEmailList("a@x.com, b@x.com;c@x.com\nd@x.com  e@x.com"),
    ).toEqual(["a@x.com", "b@x.com", "c@x.com", "d@x.com", "e@x.com"]);
  });

  it("removes duplicates regardless of case", () => {
    expect(parseEmailList("A@x.com, a@X.com")).toEqual(["a@x.com"]);
  });

  it("returns an empty list for blank input", () => {
    expect(parseEmailList("  \n ")).toEqual([]);
  });

  it("names the invalid address", () => {
    expect(() => parseEmailList("a@x.com, not-an-email")).toThrow(
      "not-an-email",
    );
  });

  it("rejects more than ten addresses", () => {
    const many = Array.from({ length: 11 }, (_, i) => `a${i}@x.com`);

    expect(() => parseEmailList(many.join(","))).toThrow("no more than 10");
  });
});

describe("defaultInvoiceRecipients", () => {
  it("adds the corresponding author when an administrator submits", () => {
    expect(
      defaultInvoiceRecipients({
        ownerEmail: "admin@x.com",
        correspondingEmails: ["Author@x.com"],
        copyEmails: ["admin@x.com", "accounts@x.com"],
      }),
    ).toEqual(["author@x.com", "accounts@x.com"]);
  });

  it("does not repeat an author who submitted themselves", () => {
    expect(
      defaultInvoiceRecipients({
        ownerEmail: "author@x.com",
        correspondingEmails: ["author@x.com"],
        copyEmails: ["admin@x.com"],
      }),
    ).toEqual(["admin@x.com"]);
  });

  it("skips a missing or malformed stored address", () => {
    expect(
      defaultInvoiceRecipients({
        ownerEmail: "author@x.com",
        correspondingEmails: [null, "broken"],
        copyEmails: [],
      }),
    ).toEqual([]);
  });
});
