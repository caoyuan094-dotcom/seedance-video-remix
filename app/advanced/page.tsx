"use client";

import { ChangeEvent, Dispatch, SetStateAction, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  Captions,
  Check,
  Clapperboard,
  Copy,
  FileVideo,
  Film,
  ImagePlus,
  Link2,
  LoaderCircle,
  Play,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload
} from "lucide-react";

type ReferenceMode = "url" | "upload";
type WorkflowMode = "home" | "remix" | "image-video" | "nine-grid" | "frame-link";
type RuntimeMode = "local" | "vercel";
type ImageAsset = {
  name: string;
  mimeType: string;
  dataUrl: string;
};
type ProductMotionImage = ImageAsset & {
  prompt: string;
};
type VideoAsset = ImageAsset;
type VideoSegment = VideoAsset & {
  startSeconds: number;
  endSeconds: number;
  keyframes?: ImageAsset[];
};

type TaskState = {
  taskId?: string;
  status?: string;
  progress?: number;
  videoUrl?: string;
  error?: string;
  provider?: string;
  raw?: unknown;
  sameProgressCount?: number;
  lastProgress?: number;
};
type ProductVideoSegmentTask = TaskState & {
  index: number;
  imageName: string;
  prompt: string;
};

const styles = ["爆款短视频", "真实测评", "高级产品大片", "母婴电商", "TikTok UGC", "小红书种草"];
const structures = ["旁白口播讲解开场", "不露脸手部讲解", "纯产品展示", "场景使用演示", "测评对比"];
const presenterModes = ["旁白口播", "AI 虚拟模特讲解", "不露脸手部讲解", "只做字幕讲解"];
const videoProviders = [
  { value: "grsai-h3", label: "GrsAI MiniMax H3" },
  { value: "grsai-wan", label: "GrsAI Wan-3.0" }
];

const fadeUp = {
  initial: { opacity: 1, y: 0 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const }
};

