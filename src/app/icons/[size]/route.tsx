import { ImageResponse } from "next/og";

const ALLOWED = new Set([192, 512, 180, 32]);

/** Ícones PNG do PWA gerados no servidor (sem arquivos binários no repositório). */
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const maskable = raw.endsWith("m");
  const size = Number(raw.replace(/m$/, ""));
  if (!ALLOWED.has(size)) return new Response("Not found", { status: 404 });
  const inset = maskable ? size * 0.2 : size * 0.12;
  return new ImageResponse(
    (
      <div
        style={{
          width: size,
          height: size,
          background: "#1d6b45",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: maskable || size === 180 ? 0 : size * 0.22,
        }}
      >
        <div
          style={{
            width: size - inset * 2,
            height: size - inset * 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#ffffff",
            fontSize: (size - inset * 2) * 0.62,
            fontWeight: 700,
            letterSpacing: -2,
          }}
        >
          L
        </div>
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=604800, immutable" } },
  );
}
