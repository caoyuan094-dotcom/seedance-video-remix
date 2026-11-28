import { videoPayload, upstream } from "./grsai-core.mjs";
import { fetch as undiciFetch, ProxyAgent, type RequestInit as UndiciRequestInit } from "undici";
import sharp from "sharp";

export type ProductImage = {
  name: string;
  mimeType: string;
  dataUrl: string;
};

export type GenerateVideoInput = {
  workflow?: "remix" | "image-to-video";
  videoProvider?: VideoProvider;
  referenceMode: "url" | "upload";
  referenceVideoUrl?: string;
  referenceVideo?: {
    name: string;
    mimeType: string;
    dataUrl: string;
    keyframes?: ProductImage[];
  };
  referenceVideos?: Array<{
    name: string;
    mimeType: string;
    dataUrl?: string;
    keyframes?: ProductImage[];
  }>;
  referenceSegment?: {
    index: number;
    startSeconds: number;
    endSeconds: number;
  };
  referenceSegments?: Array<{
    index: number;
    startSeconds: number;
    endSeconds: number;
  }>;
  productImages: ProductImage[];
  imagePrompts?: Array<{
    name?: string;
    prompt: string;
  }>;
  productName: string;
  sellingPoints: string;
  remixPrompt?: string;
  audience: string;
  aspectRatio: "9:16" | "1:1" | "16:9";
  duration: number;
  style: string;
  structure?: string;
  presenterMode?: string;
  language: "zh" | "en";
};

export type VideoProvider = "moyu" | "apimart" | "grsai-h3" | "grsai-wan";

export type SeedanceSubmitResult = {
  taskId: string;
  provider: string;
  raw: unknown;
};

export type SeedanceStatusResult = {
  status: "queued" | "running" | "succeeded" | "failed" | "unknown";
  progress?: number;
  videoUrl?: string;
  error?: string;
  raw: unknown;
};

const defaultFetchTimeoutMs = Number(process.env.VIDEO_API_TIMEOUT_MS || 30000);
const statusFetchTimeoutMs = Number(process.env.VIDEO_STATUS_TIMEOUT_MS || 12000);

type ProviderConfig = {
  key: VideoProvider;
  label: string;
  apiKey: string;
  submitUrl: string;
  pollBase: string;
  model: string;
};

const providerConfigs: Record<VideoProvider, ProviderConfig> = {
  "grsai-h3": {key:"grsai-h3",label:"GrsAI MiniMax H3",apiKey:process.env.GRSAI_API_KEY||"",submitUrl:(process.env.GRSAI_BASE_URL||"https://grsaiapi.com")+"/v1/api/generate",pollBase:(process.env.GRSAI_BASE_URL||"https://grsaiapi.com")+"/v1/api/result",model:"minimax-h3"},
  "grsai-wan": {key:"grsai-wan",label:"GrsAI Wan-3.0",apiKey:process.env.GRSAI_API_KEY||"",submitUrl:(process.env.GRSAI_BASE_URL||"https://grsaiapi.com")+"/v1/api/generate",pollBase:(process.env.GRSAI_BASE_URL||"https://grsaiapi.com")+"/v1/api/result",model:"wan-3.0"},
  moyu: {
    key: "moyu",
    label: "魔芋 Seedance",
    apiKey: process.env.MOYU_API_KEY || process.env.LLM_VIDEO_API_KEY || process.env.LLM_API_KEY || "",
    submitUrl: process.env.MOYU_VIDEO_SUBMIT_URL || process.env.LLM_VIDEO_SUBMIT_URL || "https://www.moyu.info/v1/video/generations",
    pollBase: process.env.MOYU_VIDEO_POLL_BASE || process.env.LLM_VIDEO_POLL_BASE || "https://www.moyu.info/v1/videos",
    model: process.env.MOYU_VIDEO_MODEL || process.env.LLM_VIDEO_MODEL || "doubao-seedance-2-0-260128"
  },
  apimart: {
    key: "apimart",
    label: "Apimart Seedance 2.0",
    apiKey: process.env.APIMART_VIDEO_API_KEY || "",
    submitUrl: process.env.APIMART_VIDEO_SUBMIT_URL || "https://api.apimart.ai/v1/videos/generations",
    pollBase: process.env.APIMART_VIDEO_POLL_BASE || "https://api.apimart.ai/v1/videos",
    model: process.env.APIMART_VIDEO_MODEL || "doubao-seedance-2.0"
  }
};

