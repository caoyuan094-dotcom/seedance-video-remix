import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Keyframe = {
  name: string;
  mimeType: string;
  dataUrl: string;
};

type ReverseSegment = {
  index: number;
  startSeconds: number;
  endSeconds: number;
  name?: string;
  mimeType?: string;
  dataUrl?: string;
  keyframes?: Keyframe[];
};

type ReversePromptInput = {
  segments?: ReverseSegment[];
  productName?: string;
  sellingPoints?: string;
  audience?: string;
  finalDuration?: number;
  style?: string;
  structure?: string;
  presenterMode?: string;
  language?: "zh" | "en";
};

const apiKey = process.env.GRSAI_API_KEY || "";
const baseUrl = (process.env.GRSAI_BASE_URL || "https://grsaiapi.com")+"/v1";
const videoModel = process.env.LLM_VIDEO_ANALYSIS_MODEL || (process.env.GRSAI_TEXT_MODEL || "gemini-2.5-flash");
const frameModel = process.env.LLM_FRAME_ANALYSIS_MODEL || process.env.LLM_VIDEO_ANALYSIS_MODEL || process.env.LLM_CHAT_MODEL || (process.env.GRSAI_TEXT_MODEL || "gemini-2.5-flash");

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as ReversePromptInput;
    const segments = input.segments?.filter(Boolean) || [];
    if (!segments.length) {
      return NextResponse.json({ error: "请先点击某个片段下方的“复刻此视频”。" }, { status: 400 });
    }

    if (!apiKey) {
      return NextResponse.json({error:"请配置 GRSAI_API_KEY"},{status:428});
    }

    const videoPrompt = buildInstruction(input);
    const videoContent: Array<Record<string, unknown>> = [
      {
        type: "text",
        text: [
          videoPrompt,
          "下面会按顺序提供参考视频片段。请直接分析视频本身，如果视频无法读取，再根据关键帧信息反推。"
        ].join("\n\n")
      }
    ];

    for (const segment of segments) {
      if (segment.dataUrl) {
        videoContent.push({
          type: "video_url",
          video_url: {
            url: segment.dataUrl
          }
        });
      }
    }

    let videoWarning = "";
    if (false && videoContent.length > 1) {
      const videoResult = await callChatCompletions(videoModel, videoContent);
      if (videoResult.ok && videoResult.prompt) {
        return NextResponse.json({
          prompt: videoResult.prompt,
          provider: videoModel,
          mode: "video",
          debug: {
            segments: segments.length,
            keyframes: segments.reduce((count, segment) => count + (segment.keyframes?.length || 0), 0),
            triedVideoModel: true,
            videoModel,
            frameModel
          },
          raw: videoResult.raw
        });
      }
      videoWarning = `Gemini 视频分析未成功，已回退到关键帧分析：${videoResult.error}`;
      console.warn("[api/reverse-prompt] video analysis fallback to frames", videoResult.error);
    }

    const frameText = [
      videoPrompt,
      "下面只提供关键帧图片。每个片段的关键帧按时间顺序排列，请把关键帧里的真实画面、人物/手部/商品位置、字幕位置、场景、动作和镜头顺序写进最终提示词。",
      ...segments.map(
        (segment) =>
          `参考片段 ${segment.index}：${formatSeconds(segment.startSeconds)}-${formatSeconds(segment.endSeconds)}，关键帧数量 ${(segment.keyframes || []).length}。`
      )
    ].join("\n");
    const content: Array<Record<string, unknown>> = [
      {
        type: "text",
        text: frameText
      }
    ];

    for (const segment of segments) {
      for (const frame of (segment.keyframes || []).slice(0, 8)) {
        content.push({
          type: "image_url",
          image_url: { url: frame.dataUrl }
        });
      }
    }

    const frameResult = await callChatCompletions(frameModel, content);
    if (!frameResult.ok) {
      return NextResponse.json({ prompt: buildFallbackPrompt(input), provider: "local-fallback", warning: frameResult.error });
    }

    return NextResponse.json({
      prompt: frameResult.prompt || buildFallbackPrompt(input),
      provider: frameModel,
      mode: "frames",
      warning: videoWarning || undefined,
      debug: {
        segments: segments.length,
        keyframes: segments.reduce((count, segment) => count + (segment.keyframes?.length || 0), 0),
        triedVideoModel: Boolean(videoContent.length > 1),
        videoModel,
        frameModel
      },
      raw: frameResult.raw
    });
  } catch (error) {
    console.error("[api/reverse-prompt] reverse failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "反推提示词失败。" },
      { status: 500 }
    );
  }
}

async function callChatCompletions(model: string, content: Array<Record<string, unknown>>) {
  try {
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        temperature: 0.35,
        messages: [
          {
            role: "user",
            content
          }
        ]
      })
    });

    const raw = await safeJson(upstream);
    if (!upstream.ok) {
      return { ok: false, error: readError(raw), raw };
    }

    const prompt = extractText(raw);
    return { ok: true, prompt, raw };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "调用反推模型失败。" };
  }
}

