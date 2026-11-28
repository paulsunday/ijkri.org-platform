import { prisma } from "@/lib/prisma";

const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://www.ijkri.org";

export default async function OrganizationJsonLd() {
    const journal = await prisma.journal
        .findFirst({
            where: { isActive: true },
            orderBy: { createdAt: "asc" },
            select: { issnOnline: true, issnPrint: true },
        })
        .catch(() => null);

    const issn = [journal?.issnOnline, journal?.issnPrint].filter(Boolean);

    const structuredData = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Organization",
                "@id": `${siteUrl}/#publisher`,
                name: "Innovare Academic Publishing",
                url: siteUrl,
                logo: {
                    "@type": "ImageObject",
                    "@id": `${siteUrl}/#publisher-logo`,
                    url: `${siteUrl}/logo.png`,
                    contentUrl: `${siteUrl}/logo.png`,
                    caption: "Innovare Academic Publishing",
                },
                publishingPrinciples: `${siteUrl}/publication-ethics`,
            },
            {
                "@type": "Periodical",
                "@id": `${siteUrl}/#journal`,
                name:
                    "International Journal of Knowledge, Research and Innovation",
                alternateName: "IJKRI",
                url: siteUrl,
                ...(issn.length ? { issn } : {}),
                description:
                    "A multidisciplinary, peer-reviewed journal publishing rigorous research, practical insights and innovative scholarly contributions.",
                image: {
                    "@id": `${siteUrl}/#publisher-logo`,
                },
                publisher: {
                    "@id": `${siteUrl}/#publisher`,
                },
                inLanguage: "en",
                isAccessibleForFree: true,
                mainEntityOfPage: {
                    "@type": "WebPage",
                    "@id": siteUrl,
                },
            },
            {
                "@type": "WebSite",
                "@id": `${siteUrl}/#website`,
                url: siteUrl,
                name:
                    "International Journal of Knowledge, Research and Innovation",
                alternateName: "IJKRI",
                description:
                    "Official publishing platform of the International Journal of Knowledge, Research and Innovation.",
                publisher: {
                    "@id": `${siteUrl}/#publisher`,
                },
                inLanguage: "en",
                // Lets Google show a search box for the site in results.
                potentialAction: {
                    "@type": "SearchAction",
                    target: {
                        "@type": "EntryPoint",
                        urlTemplate: `${siteUrl}/search?q={search_term_string}`,
                    },
                    "query-input": "required name=search_term_string",
                },
            },
        ],
    };

    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
                __html: JSON.stringify(structuredData).replace(
                    /</g,
                    "\\u003c",
                ),
            }}
        />
    );
}