const defaultProvider: VideoProvider = (process.env.DEFAULT_VIDEO_PROVIDER as VideoProvider) || "grsai-h3";
const videoApiProxy = process.env.VIDEO_API_PROXY || process.env.HTTPS_PROXY || process.env.HTTP_PROXY || process.env.ALL_PROXY || "";
const proxyAgent = videoApiProxy ? new ProxyAgent(videoApiProxy) : undefined;

export function getSeedanceConfigState() {
  const providers = Object.values(providerConfigs).filter(c=>c.key.startsWith("grsai")).map((config) => ({
    key: config.key,
    label: config.label,
    configured: Boolean(config.apiKey && config.submitUrl && config.pollBase),
    model: config.model
  }));
  const selected = getProviderConfig(defaultProvider);
  return {
    configured: providers.some((provider) => provider.configured),
    baseUrl: selected.submitUrl,
    model: selected.model,
    provider: selected.key,
    providers
  };
}

export async function submitSeedanceTask(input: GenerateVideoInput): Promise<SeedanceSubmitResult> {
  const provider = getProviderConfig(input.videoProvider);
  assertConfigured(provider);
  if(provider.key.startsWith("grsai")) {
    const payload=videoPayload({model:provider.model,prompt:buildPrompt(input,input.productImages.length)+(input.style==="九宫格生视频"?"\n若最后一张图为3×3九宫格，则仅作为分镜顺序和构图参考，依次将面板拍成全屏视频；禁止直接输出九宫格拼图或同时展示多个面板。其余图片为产品外观参考。":""),ratio:input.aspectRatio,resolution:"480p",duration:input.duration,images:input.productImages.map(i=>i.dataUrl)});
    const raw=await upstream({key:provider.apiKey,base:process.env.GRSAI_BASE_URL||"https://grsaiapi.com"},"/v1/api/generate",payload);
    if(!raw.id)throw Error("GrsAI 未返回任务ID，请核对后台，勿盲目重试");
    return {taskId:raw.id,provider:provider.key,raw};
  }

  const referenceFrames =
    input.referenceMode === "upload"
      ? (input.referenceVideos?.length ? input.referenceVideos : input.referenceVideo ? [input.referenceVideo] : []).flatMap((video) => video.keyframes || [])
      : [];
  const selectedReferenceFrames = referenceFrames.filter(Boolean).slice(0, 0);
  const selectedProductImages = input.productImages.filter(Boolean).slice(0, input.workflow === "image-to-video" ? 6 : 9);
  const body = provider.key === "apimart" ? await buildApimartBody(provider, input, selectedProductImages) : buildMoyuBody(provider, input, selectedProductImages);
  let response = await providerFetch(provider.submitUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${provider.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  let raw = await safeJson(response);
  if (!response.ok && provider.key === "apimart" && shouldRetryWithoutDuration(raw)) {
    const retryBody = { ...(body as Record<string, unknown>) };
    delete retryBody.duration;
    response = await providerFetch(provider.submitUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(retryBody)
    });
    raw = await safeJson(response);
  }

  if (!response.ok) {
    throw new Error(readProviderError(raw, `${provider.label} 视频任务提交失败：${response.status}`));
  }

  return {
    taskId: extractTaskId(raw),
    provider: provider.key,
    raw
  };
}

export async function getSeedanceTaskStatus(taskId: string, videoProvider?: VideoProvider): Promise<SeedanceStatusResult> {
  const provider = getProviderConfig(videoProvider);
  assertConfigured(provider);

  if(provider.key.startsWith("grsai")) {
    const raw=await upstream({key:provider.apiKey,base:process.env.GRSAI_BASE_URL||"https://grsaiapi.com"},"/v1/api/result?id="+encodeURIComponent(taskId));
    const statuses:Record<string,SeedanceStatusResult["status"]>={pending:"queued",queued:"queued",running:"running",processing:"running",succeeded:"succeeded",failed:"failed"};
    return {status:statuses[raw.status]||"unknown",progress:raw.status==="succeeded"?100:undefined,videoUrl:raw.results?.[0]?.url,error:typeof raw.error==="string"?raw.error:undefined,raw};
  }
  const candidates = buildStatusCandidates(provider, taskId);
  let lastError = "";

  for (const url of candidates) {
    try {
      const response = await providerFetch(url, {
        headers: {
          Authorization: `Bearer ${provider.apiKey}`
        }
      }, statusFetchTimeoutMs);

      const raw = await safeJson(response);
      if (!response.ok) {
        lastError = readProviderError(raw, `${response.status} on ${url}`);
        continue;
      }

      return {
        status: normalizeStatus(raw),
        progress: extractProgress(raw),
        videoUrl: extractVideoUrl(raw),
        error: extractError(raw),
        raw
      };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
  }

  throw new Error(`${provider.label} 视频状态查询失败：${lastError}`);
}

function buildMoyuBody(provider: ProviderConfig, input: GenerateVideoInput, selectedProductImages: ProductImage[]) {
  const duration = normalizeSeedanceDuration(input.duration);
  const content: Array<Record<string, unknown>> = [
    {
      type: "text",
      text: buildPrompt(input, selectedProductImages.length)
    }
  ];

  for (const image of selectedProductImages) {
    content.push({
      type: "image_url",
      image_url: { url: image.dataUrl },
      role: "reference_image"
    });
  }

  return {
    model: provider.model,
    prompt: `严格复刻参考视频结构 - ${input.productName || "未命名商品"}`,
    metadata: {
      content,
      duration,
      resolution: "720p",
      ratio: input.aspectRatio,
      generate_audio: true
    }
  };
}

async function buildApimartBody(provider: ProviderConfig, input: GenerateVideoInput, selectedProductImages: ProductImage[]) {
  const imageUrls = [];
  for (const image of selectedProductImages) {
    imageUrls.push(await uploadApimartImage(provider, image));
  }

  const duration = normalizeSeedanceDuration(input.duration);
  return {
    model: provider.model,
    prompt: truncatePrompt(buildPrompt(input, imageUrls.length), 3800),
    resolution: "720p",
    size: input.aspectRatio,
    duration,
    generate_audio: true,
    image_urls: imageUrls
  };
}

function normalizeSeedanceDuration(duration?: number) {
  const value = Math.round(Number(duration || 5));
  if (value <= 5) return 5;
  if (value <= 10) return 10;
  return 15;
}

async function uploadApimartImage(provider: ProviderConfig, image: ProductImage) {
  const uploadUrl = provider.submitUrl.replace(/\/videos\/generations\/?$/, "/uploads/images");
  const { bytes, mimeType } = await prepareUploadImage(image.dataUrl, image.mimeType);
  const boundary = `----seedance-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const body = buildMultipartBody(boundary, "file", normalizeUploadFileName(image.name), mimeType, bytes);

  const response = await providerFetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${provider.apiKey}`,
      "Content-Type": `multipart/form-data; boundary=${boundary}`
    },
    body
  });

  const raw = await safeJson(response);
  if (!response.ok) {
    throw new Error(readProviderError(raw, `${provider.label} 图片上传失败：${response.status}`));
  }

  const url = getString(raw, ["url"]) || getString(raw, ["data", "url"]);
  if (!url) {
    throw new Error(`${provider.label} 图片上传成功但没有返回图片 URL。`);
  }
  return url;
}

