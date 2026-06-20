import { NextResponse } from "next/server";

export const runtime = "nodejs";

type ProductImage = {
  name: string;
  mimeType: string;
  dataUrl: string;
};

type NineGridInput = {
  productImage?: ProductImage;
  productImages?: ProductImage[];
  productName?: string;
  sellingPoints?: string;
  aspectRatio?: "9:16" | "1:1" | "16:9";
};

const apiKey = process.env.LLM_API_KEY || "";
const baseUrl = process.env.LLM_IMAGE_BASE_URL || process.env.LLM_BASE_URL || "https://yunwu.ai/v1";
const model = process.env.LLM_NINE_GRID_IMAGE_MODEL || "gemini-3.1-flash-image-preview";
const chatImageModel = process.env.LLM_NINE_GRID_CHAT_IMAGE_MODEL || model;
const uploadUrl = process.env.LLM_FILE_UPLOAD_URL || "";
const requestTimeoutMs = Number(process.env.LLM_NINE_GRID_REQUEST_TIMEOUT_MS || 45000);
const pollTimeoutMs = Number(process.env.LLM_NINE_GRID_POLL_TIMEOUT_MS || 60000);

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as NineGridInput;
    const productImages = getInputImages(input);
    if (!productImages.length) {
      return NextResponse.json({ error: "请先上传产品图。" }, { status: 400 });
    }
    if (!input.productName?.trim()) {
      return NextResponse.json({ error: "请先填写商品名称。" }, { status: 400 });
    }
    if (!apiKey) {
      return NextResponse.json({ error: "未配置 LLM_API_KEY，无法调用云雾 Nano Banana Pro 生图。" }, { status: 500 });
    }

    const imageUrls = uploadUrl
      ? await Promise.all(productImages.map((image) => uploadReferenceImage(image)))
      : productImages.map((image) => image.dataUrl);
    const prompt = buildNineGridImagePrompt(input);
    const submitResponse = await fetchWithTimeout(`${baseUrl.replace(/\/$/, "")}/images/generations`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        prompt,
        size: input.aspectRatio || "1:1",
        quality: process.env.LLM_NINE_GRID_IMAGE_QUALITY || "2K",
        image_urls: imageUrls
      })
    });

    const submitRaw = await safeJson(submitResponse);
    if (!submitResponse.ok) {
      const message = readError(submitRaw, "九宫格图片任务提交失败。");
      if (shouldFallbackToChatImage(message)) {
        return await generateWithChatCompletions(input, imageUrls, prompt, submitRaw);
      }
      return NextResponse.json({ error: readError(submitRaw, "九宫格图片任务提交失败。"), raw: submitRaw }, { status: 500 });
    }

    const taskId = extractTaskId(submitRaw);
    const task = taskId ? await waitForImageTask(taskId) : submitRaw;
    const resultUrl = extractImageUrl(task) || extractImageUrl(submitRaw);
    if (!resultUrl) {
      return NextResponse.json({ error: "生图任务完成但没有返回图片地址。", taskId, raw: task }, { status: 500 });
    }

    const dataUrl = await fetchImageAsDataUrl(resultUrl);
    return NextResponse.json({
      image: {
        name: `nine-grid-${Date.now()}.png`,
        mimeType: dataUrl.mimeType,
        dataUrl: dataUrl.dataUrl,
        url: resultUrl
      },
      taskId,
      model,
      prompt,
      raw: task
    });
  } catch (error) {
    console.error("[api/nine-grid-image] failed", error);
    const message = formatNineGridError(error);
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

function getInputImages(input: NineGridInput) {
  return (input.productImages?.length ? input.productImages : input.productImage ? [input.productImage] : []).filter((image) => image?.dataUrl).slice(0, 4);
}

async function generateWithChatCompletions(input: NineGridInput, imageUrls: string[], prompt: string, previousRaw: unknown) {
  const response = await fetchWithTimeout(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: chatImageModel,
      temperature: 0.2,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: [
                prompt,
                "",
                "请直接生成一张图片作为最终输出，不要只返回文字说明。",
                "如果接口支持图片输出，请返回图片 URL 或 base64 图片。"
              ].join("\n")
            },
            ...imageUrls.map((imageUrl) => ({
              type: "image_url",
              image_url: { url: imageUrl }
            }))
          ]
        }
      ]
    })
  });

  const raw = await safeJson(response);
  if (!response.ok) {
    return NextResponse.json(
      { error: readError(raw, "云雾 chat/completions 九宫格生图失败。"), raw, previousRaw },
      { status: 500 }
    );
  }

  const image = extractImageFromAny(raw);
  if (!image) {
    return NextResponse.json(
      {
        error: `云雾 ${chatImageModel} 返回成功，但没有返回图片。可能该分组只支持文字/分析，不支持生图。`,
        raw,
        previousRaw
      },
      { status: 500 }
    );
  }

  const dataUrl = image.startsWith("data:")
    ? { dataUrl: image, mimeType: image.match(/^data:([^;]+)/)?.[1] || "image/png" }
    : await fetchImageAsDataUrl(image);

  return NextResponse.json({
    image: {
      name: `nine-grid-${Date.now()}.png`,
      mimeType: dataUrl.mimeType,
      dataUrl: dataUrl.dataUrl,
      url: image.startsWith("data:") ? "" : image
    },
    taskId: "",
    model: chatImageModel,
    prompt,
    raw,
    previousRaw
  });
}