export default function Home() {
  const [mode, setMode] = useState<WorkflowMode>("home");
  const [runtimeMode, setRuntimeMode] = useState<RuntimeMode>("vercel");
  const [activeStep, setActiveStep] = useState("product");
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [referenceMode, setReferenceMode] = useState<ReferenceMode>("url");
  const [referenceVideoUrl, setReferenceVideoUrl] = useState("");
  const [referenceVideo, setReferenceVideo] = useState<VideoAsset | null>(null);
  const [videoSegments, setVideoSegments] = useState<VideoSegment[]>([]);
  const [selectedSegmentIndexes, setSelectedSegmentIndexes] = useState<number[]>([]);
  const [targetSeconds, setTargetSeconds] = useState<"10" | "15" | "20">("15");
  const [productImages, setProductImages] = useState<ImageAsset[]>([]);
  const [productName, setProductName] = useState("");
  const [sellingPoints, setSellingPoints] = useState("");
  const [remixPrompt, setRemixPrompt] = useState("");
  const [promptConfirmed, setPromptConfirmed] = useState(false);
  const [audience, setAudience] = useState("宝妈、跨境电商买家、TikTok 用户");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "1:1" | "16:9">("9:16");
  const [durationMode, setDurationMode] = useState<"auto" | "custom">("auto");
  const [customDuration, setCustomDuration] = useState("15");
  const [style, setStyle] = useState(styles[0]);
  const [structure, setStructure] = useState(structures[0]);
  const [presenterMode, setPresenterMode] = useState(presenterModes[0]);
  const [videoProvider, setVideoProvider] = useState(videoProviders[1].value);
  const [language, setLanguage] = useState<"zh" | "en">("zh");
  const [submitting, setSubmitting] = useState(false);
  const [task, setTask] = useState<TaskState>({});
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [splitting, setSplitting] = useState(false);
  const [splitError, setSplitError] = useState("");
  const [reverseLoading, setReverseLoading] = useState(false);
  const [reverseError, setReverseError] = useState("");
  const [reverseMeta, setReverseMeta] = useState("");
  const [productVideoImages, setProductVideoImages] = useState<ProductMotionImage[]>([]);
  const [productVideoName, setProductVideoName] = useState("");
  const [productVideoSellingPoints, setProductVideoSellingPoints] = useState("");
  const [productVideoAspectRatio, setProductVideoAspectRatio] = useState<"9:16" | "1:1" | "16:9">("9:16");
  const [productVideoProvider, setProductVideoProvider] = useState(videoProviders[1].value);
  const [productVideoSegmentTasks, setProductVideoSegmentTasks] = useState<ProductVideoSegmentTask[]>([]);
  const [mergedProductVideo, setMergedProductVideo] = useState<ImageAsset | null>(null);
  const [mergingProductVideo, setMergingProductVideo] = useState(false);
  const [mergeProductVideoError, setMergeProductVideoError] = useState("");
  const [productVideoSubmitting, setProductVideoSubmitting] = useState(false);
  const [productPromptLoading, setProductPromptLoading] = useState(false);
  const [productPromptError, setProductPromptError] = useState("");
  const [productPromptMeta, setProductPromptMeta] = useState("");
  const [nineGridImages, setNineGridImages] = useState<ImageAsset[]>([]);
  const [nineGridProductName, setNineGridProductName] = useState("");
  const [nineGridSellingPoints, setNineGridSellingPoints] = useState("");
  const [nineGridDuration, setNineGridDuration] = useState("15");
  const [nineGridAspectRatio, setNineGridAspectRatio] = useState<"9:16" | "1:1" | "16:9">("9:16");
  const [nineGridProvider, setNineGridProvider] = useState(videoProviders[1].value);
  const [nineGridSubmitting, setNineGridSubmitting] = useState(false);
  const [nineGridTask, setNineGridTask] = useState<TaskState>({});
  const [nineGridStoryboard, setNineGridStoryboard] = useState<ImageAsset | null>(null);
  const [nineGridStoryboardLoading, setNineGridStoryboardLoading] = useState(false);
  const [nineGridStoryboardError, setNineGridStoryboardError] = useState("");
  const [frameImages, setFrameImages] = useState<ImageAsset[]>([]);
  const [frameProductName, setFrameProductName] = useState("");
  const [frameSellingPoints, setFrameSellingPoints] = useState("");
  const [frameDuration, setFrameDuration] = useState("15");
  const [frameAspectRatio, setFrameAspectRatio] = useState<"9:16" | "1:1" | "16:9">("9:16");
  const [frameProvider, setFrameProvider] = useState(videoProviders[1].value);
  const [frameSubmitting, setFrameSubmitting] = useState(false);
  const [frameTask, setFrameTask] = useState<TaskState>({});

  const selectedVideos = activeReferenceVideos();
  const hasReference = referenceMode === "url" ? Boolean(referenceVideoUrl.trim()) : Boolean(referenceVideo);
  const providerLabel = videoProviders.find((provider) => provider.value === videoProvider)?.label || videoProvider;
  const isLocalRuntime = runtimeMode === "local";

  const canSubmit = useMemo(() => {
    return hasReference && productImages.length > 0 && promptConfirmed && !submitting;
  }, [hasReference, productImages.length, promptConfirmed, submitting]);

  const finalDuration = useMemo(() => {
    if (durationMode === "custom") return clampDuration(Number(customDuration) || 15);
    const count = referenceMode === "upload" ? Math.max(1, selectedVideos.length) : 1;
    return clampDuration(count * 15);
  }, [customDuration, durationMode, referenceMode, selectedVideos.length]);

  const inferredPrompt = useMemo(() => {
    return buildLocalRemixPrompt({
      selectedSegmentIndexes,
      videoSegments,
      productName,
      sellingPoints,
      audience,
      finalDuration,
      style,
      structure,
      presenterMode
    });
  }, [audience, finalDuration, presenterMode, productName, selectedSegmentIndexes, sellingPoints, style, structure, videoSegments]);

  const promptValue = remixPrompt || inferredPrompt;
  const workflowSteps = [
    { id: "product", label: "产品信息", complete: productImages.length > 0 && Boolean(productName || sellingPoints) },
    { id: "reference", label: "参考视频", complete: hasReference },
    { id: "analysis", label: "AI拆解", complete: promptConfirmed },
    { id: "export", label: "导出结果", complete: task.status === "succeeded" }
  ];
  const activeStepIndex = Math.max(0, workflowSteps.findIndex((step) => step.id === activeStep));
  const workflowNavSteps = workflowSteps.map((step, index) => ({
    ...step,
    accessible: index <= activeStepIndex || workflowSteps.slice(0, index).every((item) => item.complete)
  }));

  const liveMessage = splitting
    ? "AI正在拆解镜头..."
    : reverseLoading
      ? "AI正在分析视频并反推提示词..."
      : mergingProductVideo
        ? "正在合并视频片段..."
        : submitting ||
            task.status === "queued" ||
            task.status === "running" ||
            productVideoSubmitting ||
            nineGridSubmitting ||
            frameSubmitting ||
            (nineGridTask.taskId && nineGridTask.status !== "succeeded" && nineGridTask.status !== "failed") ||
            (frameTask.taskId && frameTask.status !== "succeeded" && frameTask.status !== "failed") ||
            productVideoSegmentTasks.some((segment) => segment.taskId && segment.status !== "succeeded" && segment.status !== "failed")
          ? "GrsAI正在生成视频..."
          : "";
  const canGoNext =
    activeStep === "product"
      ? workflowSteps[0].complete
      : activeStep === "reference"
        ? workflowSteps[1].complete
        : activeStep === "analysis"
          ? promptConfirmed
          : true;
  const nextHint =
    activeStep === "product" && !canGoNext
      ? "请先上传产品图，并填写商品名称或卖点。"
      : activeStep === "reference" && !canGoNext
        ? "请先上传参考视频或填写视频链接。"
        : activeStep === "analysis" && !canGoNext
          ? "请先选择一个片段，点击“复刻此视频”反推提示词，并确认 Prompt。"
          : "";

  useEffect(() => {
    const hostname = window.location.hostname;
    setRuntimeMode(hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" ? "local" : "vercel");
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch("/api/balance", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(`配置检查失败：${response.status}`);
        return safeResponseJson(response);
      })
      .then((data) => {
        if (!mounted) return;
        const providerConfigured = Array.isArray(data.providers) && data.providers.some((provider: { configured?: boolean }) => provider.configured);
        setConfigured(Boolean(data.configured || providerConfigured));
      })
      .catch(() => {
        if (mounted) setConfigured(null);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!task.taskId || task.status === "succeeded" || task.status === "failed") return;
    const timer = window.setInterval(() => {
      pollTask(task.taskId, task.provider);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [task.taskId, task.status]);

  useEffect(() => {
    if (!nineGridTask.taskId || nineGridTask.status === "succeeded" || nineGridTask.status === "failed") return;
    const timer = window.setInterval(() => {
      pollStandaloneTask(nineGridTask.taskId, nineGridTask.provider || nineGridProvider, setNineGridTask);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [nineGridTask.taskId, nineGridTask.status, nineGridProvider]);

  useEffect(() => {
    if (!frameTask.taskId || frameTask.status === "succeeded" || frameTask.status === "failed") return;
    const timer = window.setInterval(() => {
      pollStandaloneTask(frameTask.taskId, frameTask.provider || frameProvider, setFrameTask);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [frameTask.taskId, frameTask.status, frameProvider]);

  const hasRunningProductSegments = productVideoSegmentTasks.some(
    (segment) => segment.taskId && segment.status !== "succeeded" && segment.status !== "failed"
  );
  const productSegmentsReadyToMerge =
    productVideoSegmentTasks.length > 0 &&
    productVideoSegmentTasks.length === productVideoImages.length &&
    productVideoSegmentTasks.every((segment) => segment.status === "succeeded" && segment.videoUrl);

  useEffect(() => {
    if (!hasRunningProductSegments) return;
    const timer = window.setInterval(() => {
      pollProductVideoSegments();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [hasRunningProductSegments, productVideoSegmentTasks]);

  useEffect(() => {
    if (!productSegmentsReadyToMerge || mergedProductVideo || mergingProductVideo) return;
    mergeProductVideoSegments();
  }, [productSegmentsReadyToMerge, mergedProductVideo, mergingProductVideo]);

  useEffect(() => {
    setPromptConfirmed(false);
  }, [selectedSegmentIndexes, sellingPoints, productName, audience, finalDuration, style, structure, presenterMode]);

  async function submit() {
    setSubmitting(true);
    setActiveStep("export");
    setTask({ status: "submitting" });
    const selectedReferences = activeReferenceSegments().map((video) => ({
      name: video.name,
      mimeType: video.mimeType,
      keyframes: video.keyframes || []
    }));
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          referenceMode,
          referenceVideoUrl,
          referenceVideos: selectedReferences,
          referenceSegments: selectedSegmentIndexes.map((index) => ({
            index: index + 1,
            startSeconds: videoSegments[index]?.startSeconds,
            endSeconds: videoSegments[index]?.endSeconds
          })),
          productImages: await prepareAssetsForApi(productImages),
          remixPrompt: promptValue,
          productName,
          sellingPoints,
          audience,
          aspectRatio,
          duration: finalDuration,
          style,
          structure,
          presenterMode,
          videoProvider,
          language
        })
      });
      const data = await safeResponseJson(response);
      if (!response.ok) throw new Error(data.error || "提交失败");
      setTask({ taskId: data.taskId, status: "queued", progress: 8, provider: data.provider || videoProvider, raw: data.raw });
    } catch (error) {
      setTask({ status: "failed", error: error instanceof Error ? error.message : "提交失败" });
    } finally {
      setSubmitting(false);
    }
  }

  async function submitProductImageVideo() {
    if (!productVideoImages.length || productVideoSubmitting || !productVideoImages.every((image) => image.prompt.trim())) return;
    setProductVideoSubmitting(true);
    setMergedProductVideo(null);
    setMergeProductVideoError("");
    const imagePrompts = productVideoImages.map((image, index) => ({
      name: image.name,
      prompt: image.prompt || buildAutoImageMotionPrompt(index, productVideoImages.length, productVideoName, productVideoSellingPoints)
    }));
    setProductVideoSegmentTasks(
      productVideoImages.map((image, index) => ({
        index,
        imageName: image.name,
        prompt: imagePrompts[index].prompt,
        status: "waiting",
        progress: 0,
        provider: productVideoProvider
      }))
    );
    try {
      for (let index = 0; index < productVideoImages.length; index += 1) {
        const { prompt, ...asset } = productVideoImages[index];
        const [apiAsset] = await prepareAssetsForApi([asset]);
        const imagePrompt = imagePrompts[index];
        setProductVideoSegmentTasks((items) =>
          items.map((item) => (item.index === index ? { ...item, status: "submitting", progress: 3 } : item))
        );
        const response = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workflow: "image-to-video",
            referenceMode: "upload",
            productImages: [apiAsset],
            imagePrompts: [imagePrompt],
            remixPrompt: buildProductImageVideoPrompt({
              images: [imagePrompt],
              productName: productVideoName,
              sellingPoints: productVideoSellingPoints,
              duration: 5,
              startIndex: index
            }),
            productName: productVideoName,
            sellingPoints: productVideoSellingPoints,
            audience: "电商用户",
            aspectRatio: productVideoAspectRatio,
            duration: 5,
            style: "产品图生视频",
            structure: `第 ${index + 1} 张产品图 5 秒片段`,
            presenterMode: "只做字幕讲解",
            videoProvider: productVideoProvider,
            language: "zh"
          })
        });
        const data = await safeResponseJson(response);
        if (!response.ok) throw new Error(data.error || `第 ${index + 1} 段提交失败`);
        setProductVideoSegmentTasks((items) =>
          items.map((item) =>
            item.index === index
              ? { ...item, taskId: data.taskId, status: "queued", progress: 8, provider: data.provider || productVideoProvider, raw: data.raw }
              : item
          )
        );
      }
    } catch (error) {
      setProductVideoSegmentTasks((items) => {
        const failedIndex = items.findIndex((item) => item.status === "submitting" || item.status === "waiting");
        if (failedIndex < 0) return items;
        return items.map((item, itemIndex) =>
          itemIndex === failedIndex
            ? { ...item, status: "failed", error: formatClientError(error, "提交失败") }
            : item.status === "waiting"
              ? { ...item, status: "failed", error: "前一段提交失败，已停止继续提交，避免继续消耗额度。" }
              : item
        );
      });
    } finally {
      setProductVideoSubmitting(false);
    }
  }

  async function submitNineGridVideo() {
    if (!nineGridImages.length || nineGridSubmitting) return;
    setNineGridSubmitting(true);
    setNineGridTask({ status: "submitting" });
    const duration = clampDuration(Number(nineGridDuration) || 15);
    const videoPrompt = buildNineGridStoryboardPrompt(nineGridProductName, nineGridSellingPoints, duration, Boolean(nineGridStoryboard));
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflow: "image-to-video",
          referenceMode: "upload",
          productImages: await prepareAssetsForApi(nineGridStoryboard ? [...nineGridImages.slice(0,5),nineGridStoryboard] : nineGridImages),
          imagePrompts: nineGridImages.map((image, index) => ({
            name: image.name,
            prompt: index === 0 ? videoPrompt : `第 ${index + 1} 张补充角度图，仅用于保持产品多角度外观、结构、材质和细节一致。`
          })),
          remixPrompt: videoPrompt,
          productName: nineGridProductName,
          sellingPoints: nineGridSellingPoints,
          audience: "电商用户",
          aspectRatio: nineGridAspectRatio,
          duration,
          style: "九宫格生视频",
          structure: "3x3 九宫格分镜运镜",
          presenterMode: "只做字幕讲解",
          videoProvider: nineGridProvider,
          language: "zh"
        })
      });
      const data = await safeResponseJson(response);
      if (!response.ok) throw new Error(data.error || "九宫格视频提交失败");
      setNineGridTask({ taskId: data.taskId, status: "queued", progress: 8, provider: data.provider || nineGridProvider, raw: data.raw });
    } catch (error) {
      setNineGridTask({ status: "failed", error: formatClientError(error, "九宫格视频提交失败") });
    } finally {
      setNineGridSubmitting(false);
    }
  }

  async function generateNineGridStoryboard() {
    if (!nineGridImages.length || nineGridStoryboardLoading) return;
    setNineGridStoryboardLoading(true);
    setNineGridStoryboardError("");
    setNineGridStoryboard(null);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 75000);
    try {
      const response = await fetch("/api/nine-grid-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          productImages: await prepareAssetsForApi(nineGridStoryboard ? [...nineGridImages.slice(0,5),nineGridStoryboard] : nineGridImages),
          productName: nineGridProductName,
          sellingPoints: nineGridSellingPoints,
          aspectRatio: nineGridAspectRatio
        })
      });
      const data = await safeResponseJson(response);
      if (!response.ok) throw new Error(data.error || "九宫格图片生成失败");
      if (!data.image?.dataUrl) throw new Error("云雾没有返回九宫格图片。");
      setNineGridStoryboard({
        name: data.image.name || "nine-grid.png",
        mimeType: data.image.mimeType || "image/png",
        dataUrl: data.image.dataUrl
      });
    } catch (error) {
      setNineGridStoryboardError(formatClientError(error, "九宫格图片生成失败，请重新点击生成九宫格。"));
    } finally {
      window.clearTimeout(timer);
      setNineGridStoryboardLoading(false);
    }
  }

  async function submitFrameLinkVideo() {
    if (frameImages.length < 2 || frameSubmitting) return;
    setFrameSubmitting(true);
    setFrameTask({ status: "submitting" });
    const duration = clampDuration(Number(frameDuration) || Math.max(10, frameImages.length * 5));
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflow: "image-to-video",
          referenceMode: "upload",
          productImages: await prepareAssetsForApi(frameImages),
          imagePrompts: frameImages.map((image, index) => ({
            name: image.name,
            prompt: buildFrameLinkImagePrompt(index, frameImages.length, frameProductName, frameSellingPoints)
          })),
          remixPrompt: buildFrameLinkPrompt(frameImages, frameProductName, frameSellingPoints, duration),
          productName: frameProductName,
          sellingPoints: frameSellingPoints,
          audience: "电商用户",
          aspectRatio: frameAspectRatio,
          duration,
          style: "首尾帧相连视频",
          structure: "2-6 张图首尾帧连续过渡",
          presenterMode: "只做字幕讲解",
          videoProvider: frameProvider,
          language: "zh"
        })
      });
      const data = await safeResponseJson(response);
      if (!response.ok) throw new Error(data.error || "首尾帧视频提交失败");
      setFrameTask({ taskId: data.taskId, status: "queued", progress: 8, provider: data.provider || frameProvider, raw: data.raw });
    } catch (error) {
      setFrameTask({ status: "failed", error: formatClientError(error, "首尾帧视频提交失败") });
    } finally {
      setFrameSubmitting(false);
    }
  }

  async function generateProductImagePrompts() {
    if (!productVideoImages.length || productPromptLoading) return;
    setProductPromptLoading(true);
    setProductPromptError("");
    setProductPromptMeta("");
    try {
      const response = await fetch("/api/image-prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productImages: await prepareAssetsForApi(productVideoImages.map(({ prompt, ...asset }) => asset)),
          productName: productVideoName,
          sellingPoints: productVideoSellingPoints,
          durationPerImage: 5,
          language: "zh"
        })
      });
      const data = await safeResponseJson(response);
      if (!response.ok) throw new Error(data.error || (response.status === 413 ? "图片请求体过大，请减少图片数量或压缩图片后重试。" : "自动写提示词失败"));
      const prompts = Array.isArray(data.prompts) ? data.prompts : [];
      setProductVideoImages((items) =>
        items.map((item, index) => ({
          ...item,
          prompt: prompts[index]?.prompt || item.prompt || buildAutoImageMotionPrompt(index, items.length, productVideoName, productVideoSellingPoints)
        }))
      );
      setProductPromptMeta([data.provider ? `模型：${data.provider}` : "", data.warning].filter(Boolean).join(" / "));
    } catch (error) {
      setProductPromptError(error instanceof Error ? error.message : "自动写提示词失败");
    } finally {
      setProductPromptLoading(false);
    }
  }

  async function pollTask(taskId?: string, provider = videoProvider) {
    if (!taskId) return;
    try {
      const response = await fetch(`/api/status?taskId=${encodeURIComponent(taskId)}&provider=${encodeURIComponent(provider)}`);
      const data = await safeResponseJson(response);
      if (!response.ok) throw new Error(data.error || "查询失败");
      setTask((current) => ({
        ...current,
        status: data.status,
        progress: nextTaskProgress(data.status, data.progress, current),
        sameProgressCount: nextSameProgressCount(data.status, data.progress, current),
        lastProgress: typeof data.progress === "number" ? data.progress : current.lastProgress,
        videoUrl: data.videoUrl,
        error: data.error,
        provider,
        raw: data.raw
      }));
    } catch (error) {
      setTask((current) => ({
        ...current,
        status: current.status === "queued" || current.status === "running" ? current.status : "running",
        error: formatTransientStatusError(error)
      }));
    }
  }

  async function pollStandaloneTask(taskId: string | undefined, provider: string, setter: Dispatch<SetStateAction<TaskState>>) {
    if (!taskId) return;
    try {
      const response = await fetch(`/api/status?taskId=${encodeURIComponent(taskId)}&provider=${encodeURIComponent(provider)}`);
      const data = await safeResponseJson(response);
      if (!response.ok) throw new Error(data.error || "查询失败");
      setter((current) => ({
        ...current,
        status: data.status,
        progress: nextTaskProgress(data.status, data.progress, current),
        sameProgressCount: nextSameProgressCount(data.status, data.progress, current),
        lastProgress: typeof data.progress === "number" ? data.progress : current.lastProgress,
        videoUrl: data.videoUrl,
        error: data.error,
        provider,
        raw: data.raw
      }));
    } catch (error) {
      setter((current) => ({
        ...current,
        status: current.status === "queued" || current.status === "running" ? current.status : "running",
        error: formatTransientStatusError(error)
      }));
    }
  }

  async function pollProductVideoSegment(segment: ProductVideoSegmentTask) {
    const taskId = segment.taskId;
    const provider = segment.provider || productVideoProvider;
    if (!taskId) return;
    try {
      const response = await fetch(`/api/status?taskId=${encodeURIComponent(taskId)}&provider=${encodeURIComponent(provider)}`);
      const data = await safeResponseJson(response);
      if (!response.ok) throw new Error(data.error || "查询失败");
      setProductVideoSegmentTasks((items) =>
        items.map((item) =>
          item.index === segment.index
            ? {
                ...item,
                status: data.status,
                progress: nextTaskProgress(data.status, data.progress, item),
                sameProgressCount: nextSameProgressCount(data.status, data.progress, item),
                lastProgress: typeof data.progress === "number" ? data.progress : item.lastProgress,
                videoUrl: data.videoUrl,
                error: data.error,
                provider,
                raw: data.raw
              }
            : item
        )
      );
    } catch (error) {
      setProductVideoSegmentTasks((items) =>
        items.map((item) =>
          item.index === segment.index
            ? {
                ...item,
                status: item.status === "queued" || item.status === "running" ? item.status : "running",
                error: formatTransientStatusError(error)
              }
            : item
        )
      );
    }
  }

  async function pollProductVideoSegments() {
    const pending = productVideoSegmentTasks.filter((segment) => segment.taskId && segment.status !== "succeeded" && segment.status !== "failed");
    await Promise.all(pending.map((segment) => pollProductVideoSegment(segment)));
  }

  async function mergeProductVideoSegments() {
    const videos = productVideoSegmentTasks
      .slice()
      .sort((a, b) => a.index - b.index)
      .map((segment) => segment.videoUrl)
      .filter(Boolean) as string[];
    if (!videos.length || mergingProductVideo) return;
    setMergingProductVideo(true);
    setMergeProductVideoError("");
    try {
      const response = await fetch("/api/merge-videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videos: videos.map((url) => ({ url })) })
      });
      const data = await safeResponseJson(response);
      if (!response.ok) throw new Error(data.error || "合并视频失败");
      setMergedProductVideo(data.video || null);
    } catch (error) {
      setMergeProductVideoError(error instanceof Error ? error.message : "合并视频失败");
    } finally {
      setMergingProductVideo(false);
    }
  }

  function activeReferenceVideos() {
    if (selectedSegmentIndexes.length) return selectedSegmentIndexes.map((index) => videoSegments[index]).filter(Boolean);
    return referenceVideo ? [referenceVideo] : [];
  }

  function activeReferenceSegments() {
    return selectedSegmentIndexes.map((index) => videoSegments[index]).filter(Boolean);
  }

  async function reversePromptForSegment(index: number) {
    if (!videoSegments[index]) return;
    const selectedIndexes = selectedSegmentIndexes.includes(index)
      ? selectedSegmentIndexes.filter((segmentIndex) => segmentIndex !== index)
      : [...selectedSegmentIndexes, index].sort((a, b) => a - b);
    setActiveStep("analysis");
    setSelectedSegmentIndexes(selectedIndexes);
    setPromptConfirmed(false);
    setEditingPrompt(false);
    if (!selectedIndexes.length) {
      setRemixPrompt("");
      setReverseError("");
      setReverseMeta("");
      return;
    }
    await reversePromptForIndexes(selectedIndexes);
  }

  async function rerunReversePrompt() {
    if (!selectedSegmentIndexes.length) return;
    setPromptConfirmed(false);
    setEditingPrompt(false);
    await reversePromptForIndexes(selectedSegmentIndexes);
  }

  async function reversePromptForIndexes(selectedIndexes: number[]) {
    setReverseLoading(true);
    setReverseError("");
    setReverseMeta("");
    try {
      const response = await fetch("/api/reverse-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          segments: selectedIndexes.map((segmentIndex) => ({
            index: segmentIndex + 1,
            startSeconds: videoSegments[segmentIndex]?.startSeconds,
            endSeconds: videoSegments[segmentIndex]?.endSeconds,
            name: videoSegments[segmentIndex]?.name,
            mimeType: videoSegments[segmentIndex]?.mimeType,
            dataUrl: videoSegments[segmentIndex]?.dataUrl,
            keyframes: videoSegments[segmentIndex]?.keyframes || []
          })),
          productName,
          sellingPoints,
          audience,
          finalDuration,
          style,
          structure,
          presenterMode,
          language
        })
      });
      const data = await safeResponseJson(response);
      if (!response.ok) throw new Error(data.error || "反推失败");
      setRemixPrompt(data.prompt || inferredPrompt);
      const providerText = data.provider ? `模型：${data.provider}` : "";
      const modeText = data.mode === "video" ? "Gemini 视频分析" : data.mode === "frames" ? "关键帧分析" : "本地提示词";
      setReverseMeta([modeText, providerText, data.warning].filter(Boolean).join(" / "));
    } catch (error) {
      const fallback = buildLocalRemixPrompt({
        selectedSegmentIndexes: selectedIndexes,
        videoSegments,
        productName,
        sellingPoints,
        audience,
        finalDuration,
        style,
        structure,
        presenterMode
      });
      setRemixPrompt(fallback);
      setReverseError(error instanceof Error ? error.message : "反推失败，已使用本地提示词。");
      setReverseMeta("本地提示词 / 未成功调用视觉模型");
    } finally {
      setReverseLoading(false);
    }
  }

  async function splitVideo() {
    if (!referenceVideo) return;
    if (!isLocalRuntime) {
      setSplitError("当前是 Vercel 轻量版，不能上传视频拆分。请切换到本地增强版，或使用腾讯云/对象存储版本处理长视频。");
      return;
    }
    if (referenceVideo.dataUrl.length > 3_500_000 && !isLocalRuntime) {
      setSplitError("Vercel 线上函数不能接收这么大的视频文件。请在本地版本拆分视频，或改用视频链接/腾讯云部署版本；Vercel 版本适合图片生视频和已拆好的短片段。");
      return;
    }
    setActiveStep("reference");
    setSplitting(true);
    setSplitError("");
    setVideoSegments([]);
    setSelectedSegmentIndexes([]);
    try {
      const response = await fetch("/api/split-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ video: referenceVideo, targetSeconds: Number(targetSeconds) })
      });
      const data = await safeResponseJson(response);
      if (!response.ok) throw new Error(data.error || "拆分失败");
      setVideoSegments(data.segments || []);
      setSelectedSegmentIndexes([]);
    } catch (error) {
      setSplitError(error instanceof Error ? error.message : "拆分失败");
    } finally {
      setSplitting(false);
    }
  }

  function goNext() {
    const next = workflowSteps[Math.min(workflowSteps.length - 1, activeStepIndex + 1)];
    if (next) setActiveStep(next.id);
  }

  function goBack() {
    const previous = workflowSteps[Math.max(0, activeStepIndex - 1)];
    if (previous) setActiveStep(previous.id);
  }

  function openStep(stepId: string) {
    const index = workflowSteps.findIndex((step) => step.id === stepId);
    if (index < 0) return;
    const accessible = index <= activeStepIndex || workflowSteps.slice(0, index).every((step) => step.complete);
    if (accessible) setActiveStep(stepId);
  }

  return (
    <main className="shell">
      <motion.header className="hero" {...fadeUp}>
        <nav className="topbar">
          <div className="brand">
            <span className="brandMark">S</span>
            <span>商品视频复刻生成器</span>
          </div>
          <div className={configured ? "status ok" : "status warn"}>
            <BadgeCheck size={16} />
            {configured === null ? "检查配置" : configured ? "API 已配置" : "等待填写 API"}
          </div>
          <div className={isLocalRuntime ? "runtimeBadge local" : "runtimeBadge vercel"}>
            {isLocalRuntime ? "本地增强版" : "Vercel 轻量版"}
          </div>
        </nav>
        <div className="heroCopy">
          <h1>
            {mode === "image-video"
              ? "产品图生视频"
              : mode === "nine-grid"
                ? "九宫格生视频"
                : mode === "frame-link"
                  ? "首尾帧生视频"
                  : mode === "remix"
                    ? "AI视频复刻工作台"
                    : "选择创作功能"}
          </h1>
          <p className="subtitle">
            {mode === "image-video"
              ? "上传 1-6 张产品图，逐图生成 5 秒轻运镜视频并串联输出"
              : mode === "nine-grid"
                ? "上传 1-4 张产品图，结合卖点生成 3x3 九宫格分镜并按九宫格运镜成片"
                : mode === "frame-link"
                  ? "上传 2-6 张图，按首尾帧连续过渡生成一条产品视频"
              : mode === "remix"
                ? "上传产品图与爆款视频，生成复刻方案与 Seedance 提示词"
                : "选择视频复刻、产品图生视频、九宫格生视频或首尾帧生视频"}
          </p>
        </div>
      </motion.header>

      {liveMessage ? <LiveProgress message={liveMessage} /> : null}

      {mode === "home" ? <FeatureSelect onSelect={setMode} /> : null}

      {mode === "image-video" ? (
        <ProductImageVideoWorkspace
          images={productVideoImages}
          productName={productVideoName}
          sellingPoints={productVideoSellingPoints}
          aspectRatio={productVideoAspectRatio}
          provider={productVideoProvider}
          submitting={productVideoSubmitting}
          promptLoading={productPromptLoading}
          promptError={productPromptError}
          promptMeta={productPromptMeta}
          segmentTasks={productVideoSegmentTasks}
          mergedVideo={mergedProductVideo}
          merging={mergingProductVideo}
          mergeError={mergeProductVideoError}
          onBackHome={() => setMode("home")}
          onImages={async (files) => {
            const slots = Math.max(0, 6 - productVideoImages.length);
            const assets = await Promise.all(files.slice(0, slots).map((file) => fileToAsset(file, { maxDimension: 960, quality: 0.68 })));
            setProductVideoImages((current) => [
              ...current,
              ...assets.map((asset, index) => ({
                ...asset,
                prompt: ""
              }))
            ].slice(0, 6));
            setProductPromptMeta("");
            setProductPromptError("");
          }}
          onRemoveImage={(index) => setProductVideoImages((items) => items.filter((_, itemIndex) => itemIndex !== index))}
          onPromptChange={(index, prompt) => {
            setProductVideoImages((items) => items.map((item, itemIndex) => (itemIndex === index ? { ...item, prompt } : item)));
          }}
          onAutoPrompt={generateProductImagePrompts}
          onProductName={setProductVideoName}
          onSellingPoints={setProductVideoSellingPoints}
          onAspectRatio={(value) => setProductVideoAspectRatio(value as typeof productVideoAspectRatio)}
          onProvider={setProductVideoProvider}
          onSubmit={submitProductImageVideo}
          onRefreshSegment={pollProductVideoSegment}
          onMerge={mergeProductVideoSegments}
        />
      ) : null}

      {mode === "nine-grid" ? (
        <SimpleImageVideoWorkspace
          modeName="九宫格生视频"
          eyebrow="Nine Grid"
          uploadTitle={nineGridImages.length ? `已上传 ${nineGridImages.length} 张产品图` : "上传 1-4 张产品图"}
          uploadDescription="可上传正面、侧面、细节、场景图。系统会结合多角度图片和卖点生成 3x3 九宫格分镜"
          images={nineGridImages}
          maxImages={4}
          minImages={1}
          productName={nineGridProductName}
          sellingPoints={nineGridSellingPoints}
          duration={nineGridDuration}
          aspectRatio={nineGridAspectRatio}
          provider={nineGridProvider}
          submitting={nineGridSubmitting}
          task={nineGridTask}
          onBackHome={() => setMode("home")}
          onImages={async (files) => {
            const slots = Math.max(0, 4 - nineGridImages.length);
            const assets = await Promise.all(files.slice(0, slots).map((file) => fileToAsset(file, { maxDimension: 960, quality: 0.68 })));
            setNineGridImages((current) => [...current, ...assets].slice(0, 4));
            setNineGridStoryboard(null);
            setNineGridStoryboardError("");
            setNineGridTask({});
          }}
          onRemoveImage={(index) => {
            setNineGridImages((items) => items.filter((_, itemIndex) => itemIndex !== index));
            setNineGridStoryboard(null);
            setNineGridStoryboardError("");
            setNineGridTask({});
          }}
          onProductName={setNineGridProductName}
          onSellingPoints={setNineGridSellingPoints}
          onDuration={setNineGridDuration}
          onAspectRatio={(value) => setNineGridAspectRatio(value as typeof nineGridAspectRatio)}
          onProvider={setNineGridProvider}
          onSubmit={submitNineGridVideo}
          onRefresh={() => pollStandaloneTask(nineGridTask.taskId, nineGridTask.provider || nineGridProvider, setNineGridTask)}
          generatedPreview={nineGridStoryboard}
          reviewLoading={nineGridStoryboardLoading}
          reviewError={nineGridStoryboardError}
          onGeneratePreview={generateNineGridStoryboard}
          promptPreview={buildNineGridStoryboardPrompt(nineGridProductName, nineGridSellingPoints, clampDuration(Number(nineGridDuration) || 15), Boolean(nineGridStoryboard))}
        />
      ) : null}

      {mode === "frame-link" ? (
        <SimpleImageVideoWorkspace
          modeName="首尾帧生视频"
          eyebrow="Frame Link"
          uploadTitle={frameImages.length ? `已上传 ${frameImages.length} 张图片` : "上传 2-6 张图片"}
          uploadDescription="按上传顺序作为关键帧，首尾连续过渡，生成一条产品视频"
          images={frameImages}
          maxImages={6}
          minImages={2}
          productName={frameProductName}
          sellingPoints={frameSellingPoints}
          duration={frameDuration}
          aspectRatio={frameAspectRatio}
          provider={frameProvider}
          submitting={frameSubmitting}
          task={frameTask}
          onBackHome={() => setMode("home")}
          onImages={async (files) => {
            const slots = Math.max(0, 6 - frameImages.length);
            const assets = await Promise.all(files.slice(0, slots).map((file) => fileToAsset(file, { maxDimension: 960, quality: 0.68 })));
            setFrameImages((current) => [...current, ...assets].slice(0, 6));
            setFrameTask({});
          }}
          onRemoveImage={(index) => {
            setFrameImages((items) => items.filter((_, itemIndex) => itemIndex !== index));
            setFrameTask({});
          }}
          onProductName={setFrameProductName}
          onSellingPoints={setFrameSellingPoints}
          onDuration={setFrameDuration}
          onAspectRatio={(value) => setFrameAspectRatio(value as typeof frameAspectRatio)}
          onProvider={setFrameProvider}
          onSubmit={submitFrameLinkVideo}
          onRefresh={() => pollStandaloneTask(frameTask.taskId, frameTask.provider || frameProvider, setFrameTask)}
          promptPreview={buildFrameLinkPrompt(frameImages, frameProductName, frameSellingPoints, clampDuration(Number(frameDuration) || Math.max(10, frameImages.length * 5)))}
        />
      ) : null}

      {mode === "remix" ? (
      <section className="appLayout">
        <aside className="sideNav">
          <button className="secondary compact backMode" onClick={() => setMode("home")}>切换功能</button>
          <div className="sideNavHeader">
            <span>Workflow</span>
            <strong>4 步完成</strong>
          </div>
          <WorkflowNav steps={workflowNavSteps} activeStep={activeStep} onChange={openStep} />
        </aside>

        <motion.section key={activeStep} className="pagedWorkbench" {...fadeUp} transition={{ duration: 0.32, delay: 0.05 }}>
          {activeStep === "product" ? (
            <section className="stepPage">
            <PageIntro eyebrow="Step 01" title="上传产品与填写卖点" description="先把要替换进视频的商品素材准备好。这里决定后面提示词中的商品主体和卖点信息。" />
            <div className="pageGrid">
              <Panel icon={<ImagePlus />} eyebrow="Product" title="产品图片">
                <p className="notice">优先上传纯商品图。若需要讲解人物，选择 AI 虚拟模特即可，系统不会复刻参考视频真人。</p>
                <FileDrop
                  accept="image/*"
                  multiple
                  icon={<Upload size={20} />}
                  title="上传产品图片"
                  description="支持拖拽上传 PNG JPG WEBP，多角度商品图最多 8 张"
                  onFiles={async (files) => {
                    const assets = await Promise.all(files.slice(0, 8).map((file) => fileToAsset(file, { maxDimension: 960, quality: 0.68 })));
                    setProductImages((current) => [...current, ...assets].slice(0, 8));
                    setActiveStep("product");
                  }}
                />
                <PreviewGrid images={productImages} onRemove={(index) => setProductImages((items) => items.filter((_, itemIndex) => itemIndex !== index))} />
              </Panel>
              <Panel icon={<Captions />} eyebrow="Brief" title="商品信息">
                <div className="two">
                  <label className="field">
                    <span>商品名称</span>
                    <input value={productName} onChange={(event) => setProductName(event.target.value)} placeholder="例如：婴儿防摔蚊帐" />
                  </label>
                  <label className="field">
                    <span>目标人群</span>
                    <input value={audience} onChange={(event) => setAudience(event.target.value)} />
                  </label>
                </div>
                <label className="field productFields">
                  <span>核心卖点</span>
                  <textarea
                    className="pointsInput"
                    value={sellingPoints}
                    onChange={(event) => setSellingPoints(event.target.value)}
                    placeholder="写 3-5 个卖点，例如：安全防摔、透气防蚊、折叠收纳、适合新生儿..."
                  />
                </label>
              </Panel>
            </div>
            </section>
          ) : null}

          {activeStep === "reference" ? (
            <section className="stepPage">
            <PageIntro eyebrow="Step 02" title="上传参考视频并选择片段" description="先上传或粘贴参考视频。长视频上传后按节奏拆分，再点击“复刻此视频”进入反推。" />
            <Panel icon={<FileVideo />} eyebrow="Reference" title="参考视频">
              <Segmented
                value={referenceMode}
                options={[
                  { value: "url", label: "视频链接" },
                  { value: "upload", label: isLocalRuntime ? "上传视频" : "上传视频（本地）", disabled: !isLocalRuntime }
                ]}
                onChange={(value) => {
                  if (value === "upload" && !isLocalRuntime) {
                    setReferenceMode("url");
                    setSplitError("Vercel 轻量版已禁用上传视频拆分。请用本地增强版处理长视频，或先把视频拆好后再上传短片段。");
                    return;
                  }
                  setReferenceMode(value as ReferenceMode);
                  setActiveStep("reference");
                }}
              />
              {!isLocalRuntime ? (
                <p className="notice">
                  当前为 Vercel 轻量版：支持视频链接、图片生视频、九宫格、首尾帧；上传长视频拆分请使用本地增强版。
                </p>
              ) : null}
              {referenceMode === "url" ? (
                <label className="field">
                  <span>爆款/参考视频链接</span>
                  <div className="inputIcon">
                    <Link2 size={18} />
                    <input value={referenceVideoUrl} onChange={(event) => setReferenceVideoUrl(event.target.value)} placeholder="https://..." />
                  </div>
                </label>
              ) : (
                <>
                  <FileDrop
                    accept="video/*"
                    icon={<Upload size={20} />}
                    title={referenceVideo ? referenceVideo.name : "选择参考视频"}
                    description="上传后按镜头节奏拆成约 15 秒片段"
                    onFiles={async (files) => {
                      setReferenceVideo(await fileToAsset(files[0]));
                      setVideoSegments([]);
                      setSelectedSegmentIndexes([]);
                      setSplitError("");
                      setActiveStep("reference");
                    }}
                  />
                  <div className="splitBar">
                    <Select label="每段长度" value={targetSeconds} options={["10", "15", "20"]} onChange={(value) => setTargetSeconds(value as typeof targetSeconds)} suffix="秒" />
                    <button className="secondary" disabled={!referenceVideo || splitting} onClick={splitVideo}>
                      {splitting ? <LoaderCircle className="spin" size={17} /> : <Clapperboard size={17} />}
                      按节奏拆开
                  </button>
                </div>
                {splitError ? <p className="error">{splitError}</p> : null}
                <div className="durationHint">
                  {videoSegments.length ? `已拆出 ${videoSegments.length} 段。点击下一步后选择要复刻的片段。` : "拆分完成后，下一步会展示片段列表。"}
                </div>
              </>
            )}
          </Panel>
            </section>
          ) : null}

          {activeStep === "analysis" ? (
            <section className="stepPage">
            <PageIntro eyebrow="Step 03" title="设置视频结构并反推 Prompt" description="先选择视频类型、视频结构和讲解方式，再选择片段点击“复刻此视频”反推提示词。" />
            <div className="pageGrid">
              <Panel icon={<Film />} eyebrow="Segments" title="选择复刻片段">
                <div className="analysisSettings">
                  <Select label="视频类型" value={style} options={styles} onChange={setStyle} />
                  <Select label="视频结构" value={structure} options={structures} onChange={setStructure} />
                  <Select label="讲解方式" value={presenterMode} options={presenterModes} onChange={setPresenterMode} />
                </div>
                {referenceMode === "url" ? (
                  <div className="empty">视频链接模式暂不拆分片段。可以直接审核右侧提示词，或上传视频后精确选择片段。</div>
                ) : videoSegments.length ? (
                  <SegmentList segments={videoSegments} selected={selectedSegmentIndexes} loading={reverseLoading} onReverse={reversePromptForSegment} />
                ) : (
                  <div className="empty">还没有拆分片段。请回到第二步上传参考视频并点击“按节奏拆开”。</div>
                )}
                {reverseError ? <p className="error">{reverseError}</p> : null}
              </Panel>

              <Panel icon={<Captions />} eyebrow="Review" title="Prompt生成结果">
                <div className="promptHeader">
                  <div>
                    <strong>{promptConfirmed ? "提示词已确认" : "待审核确认"}</strong>
                    <span>{reverseMeta || "反推分镜为主，卖点只做嵌入。"}</span>
                  </div>
                  <div className="promptActions">
                    <button className="secondary compact" disabled={reverseLoading || !selectedSegmentIndexes.length} onClick={() => rerunReversePrompt()}>
                      {reverseLoading ? <LoaderCircle className="spin" size={15} /> : <RefreshCw size={15} />}
                      重新反推
                    </button>
                    <button className="secondary compact" onClick={() => navigator.clipboard?.writeText(promptValue)}>
                      <Copy size={15} />
                      复制
                    </button>
                    <button className="secondary compact" onClick={() => setEditingPrompt((current) => !current)}>
                      {editingPrompt ? "完成编辑" : "编辑"}
                    </button>
                    <button className="primary compact" onClick={() => setPromptConfirmed(true)}>
                      <Check size={15} />
                      {promptConfirmed ? "已确认" : "确认"}
                    </button>
                  </div>
                </div>
                {editingPrompt ? (
                  <textarea
                    className="promptEditor"
                    value={promptValue}
                    onChange={(event) => {
                      setRemixPrompt(event.target.value);
                      setPromptConfirmed(false);
                    }}
                  />
                ) : (
                  <pre className="promptOutput">{promptValue}</pre>
                )}
              </Panel>
            </div>
            </section>
          ) : null}

          {activeStep === "export" ? (
            <section className="stepPage">
            <PageIntro eyebrow="Step 04" title="设置出图比例并生成" description="最后确认比例、供应商和总时长，然后提交 Seedance 生成任务。" />
            <div className="pageGrid exportGrid">
              <Panel icon={<Play />} eyebrow="Output" title="生成结果">
                <TaskResult task={task} onRefresh={() => pollTask(task.taskId, task.provider)} />
              </Panel>
              <Panel icon={<Sparkles />} eyebrow="Settings" title="生成设置">
                <div className="controls">
                  <Select label="出图比例" value={aspectRatio} options={["9:16", "1:1", "16:9"]} onChange={(value) => setAspectRatio(value as typeof aspectRatio)} />
                  <Select
                    label="API 供应商"
                    value={videoProvider}
                    options={videoProviders.map((provider) => provider.value)}
                    labels={Object.fromEntries(videoProviders.map((provider) => [provider.value, provider.label]))}
                    onChange={setVideoProvider}
                  />
                  <Select label="语言" value={language} options={["zh", "en"]} onChange={(value) => setLanguage(value as typeof language)} />
                </div>
                <div className="durationBox">
                  <Segmented
                    value={durationMode}
                    options={[
                      { value: "auto", label: "自动时长" },
                      { value: "custom", label: "自定义秒数" }
                    ]}
                    onChange={(value) => setDurationMode(value as typeof durationMode)}
                  />
                  {durationMode === "custom" ? (
                    <label className="field">
                      <span>生成总时长</span>
                      <input value={customDuration} onChange={(event) => setCustomDuration(event.target.value)} inputMode="numeric" />
                    </label>
                  ) : (
                    <div className="durationHint">当前生成总时长：{finalDuration} 秒（{Math.max(1, selectedVideos.length)} 段 × 15 秒）</div>
                  )}
                </div>
              </Panel>
            </div>
            </section>
          ) : null}

          <StepPager
            activeStepIndex={activeStepIndex}
            total={workflowSteps.length}
            canGoNext={canGoNext}
            nextHint={nextHint}
            isLast={activeStep === "export"}
            canSubmit={canSubmit}
            submitting={submitting}
            onBack={goBack}
            onNext={goNext}
            onSubmit={submit}
          />
        </motion.section>
      </section>
      ) : null}
    </main>
  );
}

