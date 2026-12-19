/** Playground message in the conversation */
export interface PlaygroundMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
  reasoning_content?: string
}

/** Request payload sent to the Playground chat API */
export interface PlaygroundRequest {
  model: string
  messages: PlaygroundMessage[]
  max_tokens?: number
  temperature?: number
  top_p?: number
  stream?: boolean
}

/** Token usage returned by the Playground API (uses shortened keys: input/output) */
export interface PlaygroundUsage {
  input: number
  output: number
  latency_ms?: number
  provider?: string
  /** 本次请求计费成本（含缓存折扣，与 usage 行/组织预算同一口径） */
  cost?: number
  /** 上游 prompt-cache 读取 token（input 的子集，后端计费口径） */
  cache_read_tokens?: number
  /** 上游 prompt-cache 写入 token（input 的子集） */
  cache_creation_tokens?: number
  /** 容灾链执行记录（count>0 = 本次请求发生了路由切换） */
  fallback?: PlaygroundFallback
}

/** 容灾链单次尝试（服务端 FallbackEngine 执行记录） */
export interface PlaygroundFallbackAttempt {
  provider: string
  model: string
  success: boolean
  skipped?: boolean
  latency_ms?: number
  error_type?: string
  error?: string
  upstream_status?: number
  persistent?: boolean
}

export interface PlaygroundFallback {
  count: number
  attempts: PlaygroundFallbackAttempt[]
}

/** Non-streaming Playground response envelope */
export interface PlaygroundResponse {
  response: unknown
  model: string
  provider: string
  tokens: PlaygroundUsage
  latency_ms: number
  /** 容灾链执行记录（与 usage 事件同构） */
  fallback?: PlaygroundFallback
}

/** SSE stream result accumulated by the composable */
export interface PlaygroundStreamResult {
  fullContent: string
  reasoningContent: string
  usage: PlaygroundUsage | null
  aborted: boolean
}

/** Guardrail masking event from SSE stream */
export interface SSEGuardrailEvent {
  type: 'guardrail_masked'
  content: string
}

// --- Image Generation ---

/** Request payload for the Playground image generation API */
export interface PlaygroundImageRequest {
  model: string
  prompt: string
  n?: number
  size?: string
  quality?: string
}

/** Single image data from the image generation response */
export interface PlaygroundImageData {
  b64_json?: string
  url?: string
}

/** Response from the Playground image generation API */
export interface PlaygroundImageResponse {
  images: PlaygroundImageData[]
  model: string
  provider: string
  cost: number
}

/** A batch of generated images (stored in history) */
export interface ImageGenerationBatch {
  id: number
  prompt: string
  images: PlaygroundImageData[]
  model: string
  provider: string
  cost: number
}

// --- Text-to-Speech ---

/** Request payload for the Playground TTS API */
export interface PlaygroundTTSRequest {
  model: string
  input: string
  voice: string
  response_format?: string
  speed?: number
}

/** Response from the Playground TTS API */
export interface PlaygroundTTSResponse {
  /** data:<content-type>;base64,... — ready to feed an <audio> element */
  audio: string
  content_type: string
  model: string
  provider: string
  cost: number
}

/** A synthesized audio clip (in-session history) */
export interface PlaygroundTTSEntry {
  id: number
  input: string
  audio: string
  model: string
  provider: string
  cost: number
}

// --- Speech-to-Text ---

/** Extra options for the Playground transcription API */
export interface PlaygroundSTTOptions {
  /** BCP-47 hint, e.g. 'zh' / 'en'; empty = provider auto-detect */
  language?: string
  /** true = translate to English instead of transcribing the source language */
  translate?: boolean
}

/** Response from the Playground transcribe/translate API */
export interface PlaygroundSTTResponse {
  text: string
  language?: string
  duration?: number
  segments?: unknown[]
  model: string
  provider: string
  cost: number
}

// --- Video generation (async task) ---

/** Request payload for the Playground video API */
export interface PlaygroundVideoRequest {
  model: string
  prompt: string
  aspect_ratio?: string
  duration?: number
  /** base64 (no data: prefix), decoded size ≤ 10 MB */
  reference_image?: string
}

/** 上游视频任务（域内状态机：pending → processing → completed | failed） */
export interface PlaygroundVideoTask {
  task_id: string
  status: string
  video_url?: string
  thumbnail_url?: string
  error?: string
  usage?: {
    duration_seconds?: number
    resolution?: string
    cost?: number
  }
  model?: string
  provider_name?: string
}

// --- OpenAI Responses API ---

/** Request payload for the Playground Responses API */
export interface PlaygroundResponsesRequest {
  model: string
  input: string
  instructions?: string
  max_output_tokens?: number
  temperature?: number
  top_p?: number
  stream?: boolean
}

/**
 * 上游 Responses 响应的宽松形状（3A 原样透传 / 3B 翻译，字段大体同构）。
 * 非流式响应体是上游 JSON 原文，无 {data:...} 信封。
 */
export interface PlaygroundResponsesLike {
  id?: string
  usage?: {
    input_tokens?: number
    output_tokens?: number
  }
  output?: Array<{
    type?: string
    content?: Array<{ type?: string; text?: string }>
  }>
}

/** 一条 Responses 交互记录（会话内） */
export interface PlaygroundResponsesEntry {
  id: number
  input: string
  output: string
  usage?: { input?: number; output?: number }
}
