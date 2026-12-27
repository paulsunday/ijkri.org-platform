export type PublicationOptionValue = "OPEN_ACCESS" | "FREE_PUBLICATION";

type JournalPublicationSwitches = {
  apcEnabled: boolean;
  freePublicationEnabled: boolean;
};

/** Free publication is only a choice while the journal charges an APC. */
export function isFreePublicationOffered(journal: JournalPublicationSwitches) {
  return journal.apcEnabled && journal.freePublicationEnabled;
}

/*
 * OPEN_ACCESS: pay the APC on acceptance, article free to read.
 * FREE_PUBLICATION: no APC, article paid to read. Only offered while the
 * journal charges an APC and has free publication switched on.
 */
export function readPublicationOption(
  formData: FormData,
  journal: JournalPublicationSwitches,
): PublicationOptionValue {
  const value = String(formData.get("publicationOption") || "");

  if (value === "FREE_PUBLICATION" && isFreePublicationOffered(journal)) {
    return "FREE_PUBLICATION";
  }

  return "OPEN_ACCESS";
}


/** Free-publication articles are paid to read; open access ones are free. */
export function articleIsPaidForOption(option: PublicationOptionValue) {
  return option === "FREE_PUBLICATION";
}