function WorkflowNav({
  steps,
  activeStep,
  onChange
}: {
  steps: Array<{ id: string; label: string; complete: boolean; accessible?: boolean }>;
  activeStep: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="workflowNav">
      {steps.map((step, index) => (
        <button
          key={step.id}
          className={activeStep === step.id ? "step active" : step.complete ? "step complete" : "step"}
          disabled={step.accessible === false}
          onClick={() => onChange(step.id)}
        >
          <span>{step.complete ? <Check size={15} /> : index + 1}</span>
          {step.label}
        </button>
      ))}
    </div>
  );
}

function FeatureSelect({ onSelect }: { onSelect: (mode: WorkflowMode) => void }) {
  return (
    <motion.section className="featureSelect" {...fadeUp}>
      <button className="featureCard" onClick={() => onSelect("remix")}>
        <span className="featureIcon"><Film size={22} /></span>
        <strong>视频复刻</strong>
        <small>上传参考视频，拆分片段，反推分镜 Prompt，再替换成你的产品生成。</small>
      </button>
      <button className="featureCard" onClick={() => onSelect("image-video")}>
        <span className="featureIcon"><ImagePlus size={22} /></span>
        <strong>产品图生视频</strong>
        <small>上传 1-6 张产品图，每张图生成 5 秒轻运镜片段，自动串成产品视频。</small>
      </button>
      <button className="featureCard" onClick={() => onSelect("nine-grid")}>
        <span className="featureIcon"><Sparkles size={22} /></span>
        <strong>九宫格生视频</strong>
        <small>上传 1-4 张产品图，结合卖点生成 3x3 九宫格分镜，并按九宫格路径运镜成片。</small>
      </button>
      <button className="featureCard" onClick={() => onSelect("frame-link")}>
        <span className="featureIcon"><FileVideo size={22} /></span>
        <strong>首尾帧生视频</strong>
        <small>上传 2-6 张图，按顺序作为关键帧，首尾连续过渡生成一条产品视频。</small>
      </button>
    </motion.section>
  );
}

