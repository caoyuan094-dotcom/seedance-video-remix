import { NextResponse } from "next/server";
import { submitSeedanceTask, type GenerateVideoInput } from "@/lib/seedance";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as GenerateVideoInput;
    const workflow = input.workflow || "remix";
    if (!input.productImages?.length) {
      return NextResponse.json({ error: "请至少上传一张商品图片。" }, { status: 400 });
    }
    if (workflow === "image-to-video" && input.productImages.length > 6) {
      return NextResponse.json({ error: "产品图生视频最多上传 6 张图片。" }, { status: 400 });
    }
    if (workflow !== "image-to-video" && input.referenceMode === "url" && !input.referenceVideoUrl) {
      return NextResponse.json({ error: "请填写参考视频链接。" }, { status: 400 });
    }
    const hasUploadedReference = Boolean(input.referenceVideos?.length || input.referenceVideo?.dataUrl);
    if (workflow !== "image-to-video" && input.referenceMode === "upload" && !hasUploadedReference) {
      return NextResponse.json({ error: "请上传参考视频文件，并先按节奏拆开。" }, { status: 400 });
    }
    if (workflow !== "image-to-video" && input.referenceMode === "upload" && !input.referenceSegments?.length) {
      return NextResponse.json({ error: "请先点击片段下方的“复刻此视频”，反推并确认提示词后再生成。" }, { status: 400 });
    }

    const result = await submitSeedanceTask(input);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[api/generate] submit failed", error);
    return NextResponse.json(
      { error: formatApiError(error, "生成任务提交失败。") },
      { status: 500 }
    );
  }
}

function formatApiError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : String(error || "");
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : "";
  const combined = `${message} ${cause}`;
  if (/ECONNRESET|fetch failed|TLS connection|socket disconnected|aborted|timeout/i.test(combined)) {
    return "连接 Apimart/Seedance 上游失败或超时。通常是上游网络抖动、代理不稳定、图片上传连接被断开。请直接重试一次；如果连续失败，先换供应商或稍后再试。";
  }
  return message || fallback;
}
