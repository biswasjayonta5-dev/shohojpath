import { ImageResponse } from "next/og";

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const size = Math.min(512, Math.max(48, parseInt(raw) || 192));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#176B45", borderRadius: size / 5, fontSize: size * 0.55 }}>
        📖
      </div>
    ),
    { width: size, height: size },
  );
}
