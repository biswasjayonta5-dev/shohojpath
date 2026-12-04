import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/utils";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/dashboard", "/results", "/materials", "/profile", "/leaderboard", "/auth"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