function SimpleImageVideoWorkspace({
  modeName,
  eyebrow,
  uploadTitle,
  uploadDescription,
  images,
  maxImages,
  minImages,
  productName,
  sellingPoints,
  duration,
  aspectRatio,
  provider,
  submitting,
  task,
  promptPreview,
  onBackHome,
  onImages,
  onRemoveImage,
  onProductName,
  onSellingPoints,
  onDuration,
  onAspectRatio,
  onProvider,
  onSubmit,
  onRefresh,
  generatedPreview,
  reviewLoading,
  reviewError,
  onGeneratePreview
}: {
  modeName: string;
  eyebrow: string;
  uploadTitle: string;
  uploadDescription: string;
  images: ImageAsset[];
  maxImages: number;
  minImages: number;
  productName: string;
  sellingPoints: string;
  duration: string;
  aspectRatio: string;
  provider: string;
  submitting: boolean;
  task: TaskState;
  promptPreview: string;
  onBackHome: () => void;
  onImages: (files: File[]) => void;
  onRemoveImage: (index: number) => void;
  onProductName: (value: string) => void;
  onSellingPoints: (value: string) => void;
  onDuration: (value: string) => void;
  onAspectRatio: (value: string) => void;
  onProvider: (value: string) => void;
  onSubmit: () => void;
  onRefresh: () => void;
  generatedPreview?: ImageAsset | null;
  reviewLoading?: boolean;
  reviewError?: string;
  onGeneratePreview?: () => void;
}) {
  const [activeStep, setActiveStep] = useState<"upload" | "review" | "generate">("upload");
  const [reviewReady, setReviewReady] = useState(false);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const canUploadNext = images.length >= minImages && images.length <= maxImages && Boolean(productName.trim());
  const canReviewNext = reviewReady && reviewConfirmed;
  const canSubmit = canUploadNext && canReviewNext && !submitting;
  const reviewTitle = modeName === "九宫格生视频" ? "九宫格分镜确认" : "首尾帧顺序确认";
  const reviewDescription =
    modeName === "九宫格生视频"
      ? "先生成九宫格分镜，确认画面顺序和运镜逻辑没问题后再生成视频。"
      : "先确认图片顺序、首尾帧衔接和整体运镜逻辑，确认后再生成视频。";
  const steps = [
    { id: "upload", label: "上传图片", complete: canUploadNext, accessible: true },
    { id: "review", label: modeName === "九宫格生视频" ? "确认九宫格" : "确认首尾帧", complete: canReviewNext, accessible: canUploadNext },
    { id: "generate", label: "生成视频", complete: task.status === "succeeded", accessible: canReviewNext }
  ];

  useEffect(() => {
    setReviewReady(false);
    setReviewConfirmed(false);
    if (activeStep !== "upload") setActiveStep("upload");
  }, [images.length, productName, sellingPoints, duration, aspectRatio]);

  function generateReview() {
    setReviewConfirmed(false);
    if (onGeneratePreview) {
      onGeneratePreview();
    } else {
      setReviewReady(true);
    }
  }

  useEffect(() => {
    if (generatedPreview) setReviewReady(true);
  }, [generatedPreview]);

  return (
    <motion.section className="imageVideoWorkbench" {...fadeUp}>
      <aside className="sideNav imageVideoSide">
        <button className="secondary compact backMode" onClick={onBackHome}>切换功能</button>
        <div className="sideNavHeader">
          <span>{eyebrow}</span>
          <strong>{modeName}</strong>
        </div>
        <WorkflowNav steps={steps} activeStep={activeStep} onChange={(value) => setActiveStep(value as typeof activeStep)} />
        <div className="miniStats">
          <div><span>图片数量</span><strong>{images.length}/{maxImages}</strong></div>
          <div><span>视频时长</span><strong>{clampDuration(Number(duration) || 15)}s</strong></div>
          <div><span>画幅</span><strong>{aspectRatio}</strong></div>
        </div>
      </aside>

      <section className="imageVideoMain">
        <div className="stepStack">
          {activeStep === "upload" ? (
          <Panel icon={<Upload />} eyebrow="Step 01" title="上传图片与产品信息">
            <FileDrop
              accept="image/*"
              multiple={maxImages > 1}
              icon={<Upload size={20} />}
              title={uploadTitle}
              description={uploadDescription}
              onFiles={onImages}
            />
            <PreviewGrid images={images} onRemove={onRemoveImage} />
            <div className="productVideoBrief">
              <label className="field">
                <span>商品名称</span>
                <input value={productName} onChange={(event) => onProductName(event.target.value)} placeholder="例如：香水、婴儿防摔蚊帐、手机支架" />
              </label>
              <label className="field">
                <span>核心卖点</span>
                <textarea value={sellingPoints} onChange={(event) => onSellingPoints(event.target.value)} placeholder="写 2-5 个卖点，可为空，系统会根据图片和商品名组织视频。" />
              </label>
            </div>
            <div className="inlineActions">
              <button className="primary" disabled={!canUploadNext} onClick={() => setActiveStep("review")}>下一步</button>
            </div>
            {!canUploadNext ? <p className="notice">请上传 {minImages === maxImages ? `${minImages}` : `${minImages}-${maxImages}`} 张图片，并填写商品名称。</p> : null}
          </Panel>
          ) : null}

          {activeStep === "review" ? (
          <Panel icon={<Sparkles />} eyebrow="Step 02" title={reviewTitle}>
            <div className="promptGenerateBar">
              <div>
                <strong>{reviewReady ? "已生成，等待你确认" : reviewDescription}</strong>
                <span>{modeName === "九宫格生视频" ? "不满意可以重新生成九宫格分镜。" : "不满意可以回到上一步调整图片顺序或重新确认。"}</span>
              </div>
              <button className="primary compact" disabled={!canUploadNext || Boolean(reviewLoading)} onClick={generateReview}>
                {reviewLoading ? <LoaderCircle className="spin" size={15} /> : <Sparkles size={15} />}
                {reviewReady ? "重新生成" : modeName === "九宫格生视频" ? "生成九宫格" : "生成首尾帧方案"}
              </button>
            </div>
            {reviewError ? <p className="error">{reviewError}</p> : null}
            {reviewReady ? (
              <>
                {modeName === "九宫格生视频" ? <NineGridStoryboardPreview image={generatedPreview || images[0]} generated={Boolean(generatedPreview)} /> : <FrameSequencePreview images={images} />}
                <pre className="promptOutput simplePromptPreview">{promptPreview}</pre>
                <div className="inlineActions">
                  <button className="secondary" onClick={() => setActiveStep("upload")}>上一步</button>
                  <button className={reviewConfirmed ? "primary confirmed" : "primary"} onClick={() => setReviewConfirmed(true)}>
                    <Check size={16} />
                    {reviewConfirmed ? "已确认" : "确认方案"}
                  </button>
                  <button className="primary" disabled={!reviewConfirmed} onClick={() => setActiveStep("generate")}>下一步</button>
                </div>
              </>
            ) : (
              <div className="empty">点击上方按钮生成方案，确认没问题后再进入生成视频。</div>
            )}
          </Panel>
          ) : null}

          {activeStep === "generate" ? (
          <div className="pageGrid imageVideoGrid">
          <Panel icon={<Captions />} eyebrow="Step 03" title="生成设置">
            <div className="controls">
              <Select label="视频长度" value={duration} options={["5", "10", "15", "20", "30"]} onChange={onDuration} suffix="秒" />
              <Select label="长宽比" value={aspectRatio} options={["9:16", "1:1", "16:9"]} onChange={onAspectRatio} />
              <Select
                label="API 供应商"
                value={provider}
                options={videoProviders.map((item) => item.value)}
                labels={Object.fromEntries(videoProviders.map((item) => [item.value, item.label]))}
                onChange={onProvider}
              />
            </div>
            <button className="primary generateButton" disabled={!canSubmit} onClick={onSubmit}>
              {submitting ? <LoaderCircle className="spin" size={18} /> : <Play size={18} />}
              生成视频
            </button>
            {!canSubmit ? <p className="notice">请先完成图片上传和方案确认。</p> : null}
          </Panel>

          <Panel icon={<Play />} eyebrow="Output" title="生成结果">
            <TaskResult task={task} onRefresh={onRefresh} />
          </Panel>
          </div>
          ) : null}
        </div>
      </section>
    </motion.section>
  );
}