async function prepareUploadImage(dataUrl: string, fallbackMimeType: string) {
  const { bytes, mimeType } = dataUrlToBytes(dataUrl, fallbackMimeType);
  try {
    const output = await sharp(bytes, { failOn: "none" })
      .rotate()
      .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    return { bytes: output, mimeType: "image/jpeg" };
  } catch {
    return { bytes, mimeType };
  }
}

function normalizeUploadFileName(name?: string) {
  const baseName = (name || "product").replace(/\.[a-z0-9]+$/i, "").replace(/"/g, "");
  return `${baseName || "product"}.jpg`;
}

function buildMultipartBody(boundary: string, fieldName: string, fileName: string, mimeType: string, bytes: Buffer) {
  return Buffer.concat([
    Buffer.from(`--${boundary}\r\n`),
    Buffer.from(`Content-Disposition: form-data; name="${fieldName}"; filename="${fileName.replace(/"/g, "")}"\r\n`),
    Buffer.from(`Content-Type: ${mimeType}\r\n\r\n`),
    bytes,
    Buffer.from(`\r\n--${boundary}--\r\n`)
  ]);
}

function providerFetch(url: string, init: UndiciRequestInit = {}, timeoutMs = defaultFetchTimeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return undiciFetch(url, proxyAgent ? { ...init, signal: controller.signal, dispatcher: proxyAgent } : { ...init, signal: controller.signal })
    .finally(() => clearTimeout(timer));
}

function dataUrlToBytes(dataUrl: string, fallbackMimeType: string) {
  const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  if (!match) {
    throw new Error("图片格式不是有效的 data URL。");
  }
  return {
    mimeType: match[1] || fallbackMimeType || "image/png",
    bytes: Buffer.from(match[2], "base64")
  };
}

function truncatePrompt(prompt: string, maxLength: number) {
  return prompt.length > maxLength ? `${prompt.slice(0, maxLength - 30)}\n请严格按以上分镜生成。` : prompt;
}

function shouldRetryWithoutDuration(raw: unknown) {
  const message = readProviderError(raw, "");
  return /duration/i.test(message) && /InvalidParameter|无效|not valid|invalid/i.test(message);
}

function getProviderConfig(provider?: VideoProvider) {
  const selected=provider || defaultProvider;
  if(!selected.startsWith("grsai"))return providerConfigs["grsai-h3"];
  return providerConfigs[selected] || providerConfigs["grsai-h3"];
}

function assertConfigured(provider: ProviderConfig) {
  if (!provider.apiKey) {
    throw new Error(`${provider.label} API 未配置。请在 .env.local 填写对应的视频 API Key。`);
  }
}

function buildStatusCandidates(provider: ProviderConfig, taskId: string) {
  const submitBase = provider.submitUrl.replace(/\/$/, "");
  const pollBase = provider.pollBase.replace(/\/$/, "");
  const candidates =
    provider.key === "apimart"
      ? [`https://api.apimart.ai/v1/tasks/${taskId}?language=zh`, `${submitBase.replace(/\/videos\/generations$/, "/tasks")}/${taskId}?language=zh`]
      : [
          `${pollBase}/${taskId}`,
          `${pollBase}/generations/${taskId}`,
          `${submitBase}/${taskId}`,
          `${submitBase.replace(/\/generations$/, "")}/${taskId}`,
          `${submitBase.replace(/\/videos\/generations$/, "/videos")}/${taskId}`
        ];
  return Array.from(
    new Set([
      ...candidates
    ])
  );
}

function buildPrompt(input: GenerateVideoInput, productImageCount = 0) {
  if (input.workflow === "image-to-video") {
    return buildImageToVideoPrompt(input, productImageCount);
  }
  const shotPlan = buildShotPlan(input);
  const segments =
    input.referenceSegments?.length
      ? input.referenceSegments.map((segment) => `第 ${segment.index} 段 ${segment.startSeconds.toFixed(1)}-${segment.endSeconds.toFixed(1)} 秒`).join("；")
      : "";
  const reference =
    input.referenceMode === "url"
      ? `参考视频链接：${input.referenceVideoUrl || "未提供"}`
      : [
          `参考视频片段数量：${input.referenceVideos?.length || (input.referenceVideo ? 1 : 0)} 段`,
          segments ? `片段范围：${segments}` : ""
        ]
          .filter(Boolean)
          .join("；");

  return [
    "请生成一个新的电商商品短视频。最高优先级是严格复刻反推分镜里的视频结构、镜头顺序、节奏、构图和字幕位置，不要自由创作成另一条视频。",
    input.remixPrompt ? `最终复刻提示词：\n${input.remixPrompt}` : "",
    reference,
    `商品名称：${input.productName || "未命名商品"}`,
    `商品卖点：${input.sellingPoints || "根据商品图片提炼"}。这些卖点只能作为字幕、口播、细节特写或结尾行动提示嵌入，不允许改变反推分镜的结构。`,
    `目标人群：${input.audience || "电商用户"}`,
    `画幅：${input.aspectRatio}`,
    `时长：${input.duration} 秒`,
    `风格：${input.style}`,
    `原视频结构：${input.structure || "按反推分镜执行"}`,
    `讲解方式：${describePresenterMode(input.presenterMode || "旁白口播")}`,
    `语言：${input.language === "zh" ? "中文" : "英文"}`,
    "如果参考视频是讲解开场，只复刻讲解结构、节奏和镜头组织，不复刻参考真人的脸、声音、身份、服装细节或可识别特征。",
    `输入图片说明：本次只上传 ${productImageCount} 张新商品图。参考视频只用于本地拆解和反推提示词，不作为图片上传给模型。`,
    "根据所选视频片段反推得到的复刻提示词：",
    shotPlan,
    "强复刻要求：",
    "1. 以反推分镜为主，卖点为辅。卖点和分镜冲突时，必须保留分镜结构，只把卖点压缩成字幕/口播/细节展示。",
    "2. 优先按我选择的参考片段顺序生成，多段参考时按第 1 段、第 2 段、第 3 段的节奏连续复刻。",
    "3. 逐镜头参考：画面主体位置、构图比例、远近景、场景环境、字幕位置、镜头推进方式都尽量保持一致。",
    "4. 只替换商品主体：用我上传的新商品替换参考画面里的原商品或主体，不要改变原视频的表达套路。",
    "5. 视频主角必须是我上传的商品图，保持商品真实外观、颜色、材质和结构。",
    "6. 不要照搬参考视频中的品牌、人物或可识别隐私信息。"
  ].join("\n");
}

function buildImageToVideoPrompt(input: GenerateVideoInput, productImageCount = 0) {
  const modelDuration = normalizeSeedanceDuration(input.duration);
  const prompts = input.imagePrompts?.length
    ? input.imagePrompts
    : input.productImages.map((image, index) => ({
        name: image.name,
        prompt: `第 ${index + 1} 张图生成 5 秒产品展示片段，做轻微推进或横移，保持商品真实外观。`
      }));
  const shotPlan = prompts
    .slice(0, 6)
    .map((item, index) =>
      [
        `镜头 ${index + 1}：第 ${index * 5}-${(index + 1) * 5} 秒，使用第 ${index + 1} 张产品图${item.name ? `（${item.name}）` : ""}。`,
        item.prompt || "做轻微产品运镜，保持主体真实、清晰、稳定。"
      ].join("\n")
    )
    .join("\n\n");

  return [
    input.style === "九宫格生视频"
      ? "请生成一个九宫格分镜参考下的产品视频。只上传原始产品图给模型，九宫格分镜信息只存在于提示词中，用来约束镜头结构和运镜。"
      : "请生成一个产品图生视频，不需要参考视频。",
    input.remixPrompt ? `最终生成提示词：\n${input.remixPrompt}` : "",
    `商品名称：${input.productName || "上传的产品"}`,
    `商品卖点：${input.sellingPoints || "根据商品图片提炼，并用简短字幕或旁白表达"}`,
    `上传产品图数量：${productImageCount} 张`,
    `画幅：${input.aspectRatio}`,
    `期望总时长：${input.duration} 秒。当前模型单次生成时长按接口限制提交为 ${modelDuration} 秒；请在这 ${modelDuration} 秒内按上传图片顺序串联展示。`,
    `语言：${input.language === "zh" ? "中文" : "英文"}`,
    "每张图片只做微小运镜或简单产品展示动作，例如轻微推进、轻微横移、细节放大、慢速拉远、柔和景深变化。",
    "不要让商品变形，不要改变商品颜色、材质、结构、比例和关键细节。",
    "逐图分镜：",
    shotPlan,
    "强约束：视频主角始终是上传的产品图；片段之间用干净转场连接；不出现真人正脸、儿童、隐私信息、无关品牌或与产品不相关的场景。"
  ]
    .filter(Boolean)
    .join("\n");
}

function buildShotPlan(input: GenerateVideoInput) {
  const segments = input.referenceSegments || [];
  if (!segments.length) {
    return [
      "参考视频为链接或未拆分片段，请根据参考链接描述和商品图生成同类电商短视频。",
      `商品卖点需要自然嵌入：${input.sellingPoints || "根据商品图片提炼"}`
    ].join("\n");
  }

  return segments
    .map((segment, index) => {
      const duration = Math.max(1, Math.round(segment.endSeconds - segment.startSeconds));
      return [
        `片段 ${index + 1}：约 ${duration} 秒，参考原视频第 ${segment.index} 段。`,
        input.structure?.includes("口播")
          ? `反推得到的镜头提示：该段必须先是讲解开场，先讲问题或痛点；${describePresenterMode(input.presenterMode || "旁白口播")}；然后自然过渡到商品展示、细节特写、使用场景和结尾行动提示。`
          : "反推得到的镜头提示：先用接近原片的开场钩子切入；保持原片的快节奏镜头切换；按原片顺序安排近景、细节、使用场景、卖点字幕和结尾行动提示。",
        "复刻目标：保持该片段的镜头顺序、开场节奏、主体入镜方式、画面构图、字幕/卖点出现位置，但画面主体换成新商品。",
        `商品替换：将该片段中的原主体替换为「${input.productName || "我的商品"}」。`,
        `卖点植入：${input.sellingPoints || "根据商品图片提炼 2-3 个卖点"}。卖点只能嵌入到该片段原有镜头节奏里，不能替换掉原片段结构。`
      ].join("\n");
    })
    .join("\n\n");
}

function describePresenterMode(mode: string) {
  if (mode.includes("AI")) {
    return "可以生成全新虚构 AI 模特出镜讲解，模特必须是原创通用人物，不得像参考视频真人，不得复刻真实人脸、声音、身份、品牌或隐私信息";
  }
  if (mode.includes("手部")) {
    return "不露脸手部讲解，用手部操作、产品细节、桌面演示和使用场景承接口播";
  }
  if (mode.includes("字幕")) {
    return "只做字幕讲解，不出现讲解人物，用产品镜头、字幕和场景切换承接信息";
  }
  return "旁白口播加字幕讲解，不出现真人正脸，用产品、手部、不露脸场景、桌面演示或使用场景承接讲解";
}

async function safeJson(response: { text: () => Promise<string> }): Promise<unknown> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { text };
  }
}

