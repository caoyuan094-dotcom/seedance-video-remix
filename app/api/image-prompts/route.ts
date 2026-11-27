import { NextResponse } from "next/server";

export const runtime = "nodejs";

type ProductImage = {
  name: string;
  mimeType: string;
  dataUrl: string;
};

type ImagePromptInput = {
  productImages?: ProductImage[];
  productName?: string;
  sellingPoints?: string;
  durationPerImage?: number;
  language?: "zh" | "en";
};

const apiKey = process.env.GRSAI_API_KEY || "";
const baseUrl = (process.env.GRSAI_BASE_URL || "https://grsaiapi.com")+"/v1";
const model = process.env.LLM_IMAGE_PROMPT_MODEL || process.env.LLM_FRAME_ANALYSIS_MODEL || process.env.LLM_VIDEO_ANALYSIS_MODEL || (process.env.GRSAI_TEXT_MODEL || "gemini-2.5-flash");

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as ImagePromptInput;
    const images = (input.productImages || []).filter(Boolean).slice(0, 6);
    if (!images.length) {
      return NextResponse.json({ error: "请先上传 1-6 张产品图。" }, { status: 400 });
    }
    if (!input.productName?.trim()) {
      return NextResponse.json({ error: "请先填写商品名称。" }, { status: 400 });
    }
    if (!input.sellingPoints?.trim()) {
      return NextResponse.json({ error: "请先填写核心卖点。" }, { status: 400 });
    }
    if (!apiKey) {
      return NextResponse.json({ error: "未配置 GRSAI_API_KEY，无法调用 Gemini 自动写提示词。" }, { status: 500 });
    }

    const content: Array<Record<string, unknown>> = [
      {
        type: "text",
        text: buildInstruction(input, images.length)
      }
    ];
    for (const image of images) {
      content.push({
        type: "image_url",
        image_url: { url: image.dataUrl }
      });
    }

    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        temperature: 0.28,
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
      return NextResponse.json({ error: readError(raw), raw }, { status: 500 });
    }

    const text = extractText(raw);
    const prompts = parsePromptJson(text, images.length);
    return NextResponse.json({ prompts, provider: model, raw });
  } catch (error) {
    console.error("[api/image-prompts] failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "自动写提示词失败。" },
      { status: 500 }
    );
  }
}

function buildInstruction(input: ImagePromptInput, count: number) {
  return [
    "你是电商产品视频导演。请根据我上传的产品图片，为“产品图生视频”写逐图视频生成提示词。",
    `商品名称：${input.productName}`,
    `核心卖点：${input.sellingPoints}`,
    `图片数量：${count}`,
    `每张图时长：${input.durationPerImage || 5} 秒`,
    `输出语言：${input.language === "en" ? "英文" : "中文"}`,
    "要求：",
    "1. 必须逐张观察图片，判断每张图适合展示的主体、角度、细节和卖点。",
    "2. 每张图片写一段 5 秒运镜提示词，只做轻微推进、横移、拉远、景深变化、局部细节放大等小幅动作。",
    "3. 必须保持产品真实外观、颜色、材质、结构和比例，不要让商品变形。",
    "4. 可以加入短字幕/旁白，但不要遮挡商品。",
    "5. 不要生成真人正脸、儿童、人脸、隐私信息、无关品牌或无关道具。",
    "6. 多张图片之间要按顺序形成一条完整产品短视频：开场展示、细节展示、场景/卖点、收束 CTA。",
    "只输出 JSON，不要 Markdown，不要解释。JSON 格式必须是：",
    `{"prompts":[{"index":1,"prompt":"..."},{"index":2,"prompt":"..."}]}`
  ].join("\n");
}

function parsePromptJson(text: string, count: number) {
  const jsonText = extractJson(text);
  const parsed = JSON.parse(jsonText) as { prompts?: Array<{ index?: number; prompt?: string }> };
  const prompts = Array.isArray(parsed.prompts) ? parsed.prompts : [];
  if (!prompts.length) throw new Error("Gemini 没有返回可用的逐图提示词。");
  return Array.from({ length: count }, (_, index) => {
    const item = prompts.find((prompt) => Number(prompt.index) === index + 1) || prompts[index];
    return {
      index: index + 1,
      prompt: item?.prompt?.trim() || fallbackPrompt(index, count)
    };
  });
}

function extractJson(text: string) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first >= 0 && last > first) return text.slice(first, last + 1);
  throw new Error("Gemini 返回内容不是 JSON。");
}

function fallbackPrompt(index: number, count: number) {
  return `第 ${index + 1}/${count} 张图生成 5 秒产品展示片段，轻微推进并保持商品真实外观，加入简短卖点字幕。`;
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
  if (!isRecord(raw)) return "Gemini 图片提示词接口返回异常。";
  const error = raw.error;
  if (isRecord(error) && typeof error.message === "string") return error.message;
  if (typeof raw.message === "string") return raw.message;
  if (typeof raw.text === "string") return raw.text;
  return "Gemini 图片提示词接口返回异常。";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
