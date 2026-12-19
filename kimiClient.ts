/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import OpenAI from "openai";

interface KimiClientOptions {
  apiKey: string;
  baseURL?: string;
  timeout?: number;
}

interface GenerateContentParams {
  model: string;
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

interface GenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
      role?: string;
    };
    finishReason?: string;
    index?: number;
    safetyRatings?: any[];
  }>;
  promptFeedback?: any;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
  modelVersion?: string;
  responseId?: string;
  text?: string;
  functionCalls?: any[];
  data?: any;
  executableCode?: any;
  codeExecutionResult?: any;
}

interface ChatSession {
  sendMessage: (params: { message: string; config?: any }) => Promise<GenerateContentResponse>;
  sendMessageStream: (params: { message: string; config?: any }) => Promise<AsyncGenerator<GenerateContentResponse>>;
}

const KIMI_MODEL_UPGRADES: Record<string, string> = {
  "gemini-1.5-flash": "kimi-k2-0711-preview",
  "gemini-1.5-pro": "kimi-k2-0711-preview",
  "gemini-2.0-flash": "kimi-k2-0711-preview",
  "gemini-2.0-flash-exp": "kimi-k2-0711-preview",
  "gemini-2.0-pro": "kimi-k2-0711-preview",
  "gemini-2.5-flash": "kimi-k2-0711-preview",
  "gemini-2.5-pro": "kimi-k2-0711-preview",
  "gemini-3-flash-preview": "kimi-k2-0711-preview",
  "gemini-3-pro-preview": "kimi-k2-0711-preview",
  "gemini-3.1-pro-preview": "kimi-k2-0711-preview",
  "gemini-3.8-flash": "kimi-k2-0711-preview",
  "gemini-4-hydrogen": "kimi-k2-0711-preview",
  "gemini-3.5-flash-lite": "kimi-k2-0711-preview",
  "imagen-3.0-generate-002": "kimi-k2-0711-preview",
  "veo-3.1-fast-generate-preview": "kimi-k2-0711-preview",
};

// NVIDIA NGC model names (different from Moonshot direct)
const NVIDIA_MODEL_MAP: Record<string, string> = {
  "kimi-k2-0711-preview": "moonshotai/kimi-k2-instruct",
  "kimi-k2-instruct": "moonshotai/kimi-k2-instruct",
  "kimi-k2": "moonshotai/kimi-k2-instruct",
};

// OpenRouter model names (uses Moonshot models with provider prefix)
// NOTE: moonshotai/kimi-k2 and moonshotai/kimi-k2-instruct are deprecated on OpenRouter.
// Using OpenRouter FREE models (marked with :free suffix) — 20 RPM, 50 RPD across free models.
const OPENROUTER_MODEL_MAP: Record<string, string> = {
  "kimi-k2-0711-preview": "google/gemma-4-26b-a4b-it:free",  // Best free: 262K context, multimodal
  "kimi-k2-instruct": "google/gemma-4-26b-a4b-it:free",
  "kimi-k2": "google/gemma-4-26b-a4b-it:free",
  // Fallback free models
  "nvidia/nemotron-3.5-lightning:free": "nvidia/nemotron-3.5-lightning:free",  // 1M context, text only
  "nvidia/nemotron-3-ultra-550b-a55b:free": "nvidia/nemotron-3-ultra-550b-a55b:free",  // 1M context
  // Explicit mappings for other models (paid)
  "gpt-4o": "openai/gpt-4o",
  "gpt-4o-mini": "openai/gpt-4o-mini",
  "claude-3.5-sonnet": "anthropic/claude-3.5-sonnet",
  "gemini-2.0-flash": "google/gemini-2.0-flash-exp",
};

// Detect endpoint type
function isNvidiaEndpoint(baseURL?: string): boolean {
  return baseURL?.includes('nvidia') ?? false;
}

function isOpenRouterEndpoint(baseURL?: string): boolean {
  return baseURL?.includes('openrouter') ?? false;
}

const KIMI_ALLOWED_MODEL_RE = /^(?:kimi-|gpt-|claude-|moonshotai\/)[a-zA-Z0-9._/-]+$/;

// Check if model is already a fully-qualified OpenRouter model (contains "/" or ends with ":free")
function isOpenRouterModelId(model: string): boolean {
  return model.includes('/') || model.endsWith(':free');
}

function resolveKimiModel(model?: string, baseURL?: string): string {
  const candidate = !model ? "kimi-k2-0711-preview" : KIMI_MODEL_UPGRADES[model] || model;

  // If model is already a fully-qualified OpenRouter model ID (e.g., "google/gemma-4-26b-a4b-it:free"),
  // use it directly without remapping
  if (isOpenRouterModelId(candidate)) {
    return candidate;
  }

  // If using NVIDIA endpoint, map to NVIDIA model name
  if (isNvidiaEndpoint(baseURL)) {
    return NVIDIA_MODEL_MAP[candidate] || candidate;
  }

  // If using OpenRouter endpoint, map to OpenRouter model name
  if (isOpenRouterEndpoint(baseURL)) {
    return OPENROUTER_MODEL_MAP[candidate] || candidate;
  }

  if (!KIMI_ALLOWED_MODEL_RE.test(candidate)) {
    throw new Error(`Disallowed model: ${candidate}`);
  }
  return candidate;
}