function readProviderError(raw: unknown, fallback: string) {
  if (isRecord(raw)) {
    const error = raw.error;
    const message =
      (isRecord(error) && typeof error.message === "string" ? error.message : "") ||
      (typeof raw.message === "string" ? raw.message : "") ||
      (typeof raw.text === "string" ? raw.text : "");
    const code = isRecord(error) && typeof error.code === "string" ? error.code : "";
    const readable = explainProviderError(code, message);
    if (readable) return readable;
    if (message) return message;
    if (typeof raw.text === "string") return raw.text;
  }
  return fallback;
}

function explainProviderError(code: string, message: string) {
  const combined = `${code} ${message}`;
  if (/ECONNRESET|fetch failed|TLS connection|socket disconnected|This operation was aborted|aborted|timeout/i.test(combined)) {
    return "连接 Apimart/Seedance 上游失败或超时。通常是上游网络抖动、代理不稳定、图片上传连接被断开。请直接重试一次；如果连续失败，先换供应商或稍后再试。";
  }
  if (combined.includes("InputImageSensitiveContentDetected") || combined.includes("real person") || combined.includes("PrivacyInformation")) {
    return [
      "魔芋/豆包拒绝了这次生成：上传的参考图或商品图里可能包含真人、人脸、买家秀、儿童、模特或其他隐私信息。",
      "处理办法：请换成纯商品图、去掉真人出镜的图片，或先裁剪/打码/抠掉人物后再上传。"
    ].join("\n");
  }
  return "";
}

