/**
 * Multi-Provider AI Fallback System for Fragpedia
 *
 * Provides resilient AI inference across multiple free providers with automatic failover.
 * Order: Groq → Kilo Code → AxForge → OpenRouter → OVHcloud → Vaaya → Cloudflare
 */

import OpenAI from "openai";

export interface ProviderConfig {
  name: string;
  baseURL: string;
  apiKeyEnv: string;
  models: ProviderModel[];
  requiresKey: boolean;
  rateLimit: { rpm: number; rpd: number };
  healthEndpoint?: string;
}

export interface ProviderModel {
  id: string;
  contextWindow: number;
  modality: "text" | "text+vision" | "multimodal";
  quality: number; // 1-10, higher = better for fragrance research
}

export interface AIRequest {
  model?: string;
  contents: string | any[];
  config?: {
    tools?: Array<{ googleSearch?: Record<string, never>; function?: any }>;
    responseMimeType?: string;
    temperature?: number;
    maxTokens?: number;
    topP?: number;
    systemInstruction?: string;
  };
}

export interface AIResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }>; role?: string };
    finishReason?: string;
    index?: number;
  }>;
  text?: string;
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
  modelVersion?: string;
  provider?: string;
  modelUsed?: string;
}

export interface ProviderHealth {
  provider: string;
  healthy: boolean;
  latencyMs?: number;
  error?: string;
  lastChecked: number;
}