export class KimiClient {
  private client: OpenAI;
  private defaultModel: string;
  private baseURL: string;

  constructor(options: KimiClientOptions) {
    this.baseURL = options.baseURL || "https://api.moonshot.cn/v1";
    this.client = new OpenAI({
      apiKey: options.apiKey,
      baseURL: this.baseURL,
      timeout: options.timeout || 60000,
      defaultHeaders: {
        "User-Agent": "fragpedia/1.0",
      },
    });
    this.defaultModel = "kimi-k2-0711-preview";
  }

  private resolveModel(model?: string): string {
    return resolveKimiModel(model, this.baseURL);
  }

  models = {
    generateContent: async (params: GenerateContentParams): Promise<GenerateContentResponse> => {
      const { model, contents, config } = params;
      const modelName = this.resolveModel(model);

      // Convert contents to OpenAI messages format
      const messages = this.convertContentsToMessages(contents, config?.systemInstruction);

      // Handle tools (googleSearch -> web_search function)
      const tools = this.convertTools(config?.tools);
      const toolChoice = tools.length > 0 ? "auto" : undefined;

      const completion = await this.client.chat.completions.create({
        model: modelName,
        messages: messages as any,
        temperature: config?.temperature ?? 0.3,
        max_tokens: config?.maxTokens ?? 8192,
        top_p: config?.topP ?? 1.0,
        response_format: config?.responseMimeType === "application/json" ? { type: "json_object" } : undefined,
        tools: tools.length > 0 ? tools : undefined,
        tool_choice: toolChoice,
        stream: false,
      });

      return this.convertOpenAIResponse(completion, config?.responseMimeType === "application/json");
    },

    generateContentStream: async (params: GenerateContentParams): Promise<AsyncGenerator<GenerateContentResponse>> => {
      const { model, contents, config } = params;
      const modelName = this.resolveModel(model);

      const messages = this.convertContentsToMessages(contents, config?.systemInstruction);
      const tools = this.convertTools(config?.tools);
      const toolChoice = tools.length > 0 ? "auto" : undefined;

      const stream = await this.client.chat.completions.create({
        model: modelName,
        messages: messages as any,
        temperature: config?.temperature ?? 0.3,
        max_tokens: config?.maxTokens ?? 8192,
        top_p: config?.topP ?? 1.0,
        response_format: config?.responseMimeType === "application/json" ? { type: "json_object" } : undefined,
        tools: tools.length > 0 ? tools : undefined,
        tool_choice: toolChoice,
        stream: true,
      });

      return this.convertOpenAIStream(stream);
    },

    generateImages: async (params: any): Promise<any> => {
      // Kimi doesn't support image generation, return mock structure
      return { generatedImages: [] };
    },

    generateVideos: async (params: any): Promise<any> => {
      // Kimi doesn't support video generation
      return { name: "", done: false };
    },
  };

  operations = {
    getVideosOperation: async (params: any): Promise<any> => {
      return { name: params.operation?.name, done: false };
    },
  };

  chats = {
    create: (chatParams: any) => {
      const { model, config, history } = chatParams || {};
      const modelName = this.resolveModel(model);
      const systemInstruction = config?.systemInstruction;
      const baseMessages = this.convertHistoryToMessages(history, systemInstruction);

      return {
        sendMessage: async (msgParams: any): Promise<GenerateContentResponse> => {
          const messages = [...baseMessages, { role: "user", content: msgParams?.message || "" }];
          const completion = await this.client.chat.completions.create({
            model: modelName,
            messages: messages as any,
            temperature: config?.temperature ?? 0.3,
            max_tokens: config?.maxTokens ?? 8192,
            top_p: config?.topP ?? 1.0,
            response_format: msgParams?.msgConfig?.responseMimeType === "application/json" ? { type: "json_object" } : undefined,
            stream: false,
          });
          return this.convertOpenAIResponse(completion, msgParams?.msgConfig?.responseMimeType === "application/json");
        },

        sendMessageStream: async (msgParams: any): Promise<AsyncGenerator<GenerateContentResponse>> => {
          const messages = [...baseMessages, { role: "user", content: msgParams?.message || "" }];
          const stream = await this.client.chat.completions.create({
            model: modelName,
            messages: messages as any,
            temperature: config?.temperature ?? 0.3,
            max_tokens: config?.maxTokens ?? 8192,
            top_p: config?.topP ?? 1.0,
            response_format: msgParams?.msgConfig?.responseMimeType === "application/json" ? { type: "json_object" } : undefined,
            stream: true,
          });
          return this.convertOpenAIStream(stream);
        },
      };
    },
  };