function extractTaskId(raw: unknown) {
  if (!isRecord(raw)) return "unknown";
  const candidates = [
    raw.id,
    raw.task_id,
    raw.taskId,
    isRecord(raw.data) ? raw.data.id : undefined,
    Array.isArray(raw.data) && isRecord(raw.data[0]) ? raw.data[0].task_id : undefined,
    Array.isArray(raw.data) && isRecord(raw.data[0]) ? raw.data[0].id : undefined,
    isRecord(raw.output) ? raw.output.task_id : undefined,
    isRecord(raw.data) ? raw.data.task_id : undefined,
    isRecord(raw.data) && isRecord(raw.data.data) ? raw.data.data.task_id : undefined
  ];
  return candidates.find((value): value is string => typeof value === "string" && value.length > 0) || "unknown";
}

function normalizeStatus(raw: unknown): SeedanceStatusResult["status"] {
  const value =
    getString(raw, ["status"]) ||
    getString(raw, ["output", "task_status"]) ||
    getString(raw, ["task_status"]) ||
    getString(raw, ["data", "status"]) ||
    getString(raw, ["data", "data", "status"]) ||
    "";
  const normalized = value.toLowerCase();
  if (["queued", "pending", "created"].includes(normalized)) return "queued";
  if (["running", "processing", "in_progress"].includes(normalized)) return "running";
  if (["succeeded", "success", "completed", "finished", "done"].includes(normalized)) return "succeeded";
  if (["failed", "error", "cancelled", "canceled", "rejected"].includes(normalized)) return "failed";
  return "unknown";
}