function ProductImageVideoWorkspace({
  images,
  productName,
  sellingPoints,
  aspectRatio,
  provider,
  submitting,
  promptLoading,
  promptError,
  promptMeta,
  segmentTasks,
  mergedVideo,
  merging,
  mergeError,
  onBackHome,
  onImages,
  onRemoveImage,
  onPromptChange,
  onAutoPrompt,
  onProductName,
  onSellingPoints,
  onAspectRatio,
  onProvider,
  onSubmit,
  onRefreshSegment,
  onMerge
}: {
  images: ProductMotionImage[];
  productName: string;
  sellingPoints: string;
  aspectRatio: string;
  provider: string;
  submitting: boolean;
  promptLoading: boolean;
  promptError: string;
  promptMeta: string;
  segmentTasks: ProductVideoSegmentTask[];
  mergedVideo: ImageAsset | null;
  merging: boolean;
  mergeError: string;
  onBackHome: () => void;
  onImages: (files: File[]) => void;
  onRemoveImage: (index: number) => void;
  onPromptChange: (index: number, prompt: string) => void;
  onAutoPrompt: () => void;
  onProductName: (value: string) => void;
  onSellingPoints: (value: string) => void;
  onAspectRatio: (value: string) => void;
  onProvider: (value: string) => void;
  onSubmit: () => void;
  onRefreshSegment: (segment: ProductVideoSegmentTask) => void;
  onMerge: () => void;
}) {
  const [activeStep, setActiveStep] = useState<"upload" | "review" | "generate">("upload");
  const [promptsConfirmed, setPromptsConfirmed] = useState(false);
  const totalDuration = images.length * 5;
  const briefReady = Boolean(productName.trim() && sellingPoints.trim());
  const promptsReady = images.length > 0 && images.every((image) => image.prompt.trim());
  const uploadReady = images.length > 0 && images.length <= 6 && briefReady;
  const canSubmit = uploadReady && promptsReady && promptsConfirmed && !submitting;
  const steps = [
    { id: "upload", label: "上传产品图", complete: uploadReady, accessible: true },
    { id: "review", label: "确认提示词", complete: promptsReady && promptsConfirmed, accessible: uploadReady },
    { id: "generate", label: "生成视频", complete: Boolean(mergedVideo), accessible: promptsReady && promptsConfirmed }
  ];

  useEffect(() => {
    setPromptsConfirmed(false);
  }, [images.length, productName, sellingPoints]);

  return (
    <motion.section className="imageVideoWorkbench" {...fadeUp}>
      <aside className="sideNav imageVideoSide">
        <button className="secondary compact backMode" onClick={onBackHome}>切换功能</button>
        <div className="sideNavHeader">
          <span>Image to Video</span>
          <strong>产品图生视频</strong>
        </div>
        <WorkflowNav steps={steps} activeStep={activeStep} onChange={(value) => setActiveStep(value as typeof activeStep)} />
        <div className="miniStats">
          <div><span>图片数量</span><strong>{images.length}/6</strong></div>
          <div><span>视频时长</span><strong>{totalDuration || 0}s</strong></div>
          <div><span>单图时长</span><strong>5s</strong></div>
        </div>
      </aside>

      <section className="imageVideoMain">
        <div className="stepStack">
          {activeStep === "upload" ? (
          <Panel icon={<Upload />} eyebrow="Step 01" title="上传产品图与卖点">
            <FileDrop
              accept="image/*"
              multiple
              icon={<Upload size={20} />}
              title={images.length ? `已上传 ${images.length} 张产品图` : "上传 1-6 张产品图"}
              description="支持 PNG JPG WEBP，每张图片生成 5 秒轻运镜片段"
              onFiles={onImages}
            />
            <div className="productVideoBrief">
              <label className="field">
                <span>商品名称</span>
                <input value={productName} onChange={(event) => onProductName(event.target.value)} placeholder="例如：婴儿防摔蚊帐" />
              </label>
              <label className="field">
                <span>核心卖点</span>
                <textarea value={sellingPoints} onChange={(event) => onSellingPoints(event.target.value)} placeholder="写 2-5 个卖点，系统会嵌入到每张图的运镜说明里" />
              </label>
            </div>
            <div className="inlineActions">
              <button className="primary" disabled={!uploadReady} onClick={() => setActiveStep("review")}>下一步</button>
            </div>
            {!uploadReady ? <p className="notice">请上传 1-6 张产品图，并填写商品名称和核心卖点。</p> : null}
          </Panel>
          ) : null}

          {activeStep === "review" ? (
          <Panel icon={<Captions />} eyebrow="Step 02" title="自动写提示词并确认">
            {images.length ? (
              <>
                <div className="promptGenerateBar">
                  <div>
                    <strong>{promptsReady ? "提示词已生成，请审核确认" : "先自动写提示词，再审核修改"}</strong>
                    <span>{promptMeta || "Gemini 会根据产品图、商品名称和卖点，为每张图写 5 秒运镜提示词。"}</span>
                  </div>
                  <button className="primary compact" disabled={!briefReady || promptLoading} onClick={onAutoPrompt}>
                    {promptLoading ? <LoaderCircle className="spin" size={15} /> : <Sparkles size={15} />}
                    自动写提示词
                  </button>
                </div>
                {!briefReady ? <p className="notice">请先填写商品名称和核心卖点，再点击自动写提示词。</p> : null}
                {promptError ? <p className="error">{promptError}</p> : null}
                <div className="imagePromptList">
                  {images.map((image, index) => (
                    <article className="imagePromptItem" key={`${image.name}-${index}`}>
                      <img src={image.dataUrl} alt={image.name} />
                      <div>
                        <div className="imagePromptTop">
                          <strong>图片 {index + 1}</strong>
                          <button className="iconButton" onClick={() => onRemoveImage(index)} title="删除">
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <textarea
                          value={image.prompt}
                          onChange={(event) => {
                            setPromptsConfirmed(false);
                            onPromptChange(index, event.target.value);
                          }}
                          placeholder="点击“自动写提示词”后会生成；也可以手动填写这一张图的 5 秒运镜或动作提示词"
                        />
                      </div>
                    </article>
                  ))}
                </div>
                <div className="inlineActions">
                  <button className="secondary" onClick={() => setActiveStep("upload")}>上一步</button>
                  <button className={promptsConfirmed ? "primary confirmed" : "primary"} disabled={!promptsReady} onClick={() => setPromptsConfirmed(true)}>
                    <Check size={16} />
                    {promptsConfirmed ? "已确认" : "确认提示词"}
                  </button>
                  <button className="primary" disabled={!promptsConfirmed} onClick={() => setActiveStep("generate")}>下一步</button>
                </div>
              </>
            ) : (
              <div className="empty">上传产品图，并填写商品名称和卖点后，这里会出现“自动写提示词”按钮和每张图的可编辑提示词。</div>
            )}
          </Panel>
          ) : null}

          {activeStep === "generate" ? (
          <div className="pageGrid imageVideoGrid">
          <Panel icon={<Sparkles />} eyebrow="Generate" title="生成设置">
            <div className="controls">
              <Select label="出图比例" value={aspectRatio} options={["9:16", "1:1", "16:9"]} onChange={onAspectRatio} />
              <Select
                label="API 供应商"
                value={provider}
                options={videoProviders.map((item) => item.value)}
                labels={Object.fromEntries(videoProviders.map((item) => [item.value, item.label]))}
                onChange={onProvider}
              />
            </div>
            <div className="durationHint productVideoDuration">
              计划总时长：{totalDuration || 0} 秒（{images.length || 0} 张 × 5 秒）。系统会逐张图片提交 5 秒片段，全部完成后自动合并。
            </div>
            <button className="primary generateButton" disabled={!canSubmit} onClick={onSubmit}>
              {submitting ? <LoaderCircle className="spin" size={18} /> : <Play size={18} />}
              生成产品视频
            </button>
            {!canSubmit ? <p className="notice">请先确认逐图提示词。</p> : null}
          </Panel>

          <Panel icon={<Play />} eyebrow="Output" title="生成结果">
            <ProductVideoResult
              tasks={segmentTasks}
              mergedVideo={mergedVideo}
              merging={merging}
              mergeError={mergeError}
              onRefreshSegment={onRefreshSegment}
              onMerge={onMerge}
            />
          </Panel>
          </div>
          ) : null}
        </div>
      </section>
    </motion.section>
  );
}