  private convertContentsToMessages(
    contents: string | any[],
    systemInstruction?: string
  ): any[] {
    const messages: any[] = [];

    if (systemInstruction) {
      messages.push({ role: "system", content: systemInstruction });
    }

    if (typeof contents === "string") {
      messages.push({ role: "user", content: contents });
    } else if (Array.isArray(contents)) {
      for (const item of contents) {
        const role = item.role === "model" ? "assistant" : "user";
        messages.push({ role, content: item.content });
      }
    }

    return messages;
  }

  private convertHistoryToMessages(
    history: any[],
    systemInstruction?: string
  ): any[] {
    const messages: any[] = [];

    if (systemInstruction) {
      messages.push({ role: "system", content: systemInstruction });
    }

    if (Array.isArray(history)) {
      for (const item of history) {
        const role = item.role === "model" ? "assistant" : "user";
        const content = Array.isArray(item.parts)
          ? item.parts.map((p: any) => p.text || "").join("\n")
          : item.content || "";
        if (content.trim()) {
          messages.push({ role, content });
        }
      }
    }

    return messages;
  }

  private convertTools(tools?: Array<{ googleSearch?: Record<string, never>; function?: any }>): any[] {
    if (!tools || !Array.isArray(tools)) return [];

    const converted: any[] = [];
    for (const tool of tools) {
      if (tool.googleSearch) {
        // Kimi supports web search via function calling
        converted.push({
          type: "function",
          function: {
            name: "web_search",
            description: "Search the web for current information",
            parameters: {
              type: "object",
              properties: {
                query: { type: "string", description: "Search query" },
                max_results: { type: "number", description: "Maximum number of results", default: 10 },
              },
              required: ["query"],
            },
          },
        });
      } else if (tool.function) {
        converted.push({
          type: "function",
          function: tool.function,
        });
      }
    }
    return converted;
  }

  private convertOpenAIResponse(completion: any, expectJson: boolean): GenerateContentResponse {
    const choice = completion.choices?.[0];
    const message = choice?.message;
    const text = message?.content || "";

    const response: GenerateContentResponse = {
      candidates: [
        {
          content: {
            parts: [{ text }],
            role: "model",
          },
          finishReason: choice?.finish_reason || "STOP",
          index: 0,
          safetyRatings: [],
        },
      ],
      promptFeedback: {},
      usageMetadata: {
        promptTokenCount: completion.usage?.prompt_tokens,
        candidatesTokenCount: completion.usage?.completion_tokens,
        totalTokenCount: completion.usage?.total_tokens,
      },
      modelVersion: completion.model,
      responseId: completion.id,
      text,
      functionCalls: message?.tool_calls?.map((tc: any) => ({
        name: tc.function.name,
        args: JSON.parse(tc.function.arguments || "{}"),
      })),
      data: expectJson && text ? this.safeJsonParse(text) : undefined,
      executableCode: undefined,
      codeExecutionResult: undefined,
    };

    return response;
  }

  private safeJsonParse(text: string): any {
    try {
      const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
      return JSON.parse(cleaned);
    } catch {
      return undefined;
    }
  }

  private async *convertOpenAIStream(stream: AsyncIterable<any>): AsyncGenerator<GenerateContentResponse> {
    let accumulatedText = "";
    let isFirstChunk = true;

    for await (const chunk of stream) {
      const choice = chunk.choices?.[0];
      const delta = choice?.delta;
      const content = delta?.content || "";
      const finishReason = choice?.finish_reason;

      if (content) {
        accumulatedText += content;
      }

      const response: GenerateContentResponse = {
        candidates: [
          {
            content: {
              parts: [{ text: accumulatedText }],
              role: "model",
            },
            finishReason: finishReason || undefined,
            index: 0,
            safetyRatings: [],
          },
        ],
        promptFeedback: {},
        usageMetadata: chunk.usage
          ? {
              promptTokenCount: chunk.usage.prompt_tokens,
              candidatesTokenCount: chunk.usage.completion_tokens,
              totalTokenCount: chunk.usage.total_tokens,
            }
          : undefined,
        modelVersion: chunk.model,
        responseId: chunk.id,
        text: accumulatedText,
        functionCalls: delta?.tool_calls?.map((tc: any) => ({
          name: tc.function.name,
          args: JSON.parse(tc.function.arguments || "{}"),
        })),
        data: undefined,
        executableCode: undefined,
        codeExecutionResult: undefined,
      };

      yield response;

      if (finishReason) break;
    }
  }
}

export function createKimiClient(apiKey: string, baseURL?: string): KimiClient {
  return new KimiClient({ apiKey, baseURL });
}