// Provider configurations in priority order
export const PROVIDER_CONFIGS: ProviderConfig[] = [
  {
    name: "Groq",
    baseURL: "https://api.groq.com/openai/v1",
    apiKeyEnv: "GROQ_API_KEY",
    requiresKey: true,
    rateLimit: { rpm: 10, rpd: 100 },
    models: [
      { id: "openai/gpt-oss-120b", contextWindow: 131072, modality: "text", quality: 9 },
      { id: "qwen/qwen3.8-27b", contextWindow: 131072, modality: "text+vision", quality: 8 },
    ],
  },
  {
    name: "Kilo Code",
    baseURL: "https://api.kilo.ai/api/gateway",
    apiKeyEnv: "KILO_API_KEY",
    requiresKey: false, // Works without key
    rateLimit: { rpm: 200, rpd: 4800 },
    models: [
      { id: "nvidia/nemotron-3-ultra-550b-a55b:free", contextWindow: 1000000, modality: "text", quality: 9 },
      { id: "nvidia/nemotron-3.5-lightning:free", contextWindow: 1000000, modality: "text", quality: 8 },
      { id: "nvidia/nemotron-3.5-super-vl:free", contextWindow: 1000000, modality: "multimodal", quality: 8 },
      { id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", contextWindow: 262144, modality: "multimodal", quality: 7 },
      { id: "kilo-auto/free", contextWindow: 262144, modality: "text", quality: 6 },
    ],
  },
  {
    name: "AxForge",
    baseURL: "https://api.axforge.ai/v1",
    apiKeyEnv: "AXFORGE_API_KEY",
    requiresKey: true,
    rateLimit: { rpm: 60, rpd: 10000 }, // 3M tokens/30 days ≈ 10K req/day
    models: [
      { id: "qwen3.8-27b", contextWindow: 262144, modality: "text+vision", quality: 8 },
      { id: "qwen3.8-flash-next", contextWindow: 500000, modality: "text+vision", quality: 7 },
      { id: "glm-5.3-flash", contextWindow: 500000, modality: "text+vision", quality: 7 },
    ],
  },
  {
    name: "OpenRouter",
    baseURL: "https://openrouter.ai/api/v1",
    apiKeyEnv: "OPENROUTER_API_KEY",
    requiresKey: true,
    rateLimit: { rpm: 20, rpd: 50 },
    models: [
      { id: "google/gemma-4-26b-a4b-it:free", contextWindow: 262144, modality: "text+vision", quality: 7 },
      { id: "google/gemma-4-31b-it:free", contextWindow: 262144, modality: "text+vision", quality: 7 },
      { id: "nvidia/nemotron-3.5-lightning:free", contextWindow: 1000000, modality: "text", quality: 7 },
      { id: "nvidia/nemotron-3-ultra-550b-a55b:free", contextWindow: 1000000, modality: "text", quality: 7 },
    ],
  },
  {
    name: "OVHcloud",
    baseURL: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1",
    apiKeyEnv: "OVH_API_KEY",
    requiresKey: false, // Anonymous tier works
    rateLimit: { rpm: 2, rpd: 2880 }, // Anonymous: 2 RPM; with key: 400 RPM
    models: [
      { id: "Qwen3.5-397B-A17B", contextWindow: 262144, modality: "text+vision", quality: 8 },
      { id: "Meta-Llama-3_3-70B-Instruct", contextWindow: 131072, modality: "text", quality: 7 },
      { id: "Qwen3.8-27B", contextWindow: 262144, modality: "text+vision", quality: 7 },
    ],
  },
  {
    name: "Vaaya",
    baseURL: "https://vaaya.ai/api/llm/v1",
    apiKeyEnv: "VAAYA_API_KEY",
    requiresKey: true,
    rateLimit: { rpm: 30, rpd: 43200 },
    models: [
      { id: "openai/gpt-oss-120b:free", contextWindow: 131072, modality: "text", quality: 7 },
      { id: "deepseek/deepseek-v4-flash:free", contextWindow: 1000000, modality: "text", quality: 7 },
      { id: "google/gemma-4-26b-a4b-it:free", contextWindow: 262144, modality: "text+vision", quality: 7 },
    ],
  },
  {
    name: "Cloudflare Workers AI",
    baseURL: "", // Requires account ID in URL
    apiKeyEnv: "CF_API_TOKEN",
    requiresKey: true,
    rateLimit: { rpm: 100, rpd: 10000 }, // 10K neurons/day
    models: [
      { id: "@cf/meta/llama-3.3-70b-instruct-fp8-fast", contextWindow: 24576, modality: "text", quality: 6 },
      { id: "@cf/google/gemma-4-26b-a4b-it", contextWindow: 262144, modality: "text+vision", quality: 6 },
      { id: "@cf/meta/llama-4-scout-17b-16e-instruct", contextWindow: 131072, modality: "multimodal", quality: 6 },
    ],
  },
];

// Model quality ranking for fragrance research (higher = better)
const MODEL_QUALITY_OVERRIDE: Record<string, number> = {
  "openai/gpt-oss-120b": 9,
  "nvidia/nemotron-3-ultra-550b-a55b:free": 9,
  "qwen/qwen3.8-27b": 8,
  "qwen3.8-27b": 8,
  "nvidia/nemotron-3.5-lightning:free": 8,
  "nvidia/nemotron-3.5-super-vl:free": 8,
  "glm-5.3-flash": 7,
  "google/gemma-4-26b-a4b-it:free": 7,
  "Meta-Llama-3_3-70B-Instruct": 7,
  "Qwen3.5-397B-A17B": 8,
  "kilo-auto/free": 6,
  "openrouter/free": 5,
};

class MultiProviderAI {
  private clients: Map<string, OpenAI> = new Map();
  private healthCache: Map<string, ProviderHealth> = new Map();
  private rateLimitState: Map<string, { count: number; resetAt: number; dayCount: number; dayReset: number }> = new Map();
  private preferredModel: string | null = null;
  private preferredProvider: string | null = null;

  constructor() {
    this.initializeClients();
  }

  private initializeClients() {
    for (const provider of PROVIDER_CONFIGS) {
      const apiKey = process.env[provider.apiKeyEnv];
      if (provider.requiresKey && !apiKey) {
        console.log(`[MultiProvider] ${provider.name}: No API key (${provider.apiKeyEnv}), skipping`);
        continue;
      }

      const baseURL = provider.name === "Cloudflare Workers AI"
        ? `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/ai/v1`
        : provider.baseURL;

      if (!baseURL || baseURL.includes("undefined")) {
        console.log(`[MultiProvider] ${provider.name}: Invalid base URL, skipping`);
        continue;
      }

      this.clients.set(provider.name, new OpenAI({
        apiKey: apiKey || "anonymous", // OVHcloud anonymous tier
        baseURL,
        timeout: 30000,
        defaultHeaders: {
          "User-Agent": "fragpedia/1.0",
          ...(provider.name === "OpenRouter" ? {
            "HTTP-Referer": "https://fragpedia.app",
            "X-Title": "Fragpedia",
          } : {}),
        },
      }));
      console.log(`[MultiProvider] ${provider.name}: Client initialized`);
    }
  }

  /** Check if provider has available rate limit */
  private hasRateLimit(providerName: string): boolean {
    const config = PROVIDER_CONFIGS.find(p => p.name === providerName);
    if (!config) return false;

    const state = this.rateLimitState.get(providerName) || {
      count: 0,
      resetAt: Date.now() + 60000,
      dayCount: 0,
      dayReset: Date.now() + 86400000
    };
    const now = Date.now();

    // Reset minute window
    if (now >= state.resetAt) {
      state.count = 0;
      state.resetAt = now + 60000;
    }
    // Reset day window
    if (now >= state.dayReset) {
      state.dayCount = 0;
      state.dayReset = now + 86400000;
    }

    return state.count < config.rateLimit.rpm && state.dayCount < config.rateLimit.rpd;
  }

  /** Record a request for rate limiting */
  private recordRequest(providerName: string) {
    const state = this.rateLimitState.get(providerName) || {
      count: 0,
      resetAt: Date.now() + 60000,
      dayCount: 0,
      dayReset: Date.now() + 86400000
    };
    state.count++;
    state.dayCount++;
    this.rateLimitState.set(providerName, state);
  }

  /** Get available models sorted by quality */
  private getAvailableModels(providerName: string): ProviderModel[] {
    const config = PROVIDER_CONFIGS.find(p => p.name === providerName);
    if (!config) return [];

    return config.models
      .map(m => ({
        ...m,
        quality: MODEL_QUALITY_OVERRIDE[m.id] ?? m.quality
      }))
      .sort((a, b) => b.quality - a.quality);
  }

  /** Convert request to OpenAI format */
  private convertRequest(request: AIRequest): any {
    const { contents, config } = request;
    const messages: any[] = [];

    if (config?.systemInstruction) {
      messages.push({ role: "system", content: config.systemInstruction });
    }

    if (typeof contents === "string") {
      messages.push({ role: "user", content: contents });
    } else if (Array.isArray(contents)) {
      for (const item of contents) {
        const role = item.role === "model" ? "assistant" : "user";
        messages.push({ role, content: item.content });
      }
    }

    const tools = config?.tools?.map(t => {
      if (t.googleSearch) {
        return {
          type: "function",
          function: {
            name: "web_search",
            description: "Search the web for current information",
            parameters: {
              type: "object",
              properties: {
                query: { type: "string" },
                max_results: { type: "number", default: 10 },
              },
              required: ["query"],
            },
          },
        };
      }
      return null;
    }).filter(Boolean) || [];

    return {
      messages,
      temperature: config?.temperature ?? 0.3,
      max_tokens: config?.maxTokens ?? 8192,
      top_p: config?.topP ?? 1.0,
      response_format: config?.responseMimeType === "application/json" ? { type: "json_object" } : undefined,
      tools: tools.length > 0 ? tools : undefined,
      tool_choice: tools.length > 0 ? "auto" : undefined,
      stream: false,
    };
  }

  /** Convert OpenAI response to standard format */
  private convertResponse(completion: any, provider: string, model: string): AIResponse {
    const choice = completion.choices?.[0];
    const message = choice?.message;
    const text = message?.content || "";

    return {
      candidates: [{
        content: { parts: [{ text }], role: "model" },
        finishReason: choice?.finish_reason || "STOP",
        index: 0,
      }],
      text,
      usageMetadata: {
        promptTokenCount: completion.usage?.prompt_tokens,
        candidatesTokenCount: completion.usage?.completion_tokens,
        totalTokenCount: completion.usage?.total_tokens,
      },
      modelVersion: completion.model,
      provider,
      modelUsed: model,
    };
  }

  /** Check if error is rate limit or quota */
  private isRateLimitError(error: any): boolean {
    const status = error?.status ?? error?.code ?? error?.response?.status;
    if (status === 429) return true;
    const msg = String(error?.message || "").toLowerCase();
    return msg.includes("429") || msg.includes("rate limit") || msg.includes("quota") || msg.includes("resource_exhausted");
  }

  /** Check if error is transient (retryable) */
  private isTransientError(error: any): boolean {
    if (this.isRateLimitError(error)) return true;
    const status = error?.status ?? error?.code ?? error?.response?.status;
    if ([500, 502, 503, 504].includes(status)) return true;
    const msg = String(error?.message || "").toLowerCase();
    return msg.includes("timeout") || msg.includes("connection") || msg.includes("unavailable") || msg.includes("overloaded");
  }

  /** Attempt request with single provider */
  private async attemptProvider(providerName: string, request: AIRequest): Promise<AIResponse | null> {
    const client = this.clients.get(providerName);
    if (!client) return null;

    if (!this.hasRateLimit(providerName)) {
      console.log(`[MultiProvider] ${providerName}: Rate limit exceeded, skipping`);
      return null;
    }

    const models = this.getAvailableModels(providerName);
    if (models.length === 0) return null;

    for (const model of models) {
      try {
        console.log(`[MultiProvider] Trying ${providerName}/${model.id}...`);
        const openAIRequest = this.convertRequest(request);

        const completion = await client.chat.completions.create({
          ...openAIRequest,
          model: model.id,
        });

        this.recordRequest(providerName);
        console.log(`[MultiProvider] ✅ Success with ${providerName}/${model.id}`);
        return this.convertResponse(completion, providerName, model.id);
      } catch (error: any) {
        console.warn(`[MultiProvider] ${providerName}/${model.id} failed:`, error?.message || error);

        if (this.isRateLimitError(error)) {
          // Mark provider as rate limited for this minute
          const state = this.rateLimitState.get(providerName) || { count: 0, resetAt: Date.now() + 60000, dayCount: 0, dayReset: Date.now() + 86400000 };
          state.count = PROVIDER_CONFIGS.find(p => p.name === providerName)?.rateLimit.rpm || 999;
          this.rateLimitState.set(providerName, state);
          break; // Try next provider
        }

        if (!this.isTransientError(error)) {
          // Non-retryable error, try next model
          continue;
        }
        // Transient error, try next model
      }
    }
    return null;
  }

  /** Main entry point: try all providers in order */
  async generateContent(request: AIRequest): Promise<AIResponse> {
    const errors: string[] = [];

    for (const provider of PROVIDER_CONFIGS) {
      if (!this.clients.has(provider.name)) continue;

      const result = await this.attemptProvider(provider.name, request);
      if (result) {
        // Remember successful provider/model for future requests
        this.preferredProvider = provider.name;
        this.preferredModel = result.modelUsed || null;
        return result;
      }
      errors.push(`${provider.name}: all models failed`);
    }

    throw new Error(`All AI providers failed: ${errors.join("; ")}`);
  }

  /** Streaming version */
  async *generateContentStream(request: AIRequest): AsyncGenerator<AIResponse> {
    for (const provider of PROVIDER_CONFIGS) {
      if (!this.clients.has(provider.name)) continue;
      if (!this.hasRateLimit(provider.name)) continue;

      const models = this.getAvailableModels(provider.name);
      for (const model of models) {
        try {
          const client = this.clients.get(provider.name)!;
          const openAIRequest = this.convertRequest(request);

          const stream = await (client.chat.completions.create as any)({
            ...openAIRequest,
            model: model.id,
            stream: true,
          });

          this.recordRequest(provider.name);
          let accumulatedText = "";

          for await (const chunk of stream) {
            const choice = chunk.choices?.[0];
            const delta = choice?.delta;
            const content = delta?.content || "";
            const finishReason = choice?.finish_reason;

            if (content) accumulatedText += content;

            yield {
              candidates: [{
                content: { parts: [{ text: accumulatedText }], role: "model" },
                finishReason: finishReason || undefined,
                index: 0,
              }],
              text: accumulatedText,
              provider: provider.name,
              modelUsed: model.id,
            };

            if (finishReason) break;
          }
          return; // Success, exit generator
        } catch (error: any) {
          console.warn(`[MultiProvider] Stream ${provider.name}/${model.id} failed:`, error?.message);
          if (this.isRateLimitError(error)) break; // Next provider
        }
      }
    }
    throw new Error("All AI providers failed for streaming");
  }

  /** Health check all providers */
  async checkHealth(): Promise<ProviderHealth[]> {
    const results: ProviderHealth[] = [];

    for (const provider of PROVIDER_CONFIGS) {
      if (!this.clients.has(provider.name)) {
        results.push({ provider: provider.name, healthy: false, error: "No client", lastChecked: Date.now() });
        continue;
      }

      const start = Date.now();
      try {
        const client = this.clients.get(provider.name)!;
        const models = this.getAvailableModels(provider.name);
        if (models.length === 0) throw new Error("No models");

        await client.chat.completions.create({
          model: models[0].id,
          messages: [{ role: "user", content: "ping" }],
          max_tokens: 5,
        });

        const latency = Date.now() - start;
        results.push({ provider: provider.name, healthy: true, latencyMs: latency, lastChecked: Date.now() });
      } catch (error: any) {
        results.push({
          provider: provider.name,
          healthy: false,
          latencyMs: Date.now() - start,
          error: error?.message || String(error),
          lastChecked: Date.now()
        });
      }
    }

    // Cache results
    for (const r of results) this.healthCache.set(r.provider, r);
    return results;
  }

  /** Get cached health status */
  getHealthStatus(): ProviderHealth[] {
    return Array.from(this.healthCache.values());
  }

  /** Get current preferred provider/model */
  getPreferred(): { provider: string | null; model: string | null } {
    return { provider: this.preferredProvider, model: this.preferredModel };
  }

  /** Get available providers */
  getAvailableProviders(): string[] {
    return Array.from(this.clients.keys());
  }
}

// Singleton instance
let multiProviderInstance: MultiProviderAI | null = null;

export function getMultiProviderAI(): MultiProviderAI {
  if (!multiProviderInstance) {
    multiProviderInstance = new MultiProviderAI();
  }
  return multiProviderInstance;
}

export function resetMultiProviderAI(): void {
  multiProviderInstance = null;
}