function NineGridStoryboardPreview({ image, generated }: { image?: ImageAsset | null; generated?: boolean }) {
  if (generated && image) {
    return (
      <div className="generatedNineGridPreview">
        <img src={image.dataUrl} alt="Nano Banana Pro 生成的九宫格分镜" />
        <span>云雾 Nano Banana Pro 生成的 3x3 九宫格分镜</span>
      </div>
    );
  }

  return (
    <div className="nineGridPreview">
      {Array.from({ length: 9 }).map((_, index) => (
        <div className="nineGridCell" key={index}>
          {image ? <img src={image.dataUrl} alt={`九宫格分镜 ${index + 1}`} /> : null}
          <span>Frame {index + 1}</span>
        </div>
      ))}
    </div>
  );
}

function FrameSequencePreview({ images }: { images: ImageAsset[] }) {
  return (
    <div className="frameSequencePreview">
      {images.map((image, index) => (
        <article key={`${image.name}-${index}`}>
          <img src={image.dataUrl} alt={`关键帧 ${index + 1}`} />
          <strong>{index === 0 ? "首帧" : index === images.length - 1 ? "尾帧" : `关键帧 ${index + 1}`}</strong>
        </article>
      ))}
    </div>
  );
}

function PageIntro({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div className="pageIntro">
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}

function StepPager({
  activeStepIndex,
  total,
  canGoNext,
  nextHint,
  isLast,
  canSubmit,
  submitting,
  onBack,
  onNext,
  onSubmit
}: {
  activeStepIndex: number;
  total: number;
  canGoNext: boolean;
  nextHint: string;
  isLast: boolean;
  canSubmit: boolean;
  submitting: boolean;
  onBack: () => void;
  onNext: () => void;
  onSubmit: () => void;
}) {
  return (
    <div className="stepPager">
      <div>
        <strong>
          第 {activeStepIndex + 1} 步 / 共 {total} 步
        </strong>
        {nextHint ? <span>{nextHint}</span> : <span>设置完成后进入下一步。</span>}
      </div>
      <div className="pagerActions">
        <button className="secondary" disabled={activeStepIndex === 0} onClick={onBack}>
          上一步
        </button>
        {isLast ? (
          <button className="primary" disabled={!canSubmit} onClick={onSubmit}>
            {submitting ? <LoaderCircle className="spin" size={18} /> : <Play size={18} />}
            开始复刻生成
          </button>
        ) : (
          <button className="primary" disabled={!canGoNext} onClick={onNext}>
            下一步
          </button>
        )}
      </div>
    </div>
  );
}

function Panel({ icon, eyebrow, title, children }: { icon: React.ReactNode; eyebrow?: string; title: string; children: React.ReactNode }) {
  return (
    <motion.section className="panel" whileHover={{ y: -2 }} transition={{ duration: 0.22 }}>
      <div className="panelTitle">
        <span>{icon}</span>
        <div>
          {eyebrow ? <small>{eyebrow}</small> : null}
          <h2>{title}</h2>
        </div>
      </div>
      {children}
    </motion.section>
  );
}

function Segmented({ value, options, onChange }: { value: string; options: Array<{ value: string; label: string; disabled?: boolean }>; onChange: (value: string) => void }) {
  return (
    <div className="segmented">
      {options.map((option) => (
        <button key={option.value} className={value === option.value ? "active" : ""} disabled={option.disabled} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Select({ label, value, options, labels, suffix, onChange }: { label: string; value: string; options: string[]; labels?: Record<string, string>; suffix?: string; onChange: (value: string) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {labels?.[option] || option}
            {suffix || ""}
          </option>
        ))}
      </select>
    </label>
  );
}

function FileDrop({ accept, multiple, icon, title, description, onFiles }: { accept: string; multiple?: boolean; icon: React.ReactNode; title: string; description: string; onFiles: (files: File[]) => void }) {
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    if (files.length) onFiles(files);
  }

  return (
    <label className="drop">
      <input type="file" accept={accept} multiple={multiple} onChange={handleChange} />
      <span className="dropIcon">{icon}</span>
      <strong>{title}</strong>
      <small>{description}</small>
    </label>
  );
}

function PreviewGrid({ images, onRemove }: { images: ImageAsset[]; onRemove: (index: number) => void }) {
  if (!images.length) return null;
  return (
    <div className="previewList">
      {images.map((image, index) => (
        <div className="previewItem" key={`${image.name}-${index}`}>
          <img src={image.dataUrl} alt={image.name} />
          <span>{image.name}</span>
          <button onClick={() => onRemove(index)} title="删除">
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

function SegmentList({ segments, selected, loading, onReverse }: { segments: VideoSegment[]; selected: number[]; loading: boolean; onReverse: (index: number) => void }) {
  if (!segments.length) return null;
  return (
    <div className="segments">
      {segments.map((segment, index) => (
        <article className={selected.includes(index) ? "segment active" : "segment"} key={segment.name}>
          <video src={segment.dataUrl} controls playsInline preload="metadata" />
          <div className="segmentMeta">
            <strong>第 {index + 1} 段</strong>
            <span>
              {formatTime(segment.startSeconds)} - {formatTime(segment.endSeconds)}
            </span>
          </div>
          <button className="pickSegment" disabled={loading} onClick={() => onReverse(index)}>
            {loading && selected.includes(index) ? "反推中..." : selected.includes(index) ? "已选中" : "加入复刻"}
          </button>
        </article>
      ))}
    </div>
  );
}

function LiveProgress({ message }: { message: string }) {
  return (
    <div className="liveProgress">
      <LoaderCircle className="spin" size={16} />
      <span>{message}</span>
      <div className="liveTrack">
        <div />
      </div>
    </div>
  );
}

function TaskResult({ task, onRefresh }: { task: TaskState; onRefresh: () => void }) {
  if (!task.status) return <div className="empty">提交后会在这里显示任务状态和生成视频。</div>;
  const progress = task.status === "succeeded" ? 100 : task.status === "failed" ? 0 : 35;

  return (
    <div className="result">
      <div className="resultLine">
        <span>状态：{task.status}</span>
        {task.taskId ? <code>{task.taskId}</code> : null}
        {task.taskId ? (
          <button className="iconButton" onClick={onRefresh} title="刷新状态">
            <RefreshCw size={16} />
          </button>
        ) : null}
      </div>
      <div className="progressTrack">
        <div className={`progressFill ${task.status !== "succeeded" && task.status !== "failed" ? "indeterminate" : ""}`} style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
      </div>
      <div className="progressText">{task.status === "succeeded" ? "生成完成" : task.status === "failed" ? "生成失败" : "生成中 · 等待服务商结果"}</div>
      {task.error ? <p className="error">{task.error}</p> : null}
      {stalledTaskMessage(task) ? <p className="notice">{stalledTaskMessage(task)}</p> : null}
      {task.videoUrl ? (
        <>
          <video className="video resultVideo" src={task.videoUrl} controls playsInline />
          <a className="downloadButton subtleDownload" href={proxiedVideoUrl(task.videoUrl)} target="_blank" rel="noreferrer">
            打开完整视频
          </a>
        </>
      ) : (
        <div className="progressBox">{task.status === "failed" ? "任务失败" : "等待 GrsAI 返回视频地址"}</div>
      )}
    </div>
  );
}

function proxiedVideoUrl(url: string) {
  if (!/^https?:\/\//i.test(url)) return url;
  return `/api/proxy-video?url=${encodeURIComponent(url)}`;
}

function ProductVideoResult({
  tasks,
  mergedVideo,
  merging,
  mergeError,
  onRefreshSegment,
  onMerge
}: {
  tasks: ProductVideoSegmentTask[];
  mergedVideo: ImageAsset | null;
  merging: boolean;
  mergeError: string;
  onRefreshSegment: (segment: ProductVideoSegmentTask) => void;
  onMerge: () => void;
}) {
  if (!tasks.length) return <div className="empty">提交后会在这里显示每张产品图的 5 秒片段状态和最终合并视频。</div>;
  const sortedTasks = tasks.slice().sort((a, b) => a.index - b.index);
  const allSucceeded = sortedTasks.every((task) => task.status === "succeeded" && task.videoUrl);

  return (
    <div className="productVideoResult">
      <div className="segmentTaskList">
        {sortedTasks.map((task) => {
          const progress = task.status === "succeeded" ? 100 : task.status === "failed" ? 0 : 35;
          return (
            <article className={task.status === "failed" ? "segmentTask failed" : "segmentTask"} key={`${task.imageName}-${task.index}`}>
              <div className="segmentTaskTop">
                <div>
                  <strong>第 {task.index + 1} 段</strong>
                  <span>{task.imageName}</span>
                </div>
                <div className="segmentTaskStatus">
                  <span>{formatTaskStatus(task.status)}</span>
                  {task.taskId ? (
                    <button className="iconButton" onClick={() => onRefreshSegment(task)} title="刷新状态">
                      <RefreshCw size={14} />
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="progressTrack compactTrack">
                <div className={`progressFill ${task.status !== "succeeded" && task.status !== "failed" ? "indeterminate" : ""}`} style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
              </div>
              <p>{task.prompt}</p>
              {task.error ? <p className="error">{task.error}</p> : null}
              {task.videoUrl ? <video className="segmentPreviewVideo" src={task.videoUrl} controls playsInline /> : null}
            </article>
          );
        })}
      </div>

      <div className="mergedResult">
        <div className="mergedHeader">
          <div>
            <strong>最终合并视频</strong>
            <span>{allSucceeded ? "所有片段已完成，可合并或下载最终视频。" : "等待所有 5 秒片段完成后自动合并。"}</span>
          </div>
          <button className="secondary compact" disabled={!allSucceeded || merging} onClick={onMerge}>
            {merging ? <LoaderCircle className="spin" size={15} /> : <Film size={15} />}
            合并视频片段
          </button>
        </div>
        {mergeError ? <p className="error">{mergeError}</p> : null}
        {mergedVideo ? (
          <>
            <video className="video resultVideo" src={mergedVideo.dataUrl} controls playsInline />
            <a className="downloadButton" href={mergedVideo.dataUrl} download={mergedVideo.name || "product-video-merged.mp4"}>
              下载合并视频
            </a>
          </>
        ) : (
          <div className="progressBox">{merging ? "正在合并视频片段..." : allSucceeded ? "可手动点击合并视频片段。" : "等待片段生成完成"}</div>
        )}
      </div>
    </div>
  );
}

function fileToAsset(file: File, options?: { maxDimension?: number; quality?: number }): Promise<ImageAsset> {
  if (options?.maxDimension && file.type.startsWith("image/")) {
    return compressImageToAsset(file, options);
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, mimeType: file.type, dataUrl: String(reader.result) });
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function prepareAssetsForApi(assets: ImageAsset[], options: { maxBytes?: number; maxDimension?: number } = {}) {
  const maxBytes = options.maxBytes ?? 520_000;
  const maxDimension = options.maxDimension ?? 900;
  return Promise.all(
    assets.map(async (asset) => {
      if (!asset.mimeType.startsWith("image/")) return asset;
      const approxBytes = Math.ceil((asset.dataUrl.length * 3) / 4);
      if (approxBytes <= maxBytes) return asset;
      return compressDataUrlAsset(asset, { maxBytes, maxDimension });
    })
  );
}

async function safeResponseJson(response: Response) {
  const contentType = response.headers.get("content-type") || "";
  const text = await response.text();
  if (!text.trim()) return {} as Record<string, string>;
  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(text);
    } catch {
      return { error: "接口返回了无效 JSON。" };
    }
  }
  try {
    return JSON.parse(text);
  } catch {
    const plain = text
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 220);
    return {
      error: plain
        ? `接口没有返回 JSON，而是返回了 HTML 页面：${plain}`
        : "接口没有返回 JSON，而是返回了 HTML 页面。可能是 Vercel 函数异常、路由未命中或部署未生效。"
    };
  }
}

function compressImageToAsset(file: File, { maxDimension = 1280, quality = 0.78 }: { maxDimension?: number; quality?: number }): Promise<ImageAsset> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("图片压缩失败。"));
        return;
      }
      context.drawImage(image, 0, 0, width, height);
      const mimeType = "image/webp";
      resolve({
        name: file.name.replace(/\.[^.]+$/, ".webp"),
        mimeType,
        dataUrl: canvas.toDataURL(mimeType, quality)
      });
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("图片读取失败。"));
    };
    image.src = objectUrl;
  });
}

