import type { MetadataRoute } from "next";

import { prisma } from "@/lib/prisma";

const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://www.ijkri.org";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const generatedAt = new Date();

    const staticPages: MetadataRoute.Sitemap = [
        {
            url: siteUrl,
            lastModified: generatedAt,
            changeFrequency: "weekly",
            priority: 1,
        },
        {
            url: `${siteUrl}/about`,
            lastModified: generatedAt,
            changeFrequency: "monthly",
            priority: 0.8,
        },
        {
            url: `${siteUrl}/aims-scope`,
            lastModified: generatedAt,
            changeFrequency: "monthly",
            priority: 0.8,
        },
        {
            url: `${siteUrl}/editorial-board`,
            lastModified: generatedAt,
            changeFrequency: "monthly",
            priority: 0.8,
        },
        {
            url: `${siteUrl}/author-guidelines`,
            lastModified: generatedAt,
            changeFrequency: "monthly",
            priority: 0.8,
        },
        {
            url: `${siteUrl}/publication-ethics`,
            lastModified: generatedAt,
            changeFrequency: "monthly",
            priority: 0.8,
        },
        {
            url: `${siteUrl}/peer-review`,
            lastModified: generatedAt,
            changeFrequency: "monthly",
            priority: 0.8,
        },
        {
            url: `${siteUrl}/call-for-papers`,
            lastModified: generatedAt,
            changeFrequency: "weekly",
            priority: 0.9,
        },
        {
            url: `${siteUrl}/current-issue`,
            lastModified: generatedAt,
            changeFrequency: "daily",
            priority: 0.9,
        },
        {
            url: `${siteUrl}/archives`,
            lastModified: generatedAt,
            changeFrequency: "weekly",
            priority: 0.9,
        },
        {
            url: `${siteUrl}/search`,
            lastModified: generatedAt,
            changeFrequency: "weekly",
            priority: 0.7,
        },
        {
            url: `${siteUrl}/careers`,
            lastModified: generatedAt,
            changeFrequency: "monthly",
            priority: 0.6,
        },
        {
            url: `${siteUrl}/contact`,
            lastModified: generatedAt,
            changeFrequency: "yearly",
            priority: 0.6,
        },
        ...(
            [
                ["/why-ijkri", "monthly", 0.7],
                ["/faq", "monthly", 0.6],
                ["/resources", "weekly", 0.7],
                ["/insights", "weekly", 0.6],
                ["/events", "weekly", 0.6],
                ["/variables", "monthly", 0.6],
                ["/toolkit", "monthly", 0.5],
                ["/community", "weekly", 0.4],
                ["/rss", "yearly", 0.3],
                ["/privacy", "yearly", 0.3],
                ["/terms", "yearly", 0.3],
            ] as const
        ).map(([path, changeFrequency, priority]) => ({
            url: `${siteUrl}${path}`,
            lastModified: generatedAt,
            changeFrequency,
            priority,
        })),
    ];

    const articles = await prisma.article.findMany({
        where: {
            status: "PUBLISHED",
        },

        select: {
            slug: true,
            updatedAt: true,
            publishedAt: true,
        },

        orderBy: {
            publishedAt: "desc",
        },
    });

    const articlePages: MetadataRoute.Sitemap =
        articles.map((article) => ({
            url: `${siteUrl}/articles/${article.slug}`,
            lastModified:
                article.updatedAt ||
                article.publishedAt ||
                generatedAt,
            changeFrequency: "monthly",
            priority: 0.9,
        }));

    const [resources, insights, variableGuides, issues, events] = await Promise.all([
        prisma.resourceGuide.findMany({
            where: { isPublished: true, body: { not: null } },
            select: { slug: true, updatedAt: true },
        }),
        prisma.insight.findMany({
            where: { isPublished: true },
            select: { slug: true, updatedAt: true },
        }),
        prisma.variableGuide.findMany({
            where: { isPublished: true },
            select: { slug: true, updatedAt: true },
        }),
        prisma.issue.findMany({
            where: { isPublished: true, slug: { not: null } },
            select: { slug: true, updatedAt: true },
        }),
        prisma.event.findMany({
            where: { isPublished: true },
            select: { slug: true, updatedAt: true },
        }),
    ]);

    const issuePages: MetadataRoute.Sitemap = issues.map((issue) => ({
        url: `${siteUrl}/issues/${issue.slug}`,
        lastModified: issue.updatedAt,
        changeFrequency: "monthly",
        priority: 0.8,
    }));

    const eventPages: MetadataRoute.Sitemap = events.map((event) => ({
        url: `${siteUrl}/events/${event.slug}`,
        lastModified: event.updatedAt,
        changeFrequency: "weekly",
        priority: 0.5,
    }));

    const variablePages: MetadataRoute.Sitemap = variableGuides.map((guide) => ({
        url: `${siteUrl}/variables/${guide.slug}`,
        lastModified: guide.updatedAt,
        changeFrequency: "monthly",
        priority: 0.8,
    }));

    const resourcePages: MetadataRoute.Sitemap = resources.map((resource) => ({
        url: `${siteUrl}/resources/${resource.slug}`,
        lastModified: resource.updatedAt,
        changeFrequency: "monthly",
        priority: 0.7,
    }));

    const insightPages: MetadataRoute.Sitemap = insights.map((insight) => ({
        url: `${siteUrl}/insights/${insight.slug}`,
        lastModified: insight.updatedAt,
        changeFrequency: "monthly",
        priority: 0.6,
    }));

    return [
        ...staticPages,
        ...issuePages,
        ...articlePages,
        ...eventPages,
        ...resourcePages,
        ...insightPages,
        ...variablePages,
    ];
}