function extractProgress(raw: unknown) {
  const value =
    getNumber(raw, ["progress"]) ||
    getNumber(raw, ["data", "progress"]) ||
    getNumber(raw, ["data", "data", "progress"]);
  return typeof value === "number" ? value : undefined;
}

function extractVideoUrl(raw: unknown) {
  return (
    getString(raw, ["video_url"]) ||
    getString(raw, ["url"]) ||
    getString(raw, ["content", "video_url"]) ||
    getString(raw, ["output", "video_url"]) ||
    getString(raw, ["output", "url"]) ||
    getString(raw, ["output", "results", "0", "url"]) ||
    getString(raw, ["output", "results", "0", "video_url"]) ||
    getString(raw, ["data", "data", "content", "video_url"]) ||
    getString(raw, ["data", "data", "video_url"]) ||
    getString(raw, ["data", "result", "videos", "0", "url"]) ||
    getString(raw, ["data", "result", "videos", "0", "url", "0"]) ||
    getString(raw, ["data", "data", "result", "videos", "0", "url"]) ||
    getString(raw, ["data", "data", "result", "videos", "0", "url", "0"]) ||
    getString(raw, ["data", "content", "video_url"]) ||
    getString(raw, ["data", "output", "video_url"]) ||
    getString(raw, ["data", "video_url"]) ||
    getString(raw, ["metadata", "url"])
  );
}

function extractError(raw: unknown) {
  return (
    getString(raw, ["error", "message"]) ||
    getString(raw, ["data", "error", "message"]) ||
    getString(raw, ["data", "data", "error", "message"]) ||
    getString(raw, ["message"]) ||
    getString(raw, ["output", "message"])
  );
}

function getNumber(value: unknown, path: string[]) {
  let current: unknown = value;
  for (const key of path) {
    if (Array.isArray(current) && /^\d+$/.test(key)) {
      current = current[Number(key)];
      continue;
    }
    if (!isRecord(current)) return undefined;
    current = current[key];
  }
  return typeof current === "number" ? current : undefined;
}

function getString(value: unknown, path: string[]) {
  let current: unknown = value;
  for (const key of path) {
    if (Array.isArray(current) && /^\d+$/.test(key)) {
      current = current[Number(key)];
      continue;
    }
    if (!isRecord(current)) return undefined;
    current = current[key];
  }
  return typeof current === "string" ? current : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
