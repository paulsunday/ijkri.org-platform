import { describe, expect, it } from "vitest";

import { describeAccessModel } from "./access-model";

const BASE = {
    apcEnabled: true,
    articlesPaid: true,
    freePublicationEnabled: true,
    apcAmount: "97",
    articlePrice: "2",
    currency: "USD",
};

describe("describeAccessModel", () => {
    it("states both options with their prices", () => {
        const model = describeAccessModel(BASE);

        expect(model.short).toContain("$97");
        expect(model.long).toContain("Open access");
        expect(model.long).toContain("Free publication");
        expect(model.long).toContain("$2");
        expect(model.fee).toContain("only after acceptance");
    });

    it("drops free publication when it is switched off", () => {
        const model = describeAccessModel({ ...BASE, freePublicationEnabled: false });

        expect(model.long).not.toContain("Free publication");
        expect(model.long).toContain("free for everyone to read");
    });

    it("says there is no APC when the APC is off", () => {
        expect(describeAccessModel({ ...BASE, apcEnabled: false }).fee).toBe(
            "There is no article processing charge.",
        );
    });
});
