import {
  AVIJIT_PHOTO,
  JAYONTA_PHOTO,
  JOY_PHOTO,
  SHUVO_PHOTO,
  SOURAV_PHOTO,
} from "@/lib/instructor-data";

// Photos live as base64 in lib/instructor-data.ts (snapshot pushes are
// text-only). Serve them as real cached images instead of inlining them
// into every page's HTML, which made the homepage ~840 KB and blank on
// slow mobile connections.
const PHOTOS: Record<string, string> = {
  jayonta: JAYONTA_PHOTO,
  avijit: AVIJIT_PHOTO,
  joy: JOY_PHOTO,
  sourav: SOURAV_PHOTO,
  shuvo: SHUVO_PHOTO,
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const dataUri = PHOTOS[slug];
  if (!dataUri) return new Response("Not found", { status: 404 });
  const base64 = dataUri.split(",", 2)[1] ?? "";
  const bytes = Buffer.from(base64, "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, immutable, max-age=31536000",
    },
  });
}
