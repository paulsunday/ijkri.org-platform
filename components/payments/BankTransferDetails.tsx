/** The journal's bank details, for paying an APC invoice by transfer. */
export default function BankTransferDetails({
    details,
    invoiceNumber,
}: {
    details: string | null | undefined;
    invoiceNumber: string;
}) {
    const trimmed = details?.trim();

    if (!trimmed) return null;

    return (
        <section className="mt-8 rounded-lg border border-slate-200 bg-slate-50 p-5">
            <h2 className="font-semibold text-slate-900">
                Or pay by bank transfer
            </h2>

            <p className="mt-3 whitespace-pre-line font-mono text-sm text-slate-800">
                {trimmed}
            </p>

            <p className="mt-3 text-sm text-slate-600">
                Use the invoice number <strong>{invoiceNumber}</strong> as
                the payment reference. The invoice is marked paid once the
                journal confirms the transfer.
            </p>
        </section>
    );
}
