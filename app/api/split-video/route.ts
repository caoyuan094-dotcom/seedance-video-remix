import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
const require = createRequire(import.meta.url);
const ffmpegPath = require("ffmpeg-static") as string | null;

type SplitInput = {
  video: {
    name: string;
    mimeType: string;
    dataUrl: string;
  };
  targetSeconds: number;
};

export async function POST(request: Request) {
  const workDir = path.join(tmpdir(), `seedance-split-${randomUUID()}`);
  try {
    if (!ffmpegPath) {
      return NextResponse.json({ error: "未找到 ffmpeg。请先运行 npm install 安装内置 ffmpeg。" }, { status: 500 });
    }

    const input = (await request.json()) as SplitInput;
    if (!input.video?.dataUrl) {
      return NextResponse.json({ error: "请先上传需要拆分的视频。" }, { status: 400 });
    }

    const targetSeconds = Number(input.targetSeconds || 15);
    if (!Number.isFinite(targetSeconds) || targetSeconds < 8 || targetSeconds > 30) {
      return NextResponse.json({ error: "目标片段时长需要在 8 到 30 秒之间。" }, { status: 400 });
    }

    await mkdir(workDir, { recursive: true });
    const inputPath = path.join(workDir, normalizeFileName(input.video.name || "reference.mp4"));
    await writeFile(inputPath, dataUrlToBuffer(input.video.dataUrl));

    const duration = await probeDuration(inputPath);
    const sceneCuts = await detectSceneCuts(inputPath);
    const splitPoints = buildRhythmAwareSplitPoints(duration, sceneCuts, targetSeconds);

    if (!splitPoints.length) {
      const buffer = await readFile(inputPath);
      const keyframes = await extractKeyframes(inputPath, workDir, 0, duration, "segment-001");
      return NextResponse.json({
        segments: [
          {
            name: "segment-001.mp4",
            mimeType: input.video.mimeType || "video/mp4",
            dataUrl: `data:${input.video.mimeType || "video/mp4"};base64,${buffer.toString("base64")}`,
            startSeconds: 0,
            endSeconds: duration,
            keyframes
          }
        ]
      });
    }

    const ranges = buildRanges(duration, splitPoints);
    for (let index = 0; index < ranges.length; index += 1) {
      const range = ranges[index];
      const outputPath = path.join(workDir, `segment-${String(index).padStart(3, "0")}.mp4`);
      await runFfmpeg([
        "-ss",
        range.start.toFixed(2),
        "-i",
        inputPath,
        "-t",
        Math.max(0.1, range.end - range.start).toFixed(2),
        "-map",
        "0",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "23",
        "-c:a",
        "aac",
        "-movflags",
        "+faststart",
        "-avoid_negative_ts",
        "make_zero",
        outputPath
      ]);
    }

    const fileNames = (await readdir(workDir)).filter((name) => /^segment-\d{3}\.mp4$/.test(name)).sort();
    const segments = [];

    for (let index = 0; index < fileNames.length; index += 1) {
      const fileName = fileNames[index];
      const filePath = path.join(workDir, fileName);
      const buffer = await readFile(filePath);
      const startSeconds = ranges[index]?.start || 0;
      const endSeconds = ranges[index]?.end || duration;
      const keyframes = await extractKeyframes(filePath, workDir, 0, endSeconds - startSeconds, `keyframe-${index}`);
      segments.push({
        name: fileName,
        mimeType: "video/mp4",
        dataUrl: `data:video/mp4;base64,${buffer.toString("base64")}`,
        startSeconds,
        endSeconds,
        keyframes,
        splitReason: sceneCuts.includes(endSeconds) ? "scene" : "target"
      });
    }

    if (!segments.length) {
      return NextResponse.json({ error: "视频拆分失败，没有生成片段。" }, { status: 500 });
    }

    return NextResponse.json({ segments });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "视频拆分失败。" },
      { status: 500 }
    );
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

function dataUrlToBuffer(dataUrl: string) {
  const [, base64] = dataUrl.split(",", 2);
  if (!base64) throw new Error("视频文件格式无效。");
  return Buffer.from(base64, "base64");
}

function normalizeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_") || "reference.mp4";
}

async function probeDuration(inputPath: string) {
  const stderr = await runFfmpegForOutput(["-i", inputPath, "-f", "null", "-"]);
  const match = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!match) return 0;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

async function detectSceneCuts(inputPath: string) {
  const stderr = await runFfmpegForOutput([
    "-i",
    inputPath,
    "-filter:v",
    "select='gt(scene,0.32)',showinfo",
    "-f",
    "null",
    "-"
  ]);

  return Array.from(stderr.matchAll(/pts_time:([0-9.]+)/g))
    .map((match) => Number(match[1]))
    .filter((value) => Number.isFinite(value) && value > 1)
    .sort((a, b) => a - b);
}

function buildRhythmAwareSplitPoints(duration: number, sceneCuts: number[], targetSeconds: number) {
  if (!duration || duration <= targetSeconds + 2) return [];

  const minSeconds = Math.max(8, targetSeconds - 5);
  const maxSeconds = targetSeconds + 5;
  const splitPoints: number[] = [];
  let cursor = 0;

  while (duration - cursor > maxSeconds) {
    const target = cursor + targetSeconds;
    const candidates = sceneCuts.filter((cut) => cut > cursor + minSeconds && cut < cursor + maxSeconds);
    const next = candidates.length
      ? candidates.reduce((best, cut) => (Math.abs(cut - target) < Math.abs(best - target) ? cut : best), candidates[0])
      : target;
    const rounded = Number(next.toFixed(2));
    if (rounded <= cursor || rounded >= duration - 3) break;
    splitPoints.push(rounded);
    cursor = rounded;
  }

  return splitPoints;
}

function buildRanges(duration: number, splitPoints: number[]) {
  const points = [0, ...splitPoints, duration]
    .filter((value) => Number.isFinite(value))
    .map((value) => Number(value.toFixed(2)));

  const ranges = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    if (end - start >= 0.5) {
      ranges.push({ start, end });
    }
  }
  return ranges;
}

async function extractKeyframes(inputPath: string, workDir: string, startSeconds: number, duration: number, prefix: string) {
  const offsets = [0.04, 0.12, 0.22, 0.34, 0.48, 0.62, 0.76, 0.88, 0.96]
    .map((ratio) => startSeconds + Math.max(0, duration * ratio))
    .filter((seconds) => seconds >= 0 && seconds <= startSeconds + duration);
  const frames = [];

  for (let index = 0; index < offsets.length; index += 1) {
    const outputPath = path.join(workDir, `${prefix}-${index}.jpg`);
    await runFfmpeg([
      "-ss",
      offsets[index].toFixed(2),
      "-i",
      inputPath,
      "-frames:v",
      "1",
      "-vf",
      "scale='min(720,iw)':-2",
      "-q:v",
      "4",
      outputPath
    ]);
    const buffer = await readFile(outputPath);
    frames.push({
      name: `${prefix}-${index}.jpg`,
      mimeType: "image/jpeg",
      dataUrl: `data:image/jpeg;base64,${buffer.toString("base64")}`
    });
  }

  return frames;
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

function runFfmpegForOutput(args: string[]) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(ffmpegPath as string, args);
    let stderr = "";

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve(stderr);
      } else {
        reject(new Error(stderr || `ffmpeg 退出码：${code}`));
      }
    });
  });
}
