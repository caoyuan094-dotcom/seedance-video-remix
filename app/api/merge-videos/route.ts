import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
const require = createRequire(import.meta.url);
const ffmpegPath = require("ffmpeg-static") as string | null;

type MergeInput = {
  videos?: Array<{
    url: string;
  }>;
};

export async function POST(request: Request) {
  const workDir = path.join(tmpdir(), `seedance-merge-${randomUUID()}`);
  try {
    if (!ffmpegPath) {
      return NextResponse.json({ error: "未找到 ffmpeg。请先运行 npm install 安装内置 ffmpeg。" }, { status: 500 });
    }

    const input = (await request.json()) as MergeInput;
    const videos = (input.videos || []).filter((video) => video.url).slice(0, 6);
    if (!videos.length) {
      return NextResponse.json({ error: "没有可合并的视频片段。" }, { status: 400 });
    }

    await mkdir(workDir, { recursive: true });
    const inputPaths: string[] = [];
    for (let index = 0; index < videos.length; index += 1) {
      const response = await fetch(videos[index].url);
      if (!response.ok) {
        throw new Error(`下载第 ${index + 1} 段视频失败：${response.status}`);
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      const inputPath = path.join(workDir, `input-${String(index + 1).padStart(2, "0")}.mp4`);
      await writeFile(inputPath, buffer);
      inputPaths.push(inputPath);
    }

    const normalizedPaths: string[] = [];
    for (let index = 0; index < inputPaths.length; index += 1) {
      const normalizedPath = path.join(workDir, `normalized-${String(index + 1).padStart(2, "0")}.mp4`);
      await runFfmpeg([
        "-i",
        inputPaths[index],
        "-vf",
        "scale=720:-2,fps=30,format=yuv420p",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "22",
        "-an",
        "-movflags",
        "+faststart",
        normalizedPath
      ]);
      normalizedPaths.push(normalizedPath);
    }

    const listPath = path.join(workDir, "concat.txt");
    await writeFile(listPath, normalizedPaths.map((filePath) => `file '${filePath.replace(/'/g, "'\\''")}'`).join("\n"));
    const outputPath = path.join(workDir, "merged.mp4");
    await runFfmpeg(["-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", "-movflags", "+faststart", outputPath]);
    const output = await readFile(outputPath);

    return NextResponse.json({
      video: {
        name: "product-video-merged.mp4",
        mimeType: "video/mp4",
        dataUrl: `data:video/mp4;base64,${output.toString("base64")}`
      }
    });
  } catch (error) {
    console.error("[api/merge-videos] merge failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "视频合并失败。" },
      { status: 500 }
    );
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

function runFfmpeg(args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(ffmpegPath as string, args);
    let stderr = "";

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(stderr || `ffmpeg 退出码：${code}`));
      }
    });
  });
}
