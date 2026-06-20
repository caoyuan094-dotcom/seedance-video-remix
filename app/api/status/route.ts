import { NextResponse } from "next/server";
import { getSeedanceTaskStatus, type VideoProvider } from "@/lib/seedance";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get("taskId");
    if (!taskId) {
      return NextResponse.json({ error: "缺少 taskId。" }, { status: 400 });
    }

    const provider = (searchParams.get("provider") || undefined) as VideoProvider | undefined;
    const result = await getSeedanceTaskStatus(taskId, provider);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "查询任务状态失败。";
    if (/aborted|timeout|timed out|fetch failed|ECONNRESET|TLS connection|socket disconnected|503|502|504|Service Temporarily Unavailable|Bad Gateway|Gateway Timeout|nginx/i.test(message)) {
      return NextResponse.json(
        {
          status: "running",
          progress: undefined,
          error: "本次状态查询遇到上游临时不可用或超时，上游任务仍可能在生成中。请稍后刷新。"
        },
        { status: 202 }
      );
    }
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