async function uploadReferenceImage(image: ProductImage) {
  const { bytes, mimeType } = dataUrlToBuffer(image.dataUrl, image.mimeType);
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: mimeType }), image.name || "product.webp");
  const response = await fetchWithTimeout(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`
    },
    body: form
  });
  const raw = await safeJson(response);
  if (!response.ok) throw new Error(readError(raw, "参考图上传失败。"));
  const url = extractUploadUrl(raw);
  if (!url) throw new Error("参考图上传成功但没有返回 file_url/download_url。");
  return url;
}

async function waitForImageTask(taskId: string) {
  const taskUrl = `${baseUrl.replace(/\/$/, "")}/tasks/${encodeURIComponent(taskId)}`;
  let lastRaw: unknown = null;
  const startedAt = Date.now();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (Date.now() - startedAt > pollTimeoutMs) break;
    await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 1200 : 2500));
    const response = await fetchWithTimeout(taskUrl, {
      headers: {
        Authorization: `Bearer ${apiKey}`
      }
    }, Math.min(12000, requestTimeoutMs));
    const raw = await safeJson(response);
    lastRaw = raw;
    if (!response.ok) continue;
    const status = extractStatus(raw);
    if (status === "completed" || status === "succeeded") return raw;
    if (status === "failed") throw new Error(readError(raw, "九宫格图片生成失败。"));
  }
  throw new Error(`九宫格图片生成超时。云雾生图任务超过 ${Math.round(pollTimeoutMs / 1000)} 秒仍未返回图片，请重新点击“生成九宫格”。任务ID：${taskId}，最后状态：${JSON.stringify(lastRaw).slice(0, 300)}`);
}

function buildNineGridImagePrompt(input: NineGridInput) {
  const strategy = buildNineGridStrategy(input);
  const imageCount = getInputImages(input).length;
  return [
    "Create a clean 3x3 product storyboard grid with nine equal ratio panels at 4:5 ratio.",
    "Use the uploaded reference image as the base product reference. Keep the same product, packaging design, branding, materials, colors, proportions and overall identity across all nine panels exactly as the reference.",
    imageCount > 1
      ? `There are ${imageCount} product reference images. Treat the first image as the main identity reference and the other images as supplemental angles/details for unseen sides, structure, scale and material.`
      : "There is one product reference image. Infer unseen sides conservatively and keep the product identity stable.",
    "The product must remain clearly recognizable in every frame. The label, logo and proportions must stay exactly the same.",
    "This storyboard is a high-end designer mockup presentation for a commercial product video. The tone is curated, editorial and design-driven, not random lifestyle photography.",
    `Product name: ${input.productName || "product"}.`,
    `Core selling points that must guide the storyboard: ${input.sellingPoints || "premium product, clear materials, ecommerce presentation"}.`,
    "If selling points are provided, each relevant panel must visually support one of them through scene choice, action, detail, props, scale, before-use/after-use implication, comfort, safety, convenience, material quality or problem-solution framing.",
    "Do not ignore the selling points. The 3x3 storyboard is not only aesthetic; it must be designed as a product sales video plan.",
    `Storyboard strategy: ${strategy.summary}`,
    `Human usage policy: ${strategy.humanPolicy}`,
    ...strategy.frames.map((frame, index) => `FRAME ${index + 1}: ${frame}`),
    "CAMERA AND STYLE: Ultra high-quality studio imagery with real camera look. Different camera angles and framings across frames. Controlled depth of field, precise lighting, accurate materials and reflections. Lighting logic, color palette, mood and visual language must remain consistent across all nine panels.",
    "OUTPUT: One single clean 3x3 grid image. No borders, no text, no captions, no watermark. Do not output nine separate images."
  ].join("\n");
}

function buildNineGridStrategy(input: NineGridInput) {
  const text = `${input.productName || ""} ${input.sellingPoints || ""}`.toLowerCase();
  const needsHumanUse = /婴儿|宝宝|儿童|母婴|穿|戴|床|睡|防摔|蚊帐|座椅|背包|鞋|服|衣|包|杯|水壶|厨房|护肤|美妆|清洁|工具|支架|车载|使用|体验|安装|操作|收纳|家用|户外|运动|宠物/.test(text);
  const babyOrPrivacySensitive = /婴儿|宝宝|儿童|母婴|孩子|小孩|新生儿|幼儿/.test(text);
  const wearable = /穿|戴|鞋|服|衣|包|背包|帽|手套|眼镜|首饰|项链|手表/.test(text);
  const homeUse = /床|睡|蚊帐|防摔|家用|厨房|收纳|清洁|桌面|卧室|客厅|浴室/.test(text);
  const vehicleOrTool = /车载|支架|安装|工具|充电|磁吸|固定|底座/.test(text);

  if (needsHumanUse) {
    const actor = babyOrPrivacySensitive
      ? "Use only adult hands, caregiver hands, back-view or cropped body parts. Do not show children's faces or identifiable real people."
      : "Use hands, cropped body, back-view or a generic non-identifiable model only when it helps demonstrate scale and usage. Avoid clear real faces.";
    const context = homeUse
      ? "warm home interior, bedroom, tabletop or living-room usage scene"
      : wearable
        ? "clean fitting, wearing, carrying or daily-use scene"
        : vehicleOrTool
          ? "installation, hand operation, desk or car-interior usage scene"
          : "natural usage scene that matches the product category";
    return {
      summary: `Experience-led storyboard. The grid must mix product beauty shots with real usage demonstration in a ${context}.`,
      humanPolicy: actor,
      frames: [
        "Front-facing hero shot of the product in a clean studio setup, clearly showing the full product identity.",
        "Close-up of the most important functional detail, material, label, texture, joint, opening, button, edge or safety feature.",
        `Product placed in its natural usage context: ${context}. The product remains the main subject.`,
        `Hands or cropped body demonstrate the first key usage action. ${actor}`,
        "Step-by-step interaction or installation moment, showing how the product solves the main problem. Keep the action simple and readable.",
        "Side angle or semi-wide scene showing scale, fit, placement, comfort, stability or storage in real use.",
        "Extreme close-up of the strongest selling point while a hand or prop gives scale, without showing identifiable faces.",
        "Premium editorial usage shot: product in action, clean props, controlled styling, visually striking but realistic.",
        "Wide closing composition showing the product after use or ready for use, with a polished ecommerce hero-video ending."
      ]
    };
  }

  return {
    summary: "Product-led storyboard. The grid emphasizes premium product identity, material, packaging, structure and commercial presentation.",
    humanPolicy: "No human is required. If scale is needed, only minimal hands or props are allowed, no identifiable faces.",
    frames: [
      "Front-facing hero shot of the product in a clean studio setup. Neutral background, balanced composition, calm and confident presentation.",
      "Close-up shot with the focus centered on the middle of the product. Focus on surface texture, materials, label, print details or functional details.",
      "Show the product placed in an environment that naturally fits the product category. Studio setting inspired by the product design elements and colors.",
      "Product shown in minimal use or interaction on a neutral studio background. Hands or props are optional and restrained. Do not show a visible face.",
      "Isometric composition showing the product arranged in a precise geometric order from the top isometric angle, evenly spaced, clean and structured.",
      "Product levitating slightly tilted on a neutral background that matches the reference image color palette. Floating position is intentional and premium.",
      "Extreme close-up focusing on a specific detail of the label, edge, texture, material behavior or key selling point.",
      "Product in an unexpected yet aesthetically strong setting that feels bold, editorial and visually striking, while preserving real product identity.",
      "Wide composition showing the product in a refined designer setup. Clean props, controlled styling, cohesive with the rest of the series."
    ]
  };
}

function dataUrlToBuffer(dataUrl: string, fallbackMimeType?: string) {
  const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  if (!match) throw new Error("图片格式无效，请重新上传。");
  return {
    mimeType: match[1] || fallbackMimeType || "image/png",
    bytes: Buffer.from(match[2], "base64")
  };
}

function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = requestTimeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
}

function formatNineGridError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error || "");
  if (/aborted|timeout|timed out|fetch failed|ECONNRESET|TLS connection|socket disconnected/i.test(message)) {
    return "九宫格生图接口连接云雾超时或断开。请重新点击“生成九宫格”；如果连续失败，说明云雾当前生图通道不稳定或该模型分组暂时不可用。";
  }
  return message || "九宫格图片生成失败。";
}

async function fetchImageAsDataUrl(url: string) {
  const response = await fetchWithTimeout(url, {}, requestTimeoutMs);
  if (!response.ok) throw new Error(`读取九宫格图片失败：${response.status}`);
  const mimeType = response.headers.get("content-type")?.split(";")[0] || "image/png";
  const buffer = Buffer.from(await response.arrayBuffer());
  return {
    mimeType,
    dataUrl: `data:${mimeType};base64,${buffer.toString("base64")}`
  };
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

function extractTaskId(raw: unknown) {
  if (!isRecord(raw)) return "";
  return String(raw.id || raw.task_id || raw.taskId || raw.data?.id || raw.data?.task_id || raw.data?.taskId || "");
}

function extractStatus(raw: unknown) {
  if (!isRecord(raw)) return "";
  return String(raw.status || raw.data?.status || "");
}

function extractImageUrl(raw: unknown): string {
  if (!isRecord(raw)) return "";
  const direct = raw.url || raw.image_url || raw.output_url || raw.data?.url || raw.data?.image_url || raw.data?.output_url;
  if (typeof direct === "string") return direct;
  const results = raw.results || raw.data?.results || raw.output || raw.data?.output;
  if (Array.isArray(results)) {
    const item = results.find((value) => typeof value === "string") || results.find(isRecord);
    if (typeof item === "string") return item;
    if (isRecord(item)) return String(item.url || item.image_url || item.output_url || "");
  }
  return "";
}

function extractImageFromAny(raw: unknown): string {
  if (typeof raw === "string") {
    const markdownImage = raw.match(/!\[[^\]]*]\((data:image\/[^)]+|https?:\/\/[^)]+)\)/i);
    if (markdownImage?.[1]) return markdownImage[1];
    if (raw.startsWith("data:image/") || /^https?:\/\/.+\.(png|jpg|jpeg|webp)(\?|$)/i.test(raw)) return raw;
    const parsed = parseJsonLikeString(raw);
    if (parsed) return extractImageFromAny(parsed);
    return "";
  }
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const found = extractImageFromAny(item);
      if (found) return found;
    }
    return "";
  }
  if (!isRecord(raw)) return "";

  for (const key of ["url", "image_url", "imageUrl", "b64_json", "base64", "dataUrl", "data_url"]) {
    const value = raw[key];
    if (typeof value === "string") {
      if (key === "b64_json" || key === "base64") return `data:image/png;base64,${value}`;
      const found = extractImageFromAny(value);
      if (found) return found;
    }
  }

  if (typeof raw.type === "string" && /image/i.test(raw.type) && typeof raw.payload === "string") {
    const found = extractImageFromAny(raw.payload);
    if (found) return found;
  }

  for (const key of ["data", "output", "outputs", "result", "results", "choices", "message", "content"]) {
    const found = extractImageFromAny(raw[key]);
    if (found) return found;
  }

  return "";
}

function parseJsonLikeString(text: string) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1] || text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  if (!candidate || !candidate.trim().startsWith("{")) return null;
  try {
    return JSON.parse(candidate);
  } catch {
    return null;
  }
}

function extractUploadUrl(raw: unknown) {
  if (!isRecord(raw)) return "";
  const data = isRecord(raw.data) ? raw.data : raw;
  return String(data.file_url || data.download_url || data.url || "");
}

function readError(raw: unknown, fallback: string) {
  if (!isRecord(raw)) return fallback;
  const error = raw.error;
  if (isRecord(error) && typeof error.message === "string") return error.message;
  if (typeof raw.message === "string") return raw.message;
  if (typeof raw.msg === "string") return raw.msg;
  if (typeof raw.text === "string") return raw.text;
  return fallback;
}

function shouldFallbackToChatImage(message: string) {
  return /not supported model|unsupported model|model.*not.*support|不支持.*模型|模型.*不支持/i.test(message);
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === "object" && value !== null;
}
