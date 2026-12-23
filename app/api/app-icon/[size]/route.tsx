import { ImageResponse } from "next/og";
import { LOGO_DATA_URI } from "@/lib/logo-data";

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const size = Math.min(512, Math.max(48, parseInt(raw) || 192));
  return new ImageResponse(
    (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={LOGO_DATA_URI} alt="" width={size} height={size} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    ),
    { width: size, height: size },
  );
}
