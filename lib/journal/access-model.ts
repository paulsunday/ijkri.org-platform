import { displayMoney } from "@/lib/money";

/*
 * The journal's fees and access model in one place, so every page states
 * the same thing. Built from the live settings: the APC, the per-article
 * price and the payment switches.
 */

export type AccessModelJournal = {
    apcEnabled: boolean;
    articlesPaid: boolean;
    freePublicationEnabled: boolean;
    apcAmount: { toString(): string } | number | string;
    articlePrice: { toString(): string } | number | string;
    currency: string;
};

export type AccessModel = {
    /** A few words, e.g. for a facts table. */
    short: string;
    /** Full plain-language statement of fees and reader access. */
    long: string;
    /** The fee alone, for an APC question. */
    fee: string;
};

export function describeAccessModel(journal: AccessModelJournal): AccessModel {
    const apc = displayMoney(journal.apcAmount.toString(), journal.currency);
    const price = displayMoney(journal.articlePrice.toString(), journal.currency);
    const readerAccess = `the abstract is free and readers buy the full text (${price} per article) or read it with a subscription`;

    if (!journal.apcEnabled) {
        return journal.articlesPaid
            ? {
                short: "No APC; subscription or pay-per-article",
                long: `Publishing is free: there is no article processing charge. Published articles are paid to read: ${readerAccess}.`,
                fee: "There is no article processing charge.",
            }
            : {
                short: "Free to publish and free to read",
                long: "There is no article processing charge, and every article is free to read.",
                fee: "There is no article processing charge.",
            };
    }

    const fee = `The article processing charge (APC) is ${apc}, payable only after acceptance. Submission and peer review are free.`;

    if (journal.freePublicationEnabled) {
        return {
            short: `Open access (${apc} APC) or free publication`,
            long: `Authors choose one of two options at submission. Open access: a ${apc} APC after acceptance, and the article is free for everyone to read under a CC BY licence. Free publication: no APC; ${readerAccess}.`,
            fee: `${fee} Authors who choose free publication pay no APC; their article is paid to read.`,
        };
    }

    return {
        short: `Open access (${apc} APC)`,
        long: `A ${apc} APC is charged after acceptance, and every article is free for everyone to read under a CC BY licence.`,
        fee,
    };
}
