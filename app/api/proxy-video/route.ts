import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get("url");
    if (!url) {
      return NextResponse.json({ error: "缺少视频地址。" }, { status: 400 });
    }

    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return NextResponse.json({ error: "视频地址协议无效。" }, { status: 400 });
    }

    const range=request.headers.get("range");
    const upstream = await fetch(parsed.toString(), { cache: "no-store", headers:range?{Range:range}:{},signal:AbortSignal.timeout(45000) });
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: `视频源无法访问：HTTP ${upstream.status}` },
        { status: 502 }
      );
    }

    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "video/mp4",
        "Cache-Control": "no-store",
        "Accept-Ranges": upstream.headers.get("accept-ranges")||"bytes",
        ...(upstream.headers.get("content-range")?{"Content-Range":upstream.headers.get("content-range")!}:{}),
        ...(upstream.headers.get("content-length")?{"Content-Length":upstream.headers.get("content-length")!}:{})
      }
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "视频代理失败。" },
      { status: 500 }
    );
  }
}