function compressDataUrlAsset(asset: ImageAsset, { maxBytes, maxDimension }: { maxBytes: number; maxDimension: number }): Promise<ImageAsset> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("图片压缩失败。"));
        return;
      }
      context.drawImage(image, 0, 0, width, height);
      let quality = 0.68;
      let dataUrl = canvas.toDataURL("image/webp", quality);
      while (Math.ceil((dataUrl.length * 3) / 4) > maxBytes && quality > 0.38) {
        quality -= 0.1;
        dataUrl = canvas.toDataURL("image/webp", quality);
      }
      resolve({
        name: asset.name.replace(/\.[^.]+$/, ".webp"),
        mimeType: "image/webp",
        dataUrl
      });
    };
    image.onerror = () => reject(new Error("图片读取失败。"));
    image.src = asset.dataUrl;
  });
}

function formatTime(seconds: number) {
  const safeSeconds = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const rest = safeSeconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

function formatClientError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : String(error || "");
  if (/Failed to fetch|Load failed|NetworkError|ERR_CONNECTION_REFUSED/i.test(message)) {
    return "本地服务连接失败。请确认 3012 服务正在运行，然后刷新页面再点生成。";
  }
  return message || fallback;
}

function formatTransientStatusError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error || "");
  if (/503|502|504|Service Temporarily Unavailable|Bad Gateway|Gateway Timeout|nginx|Failed to fetch|fetch failed|Load failed|NetworkError/i.test(message)) {
    return "上游状态查询暂时不可用，任务不一定失败。请稍后刷新状态。";
  }
  return message || "本次状态查询失败，请稍后刷新。";
}

function clampDuration(seconds: number) {
  return Math.max(5, Math.min(30, Math.round(seconds)));
}

function estimateProgress(status?: string, current = 0) {
  if (status === "queued") return Math.max(current, 12);
  if (status === "running" || status === "unknown") return Math.min(92, Math.max(current + 6, 20));
  if (status === "succeeded") return 100;
  if (status === "failed") return current;
  return Math.max(current, 8);
}

function nextTaskProgress(status: string | undefined, upstreamProgress: unknown, current: TaskState) {
  if (typeof upstreamProgress === "number" && upstreamProgress > 0) return upstreamProgress;
  return status === "succeeded" ? 100 : undefined;
}

function nextSameProgressCount(status: string | undefined, upstreamProgress: unknown, current: TaskState) {
  if (status !== "running" || typeof upstreamProgress !== "number") return 0;
  return current.lastProgress === upstreamProgress ? (current.sameProgressCount || 0) + 1 : 0;
}

function stalledTaskMessage(task: TaskState) {
  if (task.status !== "running") return "";
  if ((task.sameProgressCount || 0) < 8) return "";
  const progress = typeof task.lastProgress === "number" ? `${task.lastProgress}%` : "当前进度";
  return `上游视频模型长时间停在 ${progress}，通常是 Apimart/Seedance 排队或任务卡住。可以继续等待，或重新提交一次任务。`;
}

function formatTaskStatus(status?: string) {
  if (status === "waiting") return "等待提交";
  if (status === "submitting") return "提交中";
  if (status === "queued") return "排队中";
  if (status === "running" || status === "unknown") return "生成中";
  if (status === "succeeded") return "已完成";
  if (status === "failed") return "失败";
  return "未开始";
}

function buildLocalRemixPrompt({
  selectedSegmentIndexes,
  videoSegments,
  productName,
  sellingPoints,
  audience,
  finalDuration,
  style,
  structure,
  presenterMode
}: {
  selectedSegmentIndexes: number[];
  videoSegments: VideoSegment[];
  productName: string;
  sellingPoints: string;
  audience: string;
  finalDuration: number;
  style: string;
  structure: string;
  presenterMode: string;
}) {
  const selected = selectedSegmentIndexes.map((index) => ({ index, segment: videoSegments[index] })).filter((item) => item.segment);
  const segmentText = selected.length
    ? selected
        .map(({ index, segment }, order) => {
          const seconds = Math.max(1, Math.round(segment.endSeconds - segment.startSeconds));
          return `第 ${order + 1} 组镜头参考原视频第 ${index + 1} 段，约 ${seconds} 秒：复刻该段的开场方式、镜头切换节奏、主体入镜顺序、近景/细节/场景切换、字幕出现位置和结尾动作。`;
        })
        .join("\n")
    : "尚未选择片段；请先拆分并选择需要复刻的视频段。";

  return [
    `生成一个 ${finalDuration} 秒的${style}商品短视频，目标人群：${audience || "电商用户"}。`,
    `原视频结构必须复刻为：${structure}。`,
    `讲解方式：${describePresenterMode(presenterMode)}。`,
    segmentText,
    `新视频主角商品：${productName || "我上传的商品"}。`,
    `需要嵌入的卖点：${sellingPoints || "根据商品图提炼核心卖点"}。`,
    "优先级：以反推分镜和原视频节奏为主；如果卖点和原视频结构冲突，不改变镜头结构，只把卖点改写成字幕、口播、细节特写或结尾行动提示插入进去。",
    "整体要求：尽量复刻原视频的内容结构、镜头顺序、画面节奏和字幕位置，不要自由创作成完全不同的视频；只把原视频中的商品主体替换为我的产品图。"
  ].join("\n");
}