function buildInstruction(input: ReversePromptInput) {
  const segments = input.segments || [];
  const ranges = segments
    .map((segment) => `第 ${segment.index} 段 ${formatSeconds(segment.startSeconds)}-${formatSeconds(segment.endSeconds)}`)
    .join("；");

  return [
    "你是电商短视频分镜导演。请根据我上传的视频片段关键帧，反推一份可直接用于视频生成模型的复刻提示词。",
    "必须以参考视频画面为主，不要写成泛泛的商品广告。必须逐帧观察关键帧里的真实内容，复刻它的画面信息密度、人物/手部/产品相对位置、场景、主体动作、字幕位置、镜头顺序和节奏。",
    "如果关键帧中看到人物讲解、手持产品、坐姿/站姿、室内环境、包装盒、床边/桌面/沙发等场景，必须明确写进分镜，不要替换成无关的通用家庭广告画面。",
    "不要复刻原片中的真人脸、真实身份、声音、品牌标识或隐私信息。",
    `讲解方式：${describePresenterMode(input.presenterMode || "旁白口播")}。`,
    "如果参考片段像真人讲解开场，只复刻讲解结构和镜头节奏；不要复刻参考真人的脸、声音、身份、服装细节或可识别特征。",
    `参考片段：${ranges}`,
    `目标时长：${input.finalDuration || 15} 秒`,
    `新商品：${input.productName || "用户上传的商品"}`,
    `卖点：${input.sellingPoints || "根据商品图提炼"}`,
    `目标人群：${input.audience || "电商用户"}`,
    `风格：${input.style || "爆款短视频"}`,
    `结构偏好：${input.structure || "按参考视频反推"}`,
    `输出语言：${input.language === "en" ? "英文" : "中文"}`,
    "输出只要最终提示词，不要解释。格式：先写总体复刻目标，再按 0-3s、3-6s、6-9s、9-12s、12-15s 的时间轴分段列出。每段必须写：画面主体、人物/手部/产品位置、景别、镜头运动、字幕/旁白、商品替换方式、不能改变的原片结构。最后写强约束：以反推分镜为主，卖点只能嵌入，不能改变原片结构。"
  ].join("\n");
}

function buildFallbackPrompt(input: ReversePromptInput) {
  const segments = input.segments || [];
  const segmentLines = segments.length
    ? segments
        .map((segment, index) => {
          const duration = Math.max(1, Math.round(segment.endSeconds - segment.startSeconds));
          return `镜头组 ${index + 1}：约 ${duration} 秒，复刻原视频第 ${segment.index} 段的关键帧顺序、开场动作、主体位置、景别变化、字幕位置和结尾节奏。`;
        })
        .join("\n")
    : "尚未选择参考片段。";

  return [
    `总体目标：生成 ${input.finalDuration || 15} 秒${input.style || "爆款短视频"}，严格复刻所选参考片段的画面结构和镜头节奏。`,
    `讲解方式：${describePresenterMode(input.presenterMode || "旁白口播")}。`,
    segmentLines,
    `新商品：${input.productName || "用户上传的商品"}。`,
    `卖点：${input.sellingPoints || "根据商品图提炼"}。`,
    "强约束：以参考片段反推分镜为主；卖点只能作为字幕、旁白、细节特写或结尾 CTA 嵌入，不允许改掉原视频结构。"
  ].join("\n");
}

function describePresenterMode(mode: string) {
  if (mode.includes("AI")) {
    return "可以生成全新虚构 AI 模特出镜讲解，模特必须是通用原创人物，不得像参考视频中的真人，不得复刻真实人脸、声音、身份、品牌或隐私信息";
  }
  if (mode.includes("手部")) {
    return "不露脸手部讲解，用手部操作、产品细节、桌面演示和使用场景承接口播";
  }
  if (mode.includes("字幕")) {
    return "只做字幕讲解，不出现讲解人物，用产品镜头、字幕和场景切换承接信息";
  }
  return "旁白口播加字幕讲解，不出现真人正脸，用产品、手部、不露脸场景、桌面演示或使用场景承接讲解";
}

async function safeJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { text };
  }
}

function extractText(raw: unknown) {
  if (!isRecord(raw)) return "";
  const choices = Array.isArray(raw.choices) ? raw.choices : [];
  const first = choices[0];
  if (!isRecord(first)) return "";
  const message = first.message;
  if (!isRecord(message)) return "";
  const content = message.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((item) => (isRecord(item) && typeof item.text === "string" ? item.text : ""))
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

function readError(raw: unknown) {
  if (!isRecord(raw)) return "视觉反推接口返回异常。";
  const error = raw.error;
  if (isRecord(error) && typeof error.message === "string") return error.message;
  if (typeof raw.message === "string") return raw.message;
  if (typeof raw.text === "string") return raw.text;
  return "视觉反推接口返回异常。";
}

function formatSeconds(value?: number) {
  return `${Number(value || 0).toFixed(1)}s`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