function buildAutoImageMotionPrompt(index: number, total: number, productName: string, sellingPoints: string) {
  const motions = [
    "缓慢推进到商品主体，轻微景深变化，突出正面轮廓和材质",
    "轻微从左到右横移，保持商品居中，展示侧面结构和体积感",
    "做一个细节近景推进，强调关键部件、纹理、接口或做工",
    "从稍远处平滑推近到使用场景，表现产品在真实环境中的存在感",
    "轻微俯拍下移到平视角度，制造开箱或陈列展示的高级感",
    "慢速拉远收束，保留商品完整外观，并为结尾字幕留出空间"
  ];
  const product = productName || "这款产品";
  const points = sellingPoints || "结合图片自动提炼 1 个核心卖点";
  return [
    `第 ${index + 1}/${total} 张图，生成 5 秒产品视频片段。`,
    `画面主体：${product}，必须保持商品真实外观、颜色、材质和结构，不要改形变。`,
    `动作/运镜：${motions[index % motions.length]}，动作幅度小、稳定、适合电商展示。`,
    `卖点嵌入：${points}。只用简短字幕或旁白表达，不要遮挡商品。`,
    "风格：干净、真实、专业的产品短视频，不出现真人脸部，不生成无关场景。"
  ].join("\n");
}

function buildProductImageVideoPrompt({
  images,
  productName,
  sellingPoints,
  duration,
  startIndex = 0
}: {
  images: Array<{ name?: string; prompt: string }>;
  productName: string;
  sellingPoints: string;
  duration: number;
  startIndex?: number;
}) {
  const shotText = images
    .map((image, index) => {
      const globalIndex = startIndex + index;
      return [`镜头 ${globalIndex + 1}：生成独立 5 秒片段，使用第 ${globalIndex + 1} 张产品图。`, image.prompt].join("\n");
    })
    .join("\n\n");
  return [
    `生成一个 ${duration} 秒产品图生视频。`,
    `商品名称：${productName || "上传的产品"}`,
    `核心卖点：${sellingPoints || "根据产品图片提炼并用短字幕表达"}`,
    "整体结构：按上传图片顺序串联，每张图片独立生成 5 秒片段，片段之间用干净的硬切或轻微淡入淡出连接。",
    "每张图片只做微小运镜或简单产品展示动作，不要大幅变形，不要改变商品真实结构。",
    "逐图分镜：",
    shotText,
    "强约束：视频主角必须始终是上传的产品图；保持颜色、材质、比例和关键结构准确；不要生成真人正脸、品牌侵权元素或无关道具。"
  ].join("\n");
}

function buildNineGridStoryboardPrompt(productName: string, sellingPoints: string, duration: number, hasConfirmedStoryboard = false) {
  const product = productName || "上传的产品";
  const points = sellingPoints || "根据产品图提炼材质、功能、设计感和核心卖点";
  const strategy = buildNineGridVideoStrategy(productName, sellingPoints);
  return [
    `生成一个 ${duration} 秒的九宫格产品视频。`,
    "核心逻辑：视频主体必须来自第一步上传的原始产品图；已确认的九宫格分镜只作为镜头结构、构图、场景方向和运镜路径参考，不能把九宫格合成图当成最终视频主体直接搬进画面。",
    hasConfirmedStoryboard
      ? "已确认九宫格分镜：请参考用户确认过的 3x3 分镜逻辑，把它转化为连续视频的镜头设计；但最终视频里的产品主体仍然必须是原始产品图。"
      : "九宫格分镜尚未生成或确认时，请按下面的 9 帧结构自行规划；最终视频里的产品主体仍然必须是原始产品图。",
    "镜头按 1→2→3→4→5→6→7→8→9 的顺序运动、切换和推进。",
    `产品名称：${product}`,
    `卖点：${points}`,
    "必须使用第一步上传的 1-4 张产品图作为唯一产品主体参考。第一张是主外观参考，其余图片用于补充侧面、背面、细节、材质和使用场景信息。",
    "如果用户填写了卖点，九宫格镜头必须围绕卖点组织：每个关键卖点至少要通过一个镜头的动作、细节、场景或字幕被体现。",
    "产品外观、品牌、包装设计、材质、比例、颜色、结构和识别特征必须在所有镜头中保持一致。",
    "九宫格分镜的作用：只用于参考每一镜的景别、构图、场景氛围、镜头角度、视觉节奏和转场顺序，不用于替代或覆盖原始产品图。",
    `分镜策略：${strategy.summary}`,
    `人物/体验规则：${strategy.humanPolicy}`,
    "九宫格分镜逻辑：",
    ...strategy.frames.map((frame, index) => `FRAME ${index + 1}：${frame}`),
    "运镜要求：每一格转化为一个短镜头，使用轻微推近、横移、拉远、旋转、景深变化或淡入淡出连接，不要剧烈运动。",
    "画面风格：超高质量商业棚拍，真实相机感，不同镜头角度和景别，受控景深、精准布光、真实材质和反射。色彩、光线逻辑、情绪和视觉语言在全片保持一致。",
    "输出要求：不要输出带边框的拼图画面，不要把 3x3 九宫格图片直接作为视频画面，不要水印，不要无关文字。视频应该像从九宫格分镜自然演化成一条高级产品短片。",
    "强约束：产品必须清晰可识别；不生成真人正脸、儿童、隐私信息、侵权品牌；卖点只作为画面细节、旁白或字幕嵌入，不能破坏九宫格分镜结构。"
  ].join("\n");
}

function buildNineGridVideoStrategy(productName: string, sellingPoints: string) {
  const text = `${productName || ""} ${sellingPoints || ""}`.toLowerCase();
  const needsHumanUse = /婴儿|宝宝|儿童|母婴|穿|戴|床|睡|防摔|蚊帐|座椅|背包|鞋|服|衣|包|杯|水壶|厨房|护肤|美妆|清洁|工具|支架|车载|使用|体验|安装|操作|收纳|家用|户外|运动|宠物/.test(text);
  const privacySensitive = /婴儿|宝宝|儿童|母婴|孩子|小孩|新生儿|幼儿/.test(text);
  const homeUse = /床|睡|蚊帐|防摔|家用|厨房|收纳|清洁|桌面|卧室|客厅|浴室/.test(text);
  const wearable = /穿|戴|鞋|服|衣|包|背包|帽|手套|眼镜|首饰|项链|手表/.test(text);
  const vehicleOrTool = /车载|支架|安装|工具|充电|磁吸|固定|底座/.test(text);

  if (needsHumanUse) {
    const context = homeUse ? "家庭/卧室/桌面使用场景" : wearable ? "佩戴、携带或日常使用场景" : vehicleOrTool ? "安装、手部操作或车内/桌面使用场景" : "符合产品品类的真实体验场景";
    return {
      summary: `体验型九宫格：产品需要通过 ${context} 展示使用价值，不能只做静物展示。`,
      humanPolicy: privacySensitive
        ? "可以出现成人手部、照护者背影或局部身体，不出现儿童正脸和可识别真人。"
        : "可以出现手部、局部身体、背影或通用虚拟模特，不出现可识别真人正脸。",
      frames: [
        "正面英雄镜头，先明确产品完整外观和主卖点。",
        "关键功能细节特写，突出材质、结构、安全、舒适或使用部位。",
        `产品进入${context}，让用户一眼知道它在哪里使用。`,
        "手部或局部身体开始操作/摆放/佩戴/安装产品，动作清楚，不出现真人正脸。",
        "展示核心使用步骤，说明产品如何解决痛点，动作幅度小但信息明确。",
        "侧面或半远景展示尺寸、稳定性、舒适度、适配关系或收纳效果。",
        "极近细节镜头，结合手部或道具给出尺度，强调一个最强卖点。",
        "高级体验场景镜头，产品正在被使用，画面干净、有电商大片质感。",
        "宽幅收束镜头，展示使用后的完整效果或准备就绪状态，形成结尾 CTA 感。"
      ]
    };
  }

  return {
    summary: "展示型九宫格：以高级产品静物、材质、包装、结构和商业视觉为主。",
    humanPolicy: "不需要人物；如需比例参考，只允许最小化手部或道具，不出现可识别真人。",
    frames: [
      "正面英雄镜头，干净棚拍，产品居中，背景中性。",
      "中心细节特写，聚焦标签、纹理、材质、印刷或功能细节。",
      "品类适配场景，保持棚拍和设计感。",
      "最小化互动镜头，可用手部或道具轻微承接，不出现真人正脸。",
      "等距几何构图，排列精准、干净、对称。",
      "悬浮或轻微倾斜展示，突出轮廓和包装。",
      "极近细节镜头，聚焦标签、边缘、纹理或关键卖点。",
      "大胆高级棚拍镜头，构图更有视觉冲击。",
      "宽幅收束镜头，精致设计师场景，干净道具和受控布光。"
    ]
  };
}

function buildFrameLinkImagePrompt(index: number, total: number, productName: string, sellingPoints: string) {
  return [
    `第 ${index + 1}/${total} 张关键帧。`,
    `产品：${productName || "上传的产品"}。`,
    `卖点：${sellingPoints || "根据图片提炼"}。`,
    "保持该图片中的产品外观、构图关系、材质和颜色，用作视频连续过渡中的一个关键帧。"
  ].join("\n");
}

function buildFrameLinkPrompt(images: ImageAsset[], productName: string, sellingPoints: string, duration: number) {
  const product = productName || "上传的产品";
  const points = sellingPoints || "根据图片提炼核心卖点";
  const frameLines = images.length
    ? images.map((image, index) => `关键帧 ${index + 1}：${image.name}，作为第 ${index + 1} 个画面节点。`).join("\n")
    : "尚未上传图片。";
  return [
    `生成一个 ${duration} 秒首尾帧相连的产品视频。`,
    `产品名称：${product}`,
    `卖点：${points}`,
    `上传图片数量：${images.length} 张。按上传顺序作为关键帧，从第 1 张平滑过渡到最后 1 张。`,
    "关键帧列表：",
    frameLines,
    "视频结构：开头严格贴近第 1 张图，中间依次过渡到后续图片，结尾严格贴近最后 1 张图。",
    "过渡方式：轻微推近、横移、拉远、景深变化、细节变焦、柔和淡入淡出；镜头必须连续，不要突然换成无关画面。",
    "商品约束：所有帧里的产品外观、颜色、材质、结构、比例保持稳定，不要变形，不要换产品，不要出现无关品牌。",
    "字幕/卖点：只用简短字幕或旁白表达卖点，不要遮挡产品主体。",
    "不要出现真人正脸、儿童、隐私信息、水印、无关文字或版权品牌。"
  ].join("\n");
}

function describePresenterMode(mode: string) {
  if (mode.includes("AI")) return "可以生成通用虚构 AI 模特讲解，模特必须是全新虚构人物，不能像参考视频中的真人，不能复刻真实人脸、声音、身份或品牌形象";
  if (mode.includes("手部")) return "不露脸手部讲解，画面用手部操作、产品细节和使用场景承接口播";
  if (mode.includes("字幕")) return "只做字幕讲解，不出现讲解人物，用产品镜头和场景镜头承接信息";
  return "旁白口播加字幕讲解，不要真人正脸出镜，画面用产品、手部、不露脸场景、桌面演示或使用场景承接讲解";
}
