/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

class BoundedMap<K, V> extends Map<K, V> {
  maxEntries: number;
  constructor(maxEntries: number) {
    super();
    this.maxEntries = maxEntries;
  }
  set(key: K, value: V): this {
    if (this.has(key)) {
      this.delete(key);
    } else if (this.size >= this.maxEntries) {
      const oldest = this.keys().next().value;
      if (oldest !== undefined) this.delete(oldest);
    }
    return super.set(key, value);
  }
}


function stripHttpOptions(val: any): any {
  if (!val || typeof val !== "object") return val;
  if (Array.isArray(val)) return val.map(stripHttpOptions);
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(val)) {
    if (
      k === "httpOptions" ||
      k === "http_options" ||
      k === "__proto__" ||
      k === "constructor" ||
      k === "prototype" ||
      k === "cachedContent" ||
      k === "cached_content" ||
      k === "fileSearch" ||
      k === "file_search" ||
      k === "corpora" ||
      k === "semanticRetriever" ||
      k === "semantic_retriever"
    ) continue;
    if ((k === "fileData" || k === "file_data") && v && typeof v === "object") {
      const rawU = (v as any).fileUri ?? (v as any).file_uri;
      const u = typeof rawU === "string" ? rawU.trim() : "";
      if (!/^https:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\//i.test(u)) continue;
    }
    out[k] = stripHttpOptions(v);
  }
  return out;
}


const MODEL_UPGRADES: Record<string, string> = {
  "gemini-1.5-flash": "gemini-4-hydrogen",
  "gemini-1.5-pro": "gemini-4-hydrogen",
  "gemini-2.0-flash": "gemini-4-hydrogen",
  "gemini-2.0-flash-exp": "gemini-4-hydrogen",
  "gemini-2.0-pro": "gemini-4-hydrogen",
  "gemini-2.5-flash": "gemini-3.5-flash-lite",
  "gemini-2.5-pro": "gemini-4-hydrogen",
  "gemini-3-flash-preview": "gemini-4-hydrogen",
  "gemini-3-pro-preview": "gemini-4-hydrogen",
  "gemini-3.1-pro-preview": "gemini-4-hydrogen",
  "gemini-3.8-flash": "gemini-4-hydrogen",
};

const ALLOWED_MODEL_RE = /^(?!.*\.\.)(?:models\/)?(?:gemini-|imagen-|veo-|lyria-|learnlm-|text-embedding-|gemini-embedding-)[a-zA-Z0-9._-]+$/;

function resolveModel(model?: string): string {
  const candidate = !model ? "gemini-4-hydrogen" : MODEL_UPGRADES[model] || model;
  if (!ALLOWED_MODEL_RE.test(candidate)) {
    throw new Error(`Disallowed model: ${candidate}`);
  }
  return candidate;
}

function serializeGenerateContentResponse(r: any) {
  return {
    candidates: r?.candidates,
    promptFeedback: r?.promptFeedback,
    usageMetadata: r?.usageMetadata,
    modelVersion: r?.modelVersion,
    responseId: r?.responseId,
    text: r?.text,
    functionCalls: r?.functionCalls,
    data: r?.data,
    executableCode: r?.executableCode,
    codeExecutionResult: r?.codeExecutionResult,
  };
}

const chats = new BoundedMap<string, any>(200);
const videoOps = new BoundedMap<string, { op: any; ownerKey: string }>(100);

function createGeminiClient(apiKey: string) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function isQuotaOrRateLimitError(err: any): boolean {
  const status = err?.status ?? err?.code;
  if (status === 429) return true;
  const msg = String(err?.message || "");
  return msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") || msg.toLowerCase().includes("quota");
}

function isTransientGeminiError(err: any): boolean {
  if (isQuotaOrRateLimitError(err)) return true;
  const status = err?.status ?? err?.code;
  if (status === 500 || status === 502 || status === 503 || status === 504) return true;
  const msg = String(err?.message || "").toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("try again later") ||
    msg.includes("timeout")
  );
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getClientKey(req: any): string {
  const raw = req?.headers?.["x-client-id"];
  if (typeof raw === "string" && /^[a-zA-Z0-9_-]{8,128}$/.test(raw.trim())) {
    return `cid:${raw.trim()}`;
  }
  const xffParts = String(req?.headers?.["x-forwarded-for"] || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const xff = xffParts.length >= 2 ? xffParts[xffParts.length - 2] : (xffParts[0] || "");
  return `ip:${xff || req?.ip || req?.socket?.remoteAddress || "unknown"}`;
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 2);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === "object") {
      req.body = stripHttpOptions(req.body);
    }
    next();
  });

  for (const dir of ["examples", "assets", "public"]) {
    const dirPath = path.join(process.cwd(), dir);
    if (fs.existsSync(dirPath)) {
      app.use(`/${dir}`, express.static(dirPath));
    }
  }

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  const noteImageCache = new BoundedMap<string, Buffer>(500);

  app.get("/api/note-image/:id", async (req, res): Promise<any> => {
    const id = String(req.params?.id || "").trim();
    if (!/^\d{1,6}$/.test(id)) {
      return res.status(400).json({ error: "Invalid Fragrantica note ID." });
    }

    const cached = noteImageCache.get(id);
    if (cached) {
      res.setHeader("Content-Type", "image/jpeg");
      res.setHeader("Cache-Control", "public, max-age=604800");
      return res.send(cached);
    }

    const variants = ["o", "t", "m"];
    for (const prefix of variants) {
      try {
        const imgResp = await fetch(`https://fimgs.net/mdimg/sastojci/${prefix}.${id}.jpg`, {
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; Fragpedia/1.0)",
            Accept: "image/jpeg,image/png,image/*,*/*",
          },
          signal: AbortSignal.timeout(8000),
        });
        if (!imgResp.ok) continue;
        const ctype = (imgResp.headers.get("content-type") || "").toLowerCase();
        if (!ctype.startsWith("image/")) continue;
        const arrBuf = await imgResp.arrayBuffer();
        const buf = Buffer.from(arrBuf);
        if (buf.length < 400) continue;

        noteImageCache.set(id, buf);
        res.setHeader("Content-Type", ctype || "image/jpeg");
        res.setHeader("Cache-Control", "public, max-age=604800");
        return res.send(buf);
      } catch {
        // Try next Fragrantica image size variant
      }
    }

    return res.status(404).json({ error: "Note image unavailable." });
  });

  function isSafePublicHttpUrl(rawUrl: string): boolean {
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
      const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
      if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
        return false;
      }
      if (host.includes("whiffculture.")) return false;
      if (
        host === "0.0.0.0" ||
        host === "::1" ||
        host.startsWith("127.") ||
        host.startsWith("10.") ||
        host.startsWith("192.168.") ||
        host.startsWith("169.254.") ||
        host.startsWith("fc00:") ||
        host.startsWith("fd00:") ||
        host.startsWith("fe80:")
      ) {
        return false;
      }
      const m172 = host.match(/^172\.(\d{1,3})\./);
      if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  let geminiQueueTail: Promise<void> = Promise.resolve();
  let lastGeminiCallAt = 0;

  function runWithGeminiPacing<T>(task: () => Promise<T>): Promise<T> {
    const run = async (): Promise<T> => {
      const waitMs = Math.max(0, 850 - (Date.now() - lastGeminiCallAt));
      if (waitMs > 0) await sleep(waitMs);
      lastGeminiCallAt = Date.now();
      return task();
    };
    const next = geminiQueueTail.then(run, run);
    geminiQueueTail = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  async function generateContentWithRetry(ai: GoogleGenAI, params: any, maxAttempts = 2) {
    let lastErr: any = null;
    for (let i = 0; i < maxAttempts; i++) {
      if (i > 0) await sleep(1800 * i);
      try {
        return await runWithGeminiPacing(() => ai.models.generateContent(params));
      } catch (err: any) {
        lastErr = err;
        if (!isQuotaOrRateLimitError(err)) throw err;
      }
    }
    throw lastErr;
  }

  const pricingLookupCache = new BoundedMap<string, { expiresAt: number; data: any }>(120);
  const mediaLookupCache = new BoundedMap<string, { expiresAt: number; data: { imageUrl: string; heroImageUrl: string } }>(120);
  let fragdictionSitemapCache: { urls: string[]; expiresAt: number } | null = null;
  let fragdictionSitemapInFlight: Promise<string[]> | null = null;
  const isAbortOrTimeoutError = (err: any) =>
    err?.name === "TimeoutError" ||
    err?.name === "AbortError" ||
    /aborted due to timeout/i.test(String(err?.message || ""));
  const IMAGE_CURRENCY_RATES: Record<string, number> = {
    INR: 1,
    USD: 85,
    EUR: 92,
    GBP: 108,
    AED: 23,
  };
  function convertToInr(amount: number, currency?: string): number | null {
    if (!Number.isFinite(amount) || amount <= 0) return null;
    const code = String(currency || "INR").trim().toUpperCase();
    const rate = IMAGE_CURRENCY_RATES[code] ?? 1;
    const converted = Math.round(amount * rate);
    return converted > 300 && converted < 150000 ? converted : null;
  }

  const imageProxyCache = new BoundedMap<string, { buf: Buffer; contentType: string }>(220);

  app.get("/api/image-proxy", async (req, res): Promise<any> => {
    const rawUrl = String(req.query?.url || "").trim();
    if (!rawUrl || !isSafePublicHttpUrl(rawUrl)) {
      return res.status(400).json({ error: "Invalid or disallowed image URL." });
    }

    const cached = imageProxyCache.get(rawUrl);
    if (cached) {
      res.setHeader("Content-Type", cached.contentType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      return res.send(cached.buf);
    }

    try {
      const imgResp = await fetch(rawUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; Fragpedia/1.0)",
          Accept: "image/avif,image/webp,image/jpeg,image/png,image/*,*/*",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(9000),
      });
      if (!imgResp.ok) {
        return res.status(404).json({ error: "Bottle image unavailable." });
      }
      if (imgResp.url && !isSafePublicHttpUrl(imgResp.url)) {
        return res.status(403).json({ error: "Blocked image redirect target." });
      }
      const ctype = (imgResp.headers.get("content-type") || "").toLowerCase();
      if (!ctype.startsWith("image/") || ctype.includes("svg")) {
        return res.status(415).json({ error: "Unsupported image format." });
      }
      const arrBuf = await imgResp.arrayBuffer();
      if (arrBuf.byteLength > 8 * 1024 * 1024 || arrBuf.byteLength < 200) {
        return res.status(413).json({ error: "Image payload out of bounds." });
      }
      const buf = Buffer.from(arrBuf);
      imageProxyCache.set(rawUrl, { buf, contentType: ctype });
      res.setHeader("Content-Type", ctype);
      res.setHeader("Cache-Control", "public, max-age=86400");
      return res.send(buf);
    } catch {
      return res.status(502).json({ error: "Failed to proxy bottle image." });
    }
  });

  interface VerifiedFragranceRecord {
    brand: string;
    name: string;
    concentration?: string;
    releaseInfo?: string;
    category: string;
    notes: {
      top: string[];
      heart: string[];
      base: string[];
    };
    fragranticaUrl: string;
    fragranticaVerified: boolean;
    noteSourceLabel: string;
  }

  const VERIFIED_CATALOG_RECORDS: Array<{ aliases: string[]; record: VerifiedFragranceRecord }> = [
    {
      aliases: [
        "afnan supremacy collectors edition",
        "afnan supremacy collector s edition",
        "afnan supremacy collectors edition pour homme",
        "supremacy collectors edition",
        "supremacy collector s edition",
      ],
      record: {
        brand: "Afnan",
        name: "Supremacy Collector's Edition",
        concentration: "Eau de Parfum (EDP)",
        category: "Chypre Fruity",
        notes: {
          top: ["Pineapple", "Bergamot", "Apple", "White Flowers"],
          heart: ["Orange Blossom", "Birch", "Amber"],
          base: ["Oakmoss", "Musk", "Ambergris"],
        },
        fragranticaUrl:
          "https://www.fragrantica.com/perfume/Afnan/Supremacy-Collector-s-Edition-Pour-Homme-98689.html",
        fragranticaVerified: true,
        noteSourceLabel: "Fragrantica · Afnan Official",
      },
    },
    {
      aliases: [
        "lattafa khamrah qahwa",
        "lattafa perfumes khamrah qahwa",
        "khamrah qahwa",
      ],
      record: {
        brand: "Lattafa Perfumes",
        name: "Khamrah Qahwa",
        concentration: "Eau de Parfum (EDP)",
        category: "Oriental Vanilla Gourmand",
        notes: {
          top: ["Cinnamon", "Cardamom", "Ginger"],
          heart: ["Praline", "Candied Fruits", "White Flowers"],
          base: ["Coffee", "Vanilla", "Tonka Bean", "Benzoin", "Musk"],
        },
        fragranticaUrl:
          "https://www.fragrantica.com/perfume/Lattafa-Perfumes/Khamrah-Qahwa-88175.html",
        fragranticaVerified: true,
        noteSourceLabel: "Fragrantica · Lattafa Official",
      },
    },
    {
      aliases: [
        "french avenue liquid brun",
        "fragrance world liquid brun",
        "liquid brun",
      ],
      record: {
        brand: "French Avenue",
        name: "Liquid Brun",
        concentration: "Eau de Parfum (EDP)",
        category: "Amber Woody Gourmand",
        notes: {
          top: ["Cinnamon", "Orange Blossom", "Cardamom", "Bergamot"],
          heart: ["Bourbon Vanilla", "Elemi"],
          base: ["Praline", "Ambroxan", "Guaiac Wood", "Musk"],
        },
        fragranticaUrl:
          "https://www.fragrantica.com/perfume/French-Avenue/Liquid-Brun-94713.html",
        fragranticaVerified: true,
        noteSourceLabel: "Fragrantica · French Avenue",
      },
    },
    {
      aliases: ["arabiyat prestige marwa", "arabiyat marwa", "marwa"],
      record: {
        brand: "Arabiyat Prestige",
        name: "Marwa",
        concentration: "Eau de Parfum (EDP)",
        category: "Citrus Aromatic",
        notes: {
          top: ["Bergamot", "Petitgrain", "Ginger"],
          heart: ["Geranium", "Tea", "Incense"],
          base: ["Guaiac Wood", "Ambroxan", "Musk"],
        },
        fragranticaUrl: "",
        fragranticaVerified: false,
        noteSourceLabel: "Arabiyat Prestige Official & Parfumo",
      },
    },
    {
      aliases: [
        "rasasi hawas ice",
        "rasasi hawas ice for him",
        "hawas ice",
        "hawas ice for him",
      ],
      record: {
        brand: "Rasasi",
        name: "Hawas Ice",
        concentration: "Eau de Parfum (EDP)",
        releaseInfo: "2023 · Rasasi",
        category: "Aromatic",
        notes: {
          top: ["Apple", "Italian Lemon", "Sicilian Bergamot", "Star Anise"],
          heart: ["Plum", "Orange Blossom", "Cardamom"],
          base: ["Musk", "Amber", "Moss", "Driftwood"],
        },
        fragranticaUrl:
          "https://www.fragrantica.com/perfume/Rasasi/Hawas-Ice-for-Him-89050.html",
        fragranticaVerified: true,
        noteSourceLabel: "Fragrantica · Rasasi Official",
      },
    },
    {
      aliases: [
        "rasasi hawas tropical",
        "rasasi hawas tropical for him",
        "hawas tropical",
        "hawas tropical for him",
      ],
      record: {
        brand: "Rasasi",
        name: "Hawas Tropical",
        concentration: "Eau de Parfum (EDP)",
        category: "Aromatic Green",
        notes: {
          top: ["Coconut Water", "Fig Leaf", "Ginger"],
          heart: ["Coconut", "Fig", "Mint"],
          base: ["Sandalwood", "Tonka Bean", "Musk"],
        },
        fragranticaUrl: "",
        fragranticaVerified: false,
        noteSourceLabel: "Rasasi Official",
      },
    },
    {
      aliases: [
        "rasasi hawas",
        "rasasi hawas for him",
        "rasasi hawas for men",
        "hawas for him",
        "hawas for men",
        "hawas pour homme",
        "hawas rasasi",
      ],
      record: {
        brand: "Rasasi",
        name: "Hawas for Him",
        concentration: "Eau de Parfum (EDP)",
        releaseInfo: "2015 · Rasasi",
        category: "Aromatic Aquatic",
        notes: {
          top: ["Apple", "Bergamot", "Lemon", "Cinnamon"],
          heart: ["Watery Notes", "Plum", "Orange Blossom", "Cardamom"],
          base: ["Ambergris", "Musk", "Driftwood", "Patchouli"],
        },
        fragranticaUrl:
          "https://www.fragrantica.com/perfume/Rasasi/Hawas-for-Him-46890.html",
        fragranticaVerified: true,
        noteSourceLabel: "Fragrantica · Rasasi Official",
      },
    },
    {
      aliases: [
        "azzaro sport",
        "azzaro sport edt",
        "azzaro sport eau de toilette",
      ],
      record: {
        brand: "Azzaro",
        name: "Sport",
        concentration: "Eau de Toilette (EDT)",
        releaseInfo: "2022 · Azzaro",
        category: "Aromatic Fougere",
        notes: {
          top: ["Grapefruit"],
          heart: ["Clary Sage"],
          base: ["Sandalwood", "Tonka Bean"],
        },
        fragranticaUrl: "",
        fragranticaVerified: false,
        noteSourceLabel: "Azzaro Official · Parfumo",
      },
    },
    {
      aliases: [
        "azzaro the most wanted",
        "azzaro the most wanted eau de parfum intense",
        "azzaro the most wanted edp intense",
        "the most wanted eau de parfum intense",
        "the most wanted edp intense",
      ],
      record: {
        brand: "Azzaro",
        name: "The Most Wanted Eau de Parfum Intense",
        concentration: "Eau de Parfum Intense",
        releaseInfo: "2021 · Azzaro",
        category: "Amber Spicy",
        notes: {
          top: ["Cardamom"],
          heart: ["Toffee"],
          base: ["Amberwood"],
        },
        fragranticaUrl: "",
        fragranticaVerified: false,
        noteSourceLabel: "Azzaro Official · Fragrance Community Reference",
      },
    },
    {
      aliases: [
        "azzaro the most wanted parfum",
        "the most wanted parfum",
      ],
      record: {
        brand: "Azzaro",
        name: "The Most Wanted Parfum",
        concentration: "Parfum",
        releaseInfo: "2022 · Azzaro",
        category: "Woody Spicy",
        notes: {
          top: ["Red Ginger"],
          heart: ["Woodsy Notes"],
          base: ["Bourbon Vanilla"],
        },
        fragranticaUrl: "",
        fragranticaVerified: false,
        noteSourceLabel: "Azzaro Official · Fragrance Community Reference",
      },
    },
  ];

  const normalizeCatalogKey = (text: string) =>
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();

  const VERIFIED_ALIAS_MAP = new Map<string, VerifiedFragranceRecord>();
  for (const item of VERIFIED_CATALOG_RECORDS) {
    for (const alias of item.aliases) {
      VERIFIED_ALIAS_MAP.set(normalizeCatalogKey(alias), item.record);
    }
  }

  function findVerifiedFragranceRecord(brand?: string, name?: string): VerifiedFragranceRecord | null {
    const combined = normalizeCatalogKey([brand, name].filter(Boolean).join(" "));
    if (combined && VERIFIED_ALIAS_MAP.has(combined)) {
      return VERIFIED_ALIAS_MAP.get(combined)!;
    }
    const nameOnly = normalizeCatalogKey(name || "");
    if (nameOnly && VERIFIED_ALIAS_MAP.has(nameOnly)) {
      return VERIFIED_ALIAS_MAP.get(nameOnly)!;
    }
    return null;
  }

  const FRAGRANTICA_CANONICAL_RE =
    /^https?:\/\/(?:www\.)?fragrantica\.com\/perfume\/([^/]+)\/([^/?#]+)-(\d{3,7})\.html(?:\?.*)?$/i;
  const FLANKER_CHECK_TOKENS = [
    "sport",
    "ice",
    "tropical",
    "intense",
    "intensely",
    "absolutely",
    "parfum",
    "extrait",
    "elixir",
    "cologne",
    "chrome",
    "aqua",
    "acqua",
    "marine",
    "bleu",
    "blue",
    "black",
    "noir",
    "white",
    "gold",
    "silver",
    "fire",
    "qahwa",
    "dukhhan",
    "collector",
    "collectors",
    "limited",
    "prive",
    "absolu",
    "fraiche",
    "edt",
    "edp",
  ];

  function isCanonicalFragranticaUrl(url?: string): boolean {
    if (!url) return false;
    return FRAGRANTICA_CANONICAL_RE.test(url.trim());
  }

  function doesFragranticaUrlMatchTarget(url: string, brand?: string, name?: string): boolean {
    const m = url.trim().match(FRAGRANTICA_CANONICAL_RE);
    if (!m) return false;
    const urlBrandSlug = normalizeCatalogKey(decodeURIComponent(m[1]).replace(/-/g, " "));
    const urlNameSlug = normalizeCatalogKey(decodeURIComponent(m[2]).replace(/-/g, " "));
    const targetNameNorm = normalizeCatalogKey(name || "");
    const targetBrandNorm = normalizeCatalogKey(brand || "");

    if (!targetNameNorm) return false;

    const targetNameTokens = new Set(targetNameNorm.split(" ").filter((t) => t.length >= 2));
    const urlNameTokens = new Set(urlNameSlug.split(" ").filter((t) => t.length >= 2));

    if (targetBrandNorm && urlBrandSlug) {
      const targetBrandFirst = targetBrandNorm.split(" ")[0];
      if (
        targetBrandFirst.length >= 3 &&
        !urlBrandSlug.includes(targetBrandFirst) &&
        !targetBrandNorm.includes(urlBrandSlug)
      ) {
        return false;
      }
    }

    for (const flanker of FLANKER_CHECK_TOKENS) {
      if (urlNameTokens.has(flanker) && !targetNameTokens.has(flanker)) {
        return false;
      }
    }
    const strictTargetFlankers = ["sport", "ice", "tropical", "elixir", "qahwa", "black", "fire"];
    for (const flanker of strictTargetFlankers) {
      if (targetNameTokens.has(flanker) && !urlNameTokens.has(flanker)) {
        return false;
      }
    }

    const ignored = new Set(["for", "him", "her", "men", "women", "pour", "homme", "femme", "eau", "de", "the", "and"]);
    const coreTarget = [...targetNameTokens].filter((t) => !ignored.has(t));
    if (coreTarget.length === 0) return true;
    const overlap = coreTarget.filter((t) => urlNameTokens.has(t));
    return overlap.length >= Math.min(2, coreTarget.length) && overlap.length / coreTarget.length >= 0.5;
  }

  async function resolveFragranticaReference(opts: {
    candidateUrl?: string;
    fromGroundingChunk?: boolean;
    catalogOverride?: VerifiedFragranceRecord | null;
    brand?: string;
    name?: string;
  }): Promise<{ fragranticaUrl: string; fragranticaVerified: boolean }> {
    if (opts.catalogOverride) {
      return {
        fragranticaUrl: isCanonicalFragranticaUrl(opts.catalogOverride.fragranticaUrl)
          ? opts.catalogOverride.fragranticaUrl
          : "",
        fragranticaVerified: Boolean(
          opts.catalogOverride.fragranticaVerified &&
            isCanonicalFragranticaUrl(opts.catalogOverride.fragranticaUrl)
        ),
      };
    }

    const raw = String(opts.candidateUrl || "").trim();
    if (!raw || !isCanonicalFragranticaUrl(raw)) {
      return { fragranticaUrl: "", fragranticaVerified: false };
    }
    const normalizedUrl = raw
      .replace(/^http:\/\//i, "https://")
      .replace(/^https:\/\/fragrantica\.com/i, "https://www.fragrantica.com");

    if (opts.name && !doesFragranticaUrlMatchTarget(normalizedUrl, opts.brand, opts.name)) {
      return { fragranticaUrl: "", fragranticaVerified: false };
    }

    try {
      const resp = await fetch(normalizedUrl, {
        method: "GET",
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; Fragpedia/1.0)",
          Accept: "text/html,application/xhtml+xml",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(4500),
      });
      const finalUrl = (resp.url || normalizedUrl).trim();
      if (!isCanonicalFragranticaUrl(finalUrl)) {
        return { fragranticaUrl: "", fragranticaVerified: false };
      }
      if (resp.status === 404 || resp.status === 410) {
        return { fragranticaUrl: "", fragranticaVerified: false };
      }
      if (resp.ok) {
        const html = await resp.text().catch(() => "");
        if (/page not found|error 404/i.test(html.slice(0, 6000))) {
          return { fragranticaUrl: "", fragranticaVerified: false };
        }
        return { fragranticaUrl: finalUrl, fragranticaVerified: true };
      }
      // On Cloudflare 403/429 challenge, trust URL only if it originated from live web search grounding AND matches target slug cleanly
      return {
        fragranticaUrl: normalizedUrl,
        fragranticaVerified: Boolean(opts.fromGroundingChunk),
      };
    } catch {
      return {
        fragranticaUrl: normalizedUrl,
        fragranticaVerified: false,
      };
    }
  }

  function extractOgImageFromHtml(html: string): string {
    const match =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
    if (!match?.[1]) return "";
    const raw = match[1].trim();
    return raw.startsWith("//") ? `https:${raw}` : raw;
  }

  function extractFragranticaId(url?: string): string {
    if (!url) return "";
    const m = url.match(/fragrantica\.com\/perfume\/[^/]+\/[^/]+-(\d{3,7})\.html/i);
    return m?.[1] || "";
  }

  function extractFragranticaImageCandidates(url?: string): string[] {
    const id = extractFragranticaId(url);
    if (!id) return [];
    return [
      `https://fimgs.net/mdimg/perfume/o.${id}.jpg`,
      `https://fimgs.net/mdimg/perfume/375x500.${id}.jpg`,
    ];
  }

  function extractStructuredProductFromHtml(html: string): {
    imageUrls: string[];
    priceInr: number | null;
    rawPriceLabel: string;
    inStock: boolean;
  } {
    const imageUrls: string[] = [];
    const og = extractOgImageFromHtml(html);
    if (og) imageUrls.push(og);

    let priceInr: number | null = null;
    let rawPriceLabel = "";
    let inStock = true;

    const ldMatches = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
    for (const m of ldMatches) {
      if (!m[1]?.includes('"Product"')) continue;
      try {
        const parsed = JSON.parse(m[1]);
        const nodes = Array.isArray(parsed) ? parsed : [parsed];
        for (const node of nodes) {
          if (node?.["@type"] !== "Product") continue;
          const imgs = Array.isArray(node.image) ? node.image : node.image ? [node.image] : [];
          for (const im of imgs) {
            const u = typeof im === "string" ? im.trim() : typeof im?.url === "string" ? im.url.trim() : "";
            if (u) imageUrls.push(u.startsWith("//") ? `https:${u}` : u);
          }
          const offer = Array.isArray(node.offers) ? node.offers[0] : node.offers;
          if (offer && Number(offer.price) > 0 && priceInr === null) {
            const cur = String(offer.priceCurrency || "INR").trim().toUpperCase();
            const rawAmt = Number(offer.price);
            const conv = convertToInr(rawAmt, cur);
            if (conv) {
              priceInr = conv;
              rawPriceLabel = cur === "INR" ? "" : `${cur} ${rawAmt}`;
              inStock = !String(offer.availability || "").toLowerCase().includes("outofstock");
            }
          }
        }
      } catch {
        // Ignore malformed JSON-LD blocks
      }
    }

    return {
      imageUrls: Array.from(new Set(imageUrls)),
      priceInr,
      rawPriceLabel,
      inStock,
    };
  }

  const BAD_IMAGE_RE = /(logo|icon|favicon|avatar|placeholder|sprite|badge|1x1|whiffculture|\.svg(?:\?|$))/i;

  async function validateCandidateImageUrl(url: string, minBytes = 12000): Promise<string> {
    const clean = url.trim();
    if (!clean || !isSafePublicHttpUrl(clean) || BAD_IMAGE_RE.test(clean)) return "";
    try {
      const resp = await fetch(clean, {
        method: "GET",
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; Fragpedia/1.0)",
          Accept: "image/avif,image/webp,image/jpeg,image/png,image/*,*/*",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) return "";
      const finalUrl = resp.url || clean;
      if (!isSafePublicHttpUrl(finalUrl) || BAD_IMAGE_RE.test(finalUrl)) return "";
      const ctype = (resp.headers.get("content-type") || "").toLowerCase();
      if (!ctype.startsWith("image/") || ctype.includes("svg")) return "";
      const lenHeader = Number(resp.headers.get("content-length") || "0");
      if (lenHeader > 0 && lenHeader < minBytes) return "";
      const buf = await resp.arrayBuffer();
      if (buf.byteLength < minBytes) return "";
      return finalUrl;
    } catch {
      return "";
    }
  }

  function expandFragranceQuery(raw: string): string {
    let q = String(raw || "").trim();
    if (!q) return "";
    const replacements: Array<[RegExp, string]> = [
      [/\bazzaro\s+tmw\b/gi, "Azzaro The Most Wanted"],
      [/\btmw\b/gi, "The Most Wanted"],
      [/\bswyi\b/gi, "Stronger With You Intensely"],
      [/\bswya\b/gi, "Stronger With You Absolutely"],
      [/\bswy\b/gi, "Stronger With You"],
      [/\blmlp\b/gi, "Le Male Le Parfum"],
      [/\blme\b/gi, "Le Male Elixir"],
      [/\blblp\b/gi, "Le Beau Le Parfum"],
      [/\blndl\b/gi, "La Nuit de L'Homme"],
      [/\bjpg\b/gi, "Jean Paul Gaultier"],
      [/\bysl\b/gi, "Yves Saint Laurent"],
      [/\badg\b/gi, "Acqua di Gio"],
      [/\bbdc\b/gi, "Bleu de Chanel"],
      [/\bcdnim\b/gi, "Club de Nuit Intense Man"],
      [/\bcdns\b/gi, "Club de Nuit Sillage"],
      [/\bpdm\b/gi, "Parfums de Marly"],
      [/\bmfk\b/gi, "Maison Francis Kurkdjian"],
      [/\bbr\s*540\b/gi, "Baccarat Rouge 540"],
      [/\bdhi\b/gi, "Dior Homme Intense"],
      [/\bdhp\b/gi, "Dior Homme Parfum"],
      [/\bdhs\b/gi, "Dior Homme Sport"],
      [/\bsnoi\b/gi, "Supremacy Not Only Intense"],
      [/\bsce\b/gi, "Supremacy Collector's Edition"],
      [/\btf\b/gi, "Tom Ford"],
      [/\bd&g\b/gi, "Dolce Gabbana"],
    ];
    for (const [pattern, replacement] of replacements) {
      q = q.replace(pattern, replacement);
    }
    return q.replace(/\s+/g, " ").trim();
  }

  async function lookupIndianStorePricing(input: {
    name?: string;
    brand?: string;
    belvishUrl?: string;
    perfumePalaceUrl?: string;
    myntraUrl?: string;
    perfumeNetworkUrl?: string;
    secondTheoryUrl?: string;
    fragdictionUrl?: string;
    skipGeminiFallback?: boolean;
  }) {
    const {
      name,
      brand,
      belvishUrl,
      perfumePalaceUrl,
      myntraUrl,
      perfumeNetworkUrl,
      secondTheoryUrl,
      fragdictionUrl,
      skipGeminiFallback = false,
    } = input;
    const rawQueryText = [brand, name].filter(Boolean).join(" ").trim();
    const queryText = expandFragranceQuery(rawQueryText);
    const nameOnly = expandFragranceQuery(String(name || "").trim());
    const brandOnly = expandFragranceQuery(String(brand || "").trim());
    const today = new Date().toISOString().slice(0, 10);

    const cacheKey = `${normalizeCatalogKey(queryText)}|${skipGeminiFallback ? "direct" : "full"}`;
    const hasCustomUrls = Boolean(
      belvishUrl || perfumePalaceUrl || myntraUrl || perfumeNetworkUrl || secondTheoryUrl || fragdictionUrl
    );
    if (!hasCustomUrls) {
      const cached = pricingLookupCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.data;
      }
    }

    const queryHasTester = /\btester\b/i.test(queryText);
    const isDecantOrSample = (text: string) =>
      /\b(decant|sample|sampling|discovery|partial|atomiser|atomizer|vial|miniature|1ml|2ml|3ml|5ml|8ml|10ml|15ml|20ml|30ml)\b/i.test(
        text
      ) || (!queryHasTester && /\btester\b/i.test(text));

    const tokenize = (s: string) =>
      s
        .toLowerCase()
        .replace(/['’]/g, "")
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((t) => t.length >= 2);

    const GENERIC_TITLE_FILLER = new Set([
      "eau", "de", "du", "la", "le", "les", "parfum", "toilette", "cologne",
      "edp", "edt", "edc", "for", "men", "man", "him", "women", "woman", "her",
      "pour", "homme", "femme", "unisex", "spray", "natural", "vaporisateur",
      "perfume", "fragrance", "bottle", "retail", "pack", "box", "new", "original",
      "by", "100ml", "90ml", "80ml", "75ml", "50ml", "125ml", "150ml", "200ml",
      "ml", "100", "90", "80", "75", "50", "125", "150", "200",
    ]);

    const BRAND_STOPWORDS = new Set([
      "perfumes", "perfume", "parfums", "parfum", "fragrances", "fragrance",
      "house", "official", "london", "paris", "dubai", "uae", "beauty",
    ]);

    const DISTINCT_LINE_FLANKERS = new Set([
      "chrome", "wanted", "elixir", "ice", "tropical", "black", "qahwa", "kahwa",
      "absolu", "extreme", "profumo", "profondo", "prive", "sillage", "milestone",
      "oud", "rouge", "bleu", "blue", "gold", "silver", "noir", "cobalt", "ultra",
      "beau", "scandal", "invictus", "million", "phantom", "eros", "dylan", "flame",
      "explorer", "legend", "voyage", "forever", "club", "sport", "night", "summer",
      "aqua", "acqua", "intense", "intensely", "absolutely", "extrait", "limited",
      "collectors", "collector", "fire",
    ]);

    const brandTokens = tokenize(brandOnly).filter(
      (t) => !BRAND_STOPWORDS.has(t) && !GENERIC_TITLE_FILLER.has(t)
    );
    const nameTokens = tokenize(nameOnly || queryText).filter(
      (t) => !GENERIC_TITLE_FILLER.has(t)
    );
    const meaningfulQueryTokens = tokenize(queryText).filter(
      (t) => !GENERIC_TITLE_FILLER.has(t) && !BRAND_STOPWORDS.has(t)
    );
    const allTokens = tokenize(queryText);
    const allTokenSet = new Set(allTokens);
    const queryHasExtrait = /\bextrait\b/i.test(queryText);
    const queryHasLimited = /\blimited\b/i.test(queryText);

    const scoreCandidateTitle = (title: string, vendor = ""): number => {
      const lower = title.toLowerCase();
      const combinedLower = `${vendor} ${title}`.toLowerCase();
      if (isDecantOrSample(lower)) return -100;
      const titleTokens = tokenize(lower);
      const titleTokenSet = new Set(titleTokens);
      const combinedTokenSet = new Set(tokenize(combinedLower));

      // CRITICAL: Require ALL brand tokens in title or vendor (prevents "Azzaro Sport" matching "Dior Homme Sport")
      for (const bt of brandTokens) {
        if (!combinedTokenSet.has(bt) && !combinedLower.includes(bt)) {
          return -100;
        }
      }

      // CRITICAL: Require ALL meaningful query tokens (brand + line) across vendor + title
      for (const qt of meaningfulQueryTokens) {
        if (!combinedTokenSet.has(qt) && !combinedLower.includes(qt)) {
          return -100;
        }
      }

      let nameHits = 0;
      for (const t of nameTokens) {
        if (titleTokenSet.has(t) || lower.includes(t)) nameHits += 1;
      }
      if (nameTokens.length > 0 && nameHits < nameTokens.length) {
        return -50;
      }

      let score = (nameHits + brandTokens.length) * 4;
      for (const t of allTokens) {
        if (combinedTokenSet.has(t) || combinedLower.includes(t)) score += 2;
      }

      // Heavily penalize distinct sibling lines / flankers not requested in the query
      // (e.g., reject "Azzaro Chrome Sport" when user searched "Azzaro Sport")
      for (const word of titleTokens) {
        if (allTokenSet.has(word)) continue;
        if (DISTINCT_LINE_FLANKERS.has(word)) {
          score -= 40;
        } else if (!GENERIC_TITLE_FILLER.has(word) && !brandTokens.includes(word)) {
          score -= 4;
        }
      }

      if (!queryHasExtrait && /\bextrait\b/.test(lower)) score -= 25;
      if (!queryHasLimited && /\blimited\b/.test(lower)) score -= 25;
      return score;
    };

    const pickFullBottleVariant = (variants: any[]) => {
      if (!Array.isArray(variants) || variants.length === 0) return null;
      const fullVariants = variants.filter((v) => {
        const title = String(v?.title || "");
        if (isDecantOrSample(title)) return false;
        const mlMatch = title.match(/(\d+)\s*ml/i);
        if (mlMatch && Number(mlMatch[1]) < 50) return false;
        return true;
      });
      if (fullVariants.length === 0) return null;
      return (
        fullVariants.find((v) => v.available && /retail\s*pack/i.test(String(v?.title || ""))) ||
        fullVariants.find((v) => v.available) ||
        fullVariants.find((v) => /retail\s*pack/i.test(String(v?.title || ""))) ||
        fullVariants[0]
      );
    };

    const fetchShopifyStore = async (opts: {
      retailerId:
        | "belvish"
        | "perfume_palace"
        | "perfume_network"
        | "second_theory"
        | "friday_charm"
        | "parcos"
        | "scentoria"
        | "mdp";
      retailerName: string;
      baseUrl: string;
      providedUrl: unknown;
      allowedPrefixes: string[];
    }) => {
      const fallbackQuote = {
        retailerId: opts.retailerId,
        retailerName: opts.retailerName,
        sellingPriceInr: null as number | null,
        originalPriceInr: null as number | null,
        bottleSize: "100ml",
        stockStatus: "unavailable" as "in_stock" | "sold_out" | "unavailable",
        productUrl: "",
        lastChecked: today,
        imageUrl: "",
        galleryImages: [] as string[],
        vendor: "",
        productTitle: "",
        descriptionText: "",
      };

      try {
        let productJson: any = null;
        let resolvedUrl = "";

        const providedUrlStr = typeof opts.providedUrl === "string" ? opts.providedUrl : "";
        if (
          providedUrlStr &&
          opts.allowedPrefixes.some((p) => providedUrlStr.startsWith(p))
        ) {
          const cleanUrl = providedUrlStr.split("?")[0].replace(/\/$/, "");
          const r = await fetch(`${cleanUrl}.js`, { signal: AbortSignal.timeout(7000) });
          if (r.ok) {
            const candidateJson = await r.json();
            if (scoreCandidateTitle(String(candidateJson?.title || ""), String(candidateJson?.vendor || "")) > 0) {
              productJson = candidateJson;
              resolvedUrl = cleanUrl;
            }
          }
        }

        if (!productJson) {
          const searchResp = await fetch(
            `${opts.baseUrl}/search/suggest.json?q=${encodeURIComponent(queryText)}&resources[type]=product`,
            { signal: AbortSignal.timeout(7000) }
          );
          if (searchResp.ok) {
            const searchJson: any = await searchResp.json();
            const candidates = (searchJson?.resources?.results?.products || [])
              .filter((p: any) => !isDecantOrSample(String(p?.title || "")))
              .map((p: any) => ({
                p,
                score: scoreCandidateTitle(String(p?.title || ""), String(p?.vendor || "")),
              }))
              .filter((x: any) => x.score > 0)
              .sort((a: any, b: any) => b.score - a.score);

            if (candidates.length > 0) {
              const handle = candidates[0].p.handle;
              resolvedUrl = `${opts.baseUrl}/products/${handle}`;
              const pjResp = await fetch(`${resolvedUrl}.js`, { signal: AbortSignal.timeout(7000) });
              if (pjResp.ok) {
                const candidateJson = await pjResp.json();
                if (scoreCandidateTitle(String(candidateJson?.title || ""), String(candidateJson?.vendor || "")) > 0) {
                  productJson = candidateJson;
                } else {
                  resolvedUrl = "";
                }
              }
            }
          }
        }

        if (productJson && !isDecantOrSample(String(productJson.title || ""))) {
          const variant = pickFullBottleVariant(productJson.variants || []);
          if (!variant && Array.isArray(productJson.variants) && productJson.variants.length > 0) {
            return fallbackQuote;
          }
          const sellingPrice = variant
            ? Math.round(Number(variant.price) / 100)
            : Math.round(Number(productJson.price) / 100);
          const compareAtRaw = variant ? variant.compare_at_price : productJson.compare_at_price;
          const originalPrice =
            compareAtRaw && Number(compareAtRaw) > 0 ? Math.round(Number(compareAtRaw) / 100) : null;
          const inStock = Boolean(variant ? variant.available : productJson.available);
          const rawSize = String(variant?.title && variant.title !== "Default Title" ? variant.title : "100ml");
          const sizeLabel = rawSize.replace(/\s*-\s*Retail Pack/i, "").trim() || "100ml";
          const galleryImages: string[] = Array.isArray(productJson.images)
            ? productJson.images
                .map((u: unknown) => (typeof u === "string" ? u.trim() : ""))
                .filter(Boolean)
                .map((u: string) => (u.startsWith("//") ? `https:${u}` : u))
            : [];
          const rawImg =
            typeof productJson.featured_image === "string"
              ? productJson.featured_image
              : galleryImages[0] || "";
          const resolvedImageUrl = rawImg.startsWith("//") ? `https:${rawImg}` : rawImg;
          const descriptionText = String(productJson.description || "")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 2200);

          return {
            retailerId: opts.retailerId,
            retailerName: opts.retailerName,
            sellingPriceInr: Number.isFinite(sellingPrice) && sellingPrice > 0 ? sellingPrice : null,
            originalPriceInr:
              originalPrice && Number.isFinite(sellingPrice) && originalPrice > sellingPrice ? originalPrice : null,
            bottleSize: sizeLabel,
            stockStatus: (inStock ? "in_stock" : "sold_out") as "in_stock" | "sold_out",
            productUrl: resolvedUrl,
            lastChecked: today,
            imageUrl: resolvedImageUrl,
            galleryImages,
            vendor: String(productJson.vendor || "").trim(),
            productTitle: String(productJson.title || "").trim(),
            descriptionText,
          };
        }
      } catch (err) {
        if (!isAbortOrTimeoutError(err)) {
          console.warn(`[Price Check] ${opts.retailerName} lookup failed:`, err);
        }
      }
      return fallbackQuote;
    };

    const fetchFragdiction = async () => {
      const fallbackQuote = {
        retailerId: "fragdiction" as const,
        retailerName: "Fragdiction",
        sellingPriceInr: null as number | null,
        originalPriceInr: null as number | null,
        bottleSize: "100ml",
        stockStatus: "unavailable" as "in_stock" | "sold_out" | "unavailable",
        productUrl: "",
        lastChecked: today,
        imageUrl: "",
      };

      try {
        let fdUrl = "";
        if (typeof fragdictionUrl === "string" && fragdictionUrl.startsWith("https://www.fragdiction.com/products/")) {
          const slugCheck = (fragdictionUrl.split("/products/")[1] || "").toLowerCase();
          if (meaningfulQueryTokens.every((t) => slugCheck.includes(t))) {
            fdUrl = fragdictionUrl.split("?")[0];
          }
        }
        if (!fdUrl && meaningfulQueryTokens.length > 0) {
          let urls: string[] = [];
          if (fragdictionSitemapCache && fragdictionSitemapCache.expiresAt > Date.now()) {
            urls = fragdictionSitemapCache.urls;
          } else {
            if (!fragdictionSitemapInFlight) {
              fragdictionSitemapInFlight = (async () => {
                try {
                  const sitemapResp = await fetch("https://www.fragdiction.com/sitemap.xml", {
                    signal: AbortSignal.timeout(10000),
                  });
                  if (sitemapResp.ok) {
                    const xml = await sitemapResp.text();
                    const extracted = Array.from(
                      xml.match(/https:\/\/www\.fragdiction\.com\/products\/[^<]+/g) || []
                    );
                    fragdictionSitemapCache = {
                      urls: extracted,
                      expiresAt: Date.now() + 30 * 60 * 1000,
                    };
                    return extracted;
                  }
                } catch {
                  // Cooldown briefly so slow third-party sitemap doesn't stall every request
                }
                fragdictionSitemapCache = {
                  urls: [],
                  expiresAt: Date.now() + 3 * 60 * 1000,
                };
                return [];
              })().finally(() => {
                fragdictionSitemapInFlight = null;
              });
            }
            urls = await fragdictionSitemapInFlight;
          }

          if (urls.length > 0) {
            const candidate = urls
              .filter((u) => {
                const lower = u.toLowerCase();
                if (/decant|sample|partial|retail-level|tester/.test(lower)) return false;
                if (!queryHasExtrait && /extrait/.test(lower)) return false;
                if (!queryHasLimited && /limited/.test(lower)) return false;
                const mlMatch = lower.match(/(\d+)ml/);
                if (mlMatch && Number(mlMatch[1]) < 50) return false;
                return true;
              })
              .map((u) => {
                const slug = (u.split("/products/")[1] || "").toLowerCase();
                const slugWords = slug.split(/[^a-z0-9]+/).filter(Boolean);
                const hits = meaningfulQueryTokens.filter((t) => slugWords.includes(t) || slug.includes(t)).length;
                let penalty = 0;
                for (const w of slugWords) {
                  if (!allTokenSet.has(w) && DISTINCT_LINE_FLANKERS.has(w)) {
                    penalty += 35;
                  }
                }
                const retailBonus = slug.includes("retail") ? 1 : 0;
                return { u, hits, score: hits * 4 + retailBonus - penalty };
              })
              .filter((x) => x.hits >= meaningfulQueryTokens.length && x.score > 0)
              .sort((a, b) => b.score - a.score)[0];

            if (candidate) fdUrl = candidate.u;
          }
        }

        if (fdUrl) {
          const htmlResp = await fetch(fdUrl, { signal: AbortSignal.timeout(9000) });
          if (htmlResp.ok) {
            const html = await htmlResp.text();
            const ogImg = extractOgImageFromHtml(html);
            const unescaped = html.replace(/\\"/g, '"');
            const payloadMatch = unescaped.match(
              /"price":(\d+),"salePrice":(null|\d+),[\s\S]{0,600}?"inStock":(true|false)/
            );
            const sizeMatch = fdUrl.match(/(\d+ml)/i);
            const bottleSize = sizeMatch ? sizeMatch[1].toLowerCase() : "100ml";

            if (payloadMatch) {
              const basePrice = Number(payloadMatch[1]);
              const salePrice = payloadMatch[2] !== "null" ? Number(payloadMatch[2]) : null;
              const sellingPriceInr = salePrice && salePrice > 0 && salePrice < basePrice ? salePrice : basePrice;
              const originalPriceInr =
                salePrice && salePrice > 0 && salePrice < basePrice ? basePrice : null;
              const inStock = payloadMatch[3] === "true";

              return {
                retailerId: "fragdiction" as const,
                retailerName: "Fragdiction",
                sellingPriceInr: Number.isFinite(sellingPriceInr) && sellingPriceInr > 0 ? sellingPriceInr : null,
                originalPriceInr,
                bottleSize,
                stockStatus: (inStock ? "in_stock" : "sold_out") as "in_stock" | "sold_out",
                productUrl: fdUrl,
                lastChecked: today,
                imageUrl: ogImg,
              };
            }

            const ldMatches = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
            for (const m of ldMatches) {
              if (!m[1].includes('"Product"')) continue;
              try {
                const parsed = JSON.parse(m[1]);
                const offer = Array.isArray(parsed?.offers) ? parsed.offers[0] : parsed?.offers;
                if (offer && Number(offer.price) > 0) {
                  const inStock = String(offer.availability || "").toLowerCase().includes("instock");
                  return {
                    retailerId: "fragdiction" as const,
                    retailerName: "Fragdiction",
                    sellingPriceInr: Math.round(Number(offer.price)),
                    originalPriceInr: null,
                    bottleSize,
                    stockStatus: (inStock ? "in_stock" : "sold_out") as "in_stock" | "sold_out",
                    productUrl: fdUrl,
                    lastChecked: today,
                    imageUrl: ogImg,
                  };
                }
              } catch {
                // Ignore parse errors
              }
            }
          }
        }
      } catch (err) {
        if (!isAbortOrTimeoutError(err)) {
          console.warn("[Price Check] Fragdiction lookup failed:", err);
        }
      }
      return fallbackQuote;
    };

    const [belvishRaw, ppRaw, pnRaw, stRaw, fcRaw, parcosRaw, scentoriaRaw, mdpRaw, fdRaw] = await Promise.all([
      fetchShopifyStore({
        retailerId: "belvish",
        retailerName: "Belvish",
        baseUrl: "https://belvish.com",
        providedUrl: belvishUrl,
        allowedPrefixes: ["https://belvish.com/products/", "https://www.belvish.com/products/"],
      }),
      fetchShopifyStore({
        retailerId: "perfume_palace",
        retailerName: "Perfume Palace",
        baseUrl: "https://perfumepalace.in",
        providedUrl: perfumePalaceUrl,
        allowedPrefixes: ["https://perfumepalace.in/products/", "https://www.perfumepalace.in/products/"],
      }),
      fetchShopifyStore({
        retailerId: "perfume_network",
        retailerName: "Perfume Network India",
        baseUrl: "https://www.perfumenetwork.in",
        providedUrl: perfumeNetworkUrl,
        allowedPrefixes: ["https://www.perfumenetwork.in/products/", "https://perfumenetwork.in/products/"],
      }),
      fetchShopifyStore({
        retailerId: "second_theory",
        retailerName: "Second Theory",
        baseUrl: "https://second-theory.com",
        providedUrl: secondTheoryUrl,
        allowedPrefixes: ["https://second-theory.com/products/", "https://www.second-theory.com/products/"],
      }),
      fetchShopifyStore({
        retailerId: "friday_charm",
        retailerName: "FridayCharm",
        baseUrl: "https://www.fridaycharm.com",
        providedUrl: "",
        allowedPrefixes: ["https://www.fridaycharm.com/products/", "https://fridaycharm.com/products/"],
      }),
      fetchShopifyStore({
        retailerId: "parcos",
        retailerName: "Parcos",
        baseUrl: "https://www.parcos.com",
        providedUrl: "",
        allowedPrefixes: ["https://www.parcos.com/products/", "https://parcos.com/products/"],
      }),
      fetchShopifyStore({
        retailerId: "scentoria",
        retailerName: "Scentoria",
        baseUrl: "https://scentoria.co.in",
        providedUrl: "",
        allowedPrefixes: ["https://scentoria.co.in/products/", "https://www.scentoria.co.in/products/"],
      }),
      fetchShopifyStore({
        retailerId: "mdp",
        retailerName: "Maison Des Parfums",
        baseUrl: "https://www.mdpindia.com",
        providedUrl: "",
        allowedPrefixes: ["https://www.mdpindia.com/products/", "https://mdpindia.com/products/"],
      }),
      fetchFragdiction(),
    ]);

    const { imageUrl: belvishImageUrl, galleryImages: belvishGallery, vendor: belvishVendor, productTitle: belvishTitle, descriptionText: belvishDesc, ...belvishQuote } = belvishRaw;
    const { imageUrl: ppImageUrl, galleryImages: ppGallery, vendor: ppVendor, productTitle: ppTitle, descriptionText: ppDesc, ...ppQuote } = ppRaw;
    const { imageUrl: pnImageUrl, galleryImages: pnGallery, vendor: pnVendor, productTitle: pnTitle, descriptionText: pnDesc, ...pnQuote } = pnRaw;
    const { imageUrl: stImageUrl, galleryImages: stGallery, vendor: stVendor, productTitle: stTitle, descriptionText: stDesc, ...stQuote } = stRaw;
    const { imageUrl: fcImageUrl, galleryImages: fcGallery, vendor: fcVendor, productTitle: fcTitle, descriptionText: fcDesc, ...fcQuote } = fcRaw;
    const { imageUrl: parcosImageUrl, galleryImages: parcosGallery, vendor: parcosVendor, productTitle: parcosTitle, descriptionText: parcosDesc, ...parcosQuote } = parcosRaw;
    const { imageUrl: scentoriaImageUrl, galleryImages: scentoriaGallery, vendor: scentoriaVendor, productTitle: scentoriaTitle, descriptionText: scentoriaDesc, ...scentoriaQuote } = scentoriaRaw;
    const { imageUrl: mdpImageUrl, galleryImages: mdpGallery, vendor: mdpVendor, productTitle: mdpTitle, descriptionText: mdpDesc, ...mdpQuote } = mdpRaw;
    const { imageUrl: fdImageUrl, ...fdQuote } = fdRaw;

    const myntraQuote = {
      retailerId: "myntra" as const,
      retailerName: "Myntra",
      sellingPriceInr: null as number | null,
      originalPriceInr: null as number | null,
      bottleSize: "100ml",
      stockStatus: "unavailable" as "in_stock" | "sold_out" | "unavailable",
      productUrl: typeof myntraUrl === "string" ? myntraUrl : "",
      lastChecked: today,
    };

    const directQuotes = [belvishQuote, ppQuote, myntraQuote, pnQuote, stQuote, fdQuote];
    const extraStoreCandidates = [parcosQuote, fcQuote, scentoriaQuote, mdpQuote];
    const hasPriorityDirectStock = [belvishQuote, ppQuote].some(
      (q) => q.stockStatus === "in_stock" && q.sellingPriceInr !== null && q.sellingPriceInr > 0
    );
    const hasAnyDirectStock = [...directQuotes, ...extraStoreCandidates].some(
      (q) => q.stockStatus === "in_stock" && q.sellingPriceInr !== null && q.sellingPriceInr > 0
    );

    let webFallbackImageUrl = "";
    const extraQuotes: any[] = [];
    for (const storeQuote of extraStoreCandidates) {
      if (storeQuote.stockStatus !== "unavailable" && storeQuote.sellingPriceInr !== null && storeQuote.sellingPriceInr > 0) {
        extraQuotes.push({
          retailerId: "web_seller" as const,
          retailerName: storeQuote.retailerName,
          sellingPriceInr: storeQuote.sellingPriceInr,
          originalPriceInr: storeQuote.originalPriceInr,
          bottleSize: storeQuote.bottleSize,
          stockStatus: storeQuote.stockStatus,
          productUrl: storeQuote.productUrl,
          lastChecked: today,
        });
      }
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (apiKey && queryText && !skipGeminiFallback && (!hasPriorityDirectStock || !hasAnyDirectStock)) {
      try {
        const ai = createGeminiClient(apiKey);
        const searchPrompt = `Search for full retail bottle pricing and official product info (NOT decants/samples, and match ONLY the exact "${queryText}" flanker — never substitute sibling flankers like Chrome Sport for Azzaro Sport).
Check genuine Indian sellers first, then official brand websites & trusted global stores:
1. Belvish (belvish.com)
2. Perfume Palace (perfumepalace.in)
3. Myntra (myntra.com)
4. Other authentic Indian sellers (Nykaa, Sephora India, Parcos, Tata CLiQ Luxury, Shoppers Stop, Tira, Amazon.in)
5. Official brand website (e.g. azzaro.com, dior.com, yslbeauty.com) or Fragrantica / FragranceNet / Notino if Indian stores do not carry "${queryText}"

Return ONLY a raw JSON object:
{
  "myntra": {
    "sellingPriceInr": number or null,
    "originalPriceInr": number or null,
    "bottleSize": "e.g. 100ml",
    "stockStatus": "in_stock | sold_out | unavailable",
    "productUrl": "Verified https://www.myntra.com/... URL if found, otherwise empty string"
  },
  "belvishFallback": {
    "sellingPriceInr": number or null,
    "bottleSize": "e.g. 100ml",
    "stockStatus": "in_stock | sold_out | unavailable",
    "productUrl": "Verified https://belvish.com/... URL if found, otherwise empty string"
  },
  "perfumePalaceFallback": {
    "sellingPriceInr": number or null,
    "bottleSize": "e.g. 100ml",
    "stockStatus": "in_stock | sold_out | unavailable",
    "productUrl": "Verified https://perfumepalace.in/... URL if found, otherwise empty string"
  },
  "otherGenuineSeller": {
    "retailerName": "Verified authentic seller or official brand house name (e.g. Nykaa, Sephora India, Azzaro Official, FragranceNet) if found, else empty string",
    "sellingPrice": number or null,
    "currency": "INR | USD | EUR | GBP | AED",
    "originalPrice": number or null,
    "bottleSize": "e.g. 100ml",
    "stockStatus": "in_stock | sold_out | unavailable",
    "productUrl": "Verified https://... URL if found, else empty string"
  },
  "bottleImageUrl": "Direct HTTPS bottle image URL from official brand website, Fragrantica (fimgs.net), Belvish, Perfume Palace, Myntra, or Nykaa (NEVER whiffculture.com) if found, else empty string"
}
Rules: Never invent prices or URLs. Leave unavailable fields null or "".`;

        let geminiResp: any = null;
        for (const searchModel of ["gemini-4-hydrogen", "gemini-3.5-flash-lite"]) {
          try {
            geminiResp = await generateContentWithRetry(ai, {
              model: searchModel,
              contents: searchPrompt,
              config: { tools: [{ googleSearch: {} }] },
            });
            break;
          } catch {
            // Try fallback model
          }
        }
        if (!geminiResp) {
          throw new Error("Search quota unavailable");
        }
        const raw = (geminiResp.text || "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          const applyGroundedPrice = (target: any, src: any, expectedDomain?: string) => {
            if (!src || typeof src !== "object") return;
            const p = Number(src.sellingPriceInr ?? src.sellingPrice);
            const url = typeof src.productUrl === "string" ? src.productUrl.trim() : "";
            const isRedirectProxy = url.includes("vertexaisearch.cloud.google.com");
            if (Number.isFinite(p) && p > 300 && p < 150000) {
              target.sellingPriceInr = Math.round(p);
              const orig = Number(src.originalPriceInr ?? src.originalPrice);
              if (Number.isFinite(orig) && orig > target.sellingPriceInr) {
                target.originalPriceInr = Math.round(orig);
              }
              target.bottleSize = String(src.bottleSize || target.bottleSize || "100ml").trim();
              target.stockStatus =
                src.stockStatus === "sold_out"
                  ? "sold_out"
                  : src.stockStatus === "in_stock"
                    ? "in_stock"
                    : "unavailable";
              if (
                url &&
                !isRedirectProxy &&
                isSafePublicHttpUrl(url) &&
                (!expectedDomain || url.toLowerCase().includes(expectedDomain))
              ) {
                target.productUrl = url;
              }
            }
          };

          applyGroundedPrice(myntraQuote, parsed.myntra, "myntra.com");
          if (belvishQuote.stockStatus === "unavailable" && parsed.belvishFallback) {
            applyGroundedPrice(belvishQuote, parsed.belvishFallback, "belvish.com");
          }
          if (ppQuote.stockStatus === "unavailable" && parsed.perfumePalaceFallback) {
            applyGroundedPrice(ppQuote, parsed.perfumePalaceFallback, "perfumepalace.in");
          }

          const o = parsed.otherGenuineSeller;
          const rawOtherAmt = Number(o?.sellingPrice ?? o?.sellingPriceInr);
          const otherCurrency = String(o?.currency || "INR").trim().toUpperCase();
          const otherInr = convertToInr(rawOtherAmt, otherCurrency);
          if (
            !hasAnyDirectStock &&
            myntraQuote.stockStatus === "unavailable" &&
            o?.retailerName &&
            otherInr !== null
          ) {
            const sellerUrl = typeof o.productUrl === "string" ? o.productUrl.trim() : "";
            if (!sellerUrl.toLowerCase().includes("whiffculture")) {
              const rawOrig = Number(o.originalPrice ?? o.originalPriceInr);
              const origInr = convertToInr(rawOrig, otherCurrency);
              const baseSellerName = String(o.retailerName).trim().slice(0, 48);
              const displaySellerName =
                otherCurrency !== "INR"
                  ? `${baseSellerName} (~${otherCurrency} ${Math.round(rawOtherAmt)})`
                  : baseSellerName;
              extraQuotes.push({
                retailerId: "web_seller" as const,
                retailerName: displaySellerName,
                sellingPriceInr: otherInr,
                originalPriceInr: origInr && origInr > otherInr ? origInr : null,
                bottleSize: String(o.bottleSize || "100ml").trim(),
                stockStatus:
                  o.stockStatus === "sold_out"
                    ? ("sold_out" as const)
                    : o.stockStatus === "in_stock"
                      ? ("in_stock" as const)
                      : ("unavailable" as const),
                productUrl: isSafePublicHttpUrl(sellerUrl) ? sellerUrl : "",
                lastChecked: today,
              });
            }
          }

          if (typeof parsed.bottleImageUrl === "string" && parsed.bottleImageUrl.trim()) {
            const candidate = await validateCandidateImageUrl(parsed.bottleImageUrl, 8000);
            if (candidate) webFallbackImageUrl = candidate;
          }

          // Try Fragrantica CDN & grounded web pages if Gemini grounding returned product URLs
          const chunks = geminiResp.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          for (const ch of chunks) {
            const uri = String(ch?.web?.uri || "").trim();
            if (!uri) continue;
            if (
              !webFallbackImageUrl &&
              isCanonicalFragranticaUrl(uri) &&
              doesFragranticaUrlMatchTarget(uri, brandOnly, nameOnly)
            ) {
              for (const fImg of extractFragranticaImageCandidates(uri)) {
                const okImg = await validateCandidateImageUrl(fImg, 8000);
                if (okImg) {
                  webFallbackImageUrl = okImg;
                  break;
                }
              }
            }
          }

          if (o?.productUrl && isSafePublicHttpUrl(o.productUrl) && (!webFallbackImageUrl || extraQuotes.length === 0)) {
            try {
              const pResp = await fetch(o.productUrl, {
                headers: { "User-Agent": "Mozilla/5.0 (compatible; Fragpedia/1.0)" },
                signal: AbortSignal.timeout(6000),
              });
              if (pResp.ok) {
                const html = await pResp.text();
                const extracted = extractStructuredProductFromHtml(html);
                if (!webFallbackImageUrl) {
                  for (const candImg of extracted.imageUrls.slice(0, 3)) {
                    const okImg = await validateCandidateImageUrl(candImg, 10000);
                    if (okImg) {
                      webFallbackImageUrl = okImg;
                      break;
                    }
                  }
                }
                if (extraQuotes.length === 0 && !hasAnyDirectStock && extracted.priceInr) {
                  const hostLabel = new URL(o.productUrl).hostname.replace(/^www\./, "");
                  extraQuotes.push({
                    retailerId: "web_seller" as const,
                    retailerName: extracted.rawPriceLabel
                      ? `${hostLabel} (~${extracted.rawPriceLabel})`
                      : hostLabel,
                    sellingPriceInr: extracted.priceInr,
                    originalPriceInr: null,
                    bottleSize: "100ml",
                    stockStatus: extracted.inStock ? ("in_stock" as const) : ("sold_out" as const),
                    productUrl: o.productUrl,
                    lastChecked: today,
                  });
                }
              }
            } catch {
              // Ignore non-scrapable external seller page
            }
          }
        }
      } catch {
        // Non-fatal; direct Shopify quotes remain intact
      }
    }

    const quotes = [...directQuotes, ...extraQuotes];
    const resolvedImageUrl =
      belvishImageUrl ||
      ppImageUrl ||
      parcosImageUrl ||
      pnImageUrl ||
      stImageUrl ||
      fcImageUrl ||
      scentoriaImageUrl ||
      mdpImageUrl ||
      fdImageUrl ||
      webFallbackImageUrl ||
      "";
    const galleryImages = Array.from(
      new Set(
        [
          ...belvishGallery,
          ...ppGallery,
          ...parcosGallery,
          ...pnGallery,
          ...stGallery,
          ...fcGallery,
          ...scentoriaGallery,
          ...mdpGallery,
          ...(fdImageUrl ? [fdImageUrl] : []),
          ...(webFallbackImageUrl ? [webFallbackImageUrl] : []),
        ].filter((u) => Boolean(u) && !u.toLowerCase().includes("whiffculture"))
      )
    );
    const storeMeta = {
      vendor: belvishVendor || ppVendor || parcosVendor || pnVendor || stVendor || fcVendor || scentoriaVendor || mdpVendor || "",
      productTitle: belvishTitle || ppTitle || parcosTitle || pnTitle || stTitle || fcTitle || scentoriaTitle || mdpTitle || "",
      descriptionText: belvishDesc || ppDesc || parcosDesc || pnDesc || stDesc || fcDesc || scentoriaDesc || mdpDesc || "",
      galleryImages,
    };

    const PRIORITY_RETAILERS = new Set(["belvish", "perfume_palace", "myntra"]);
    const inStockQuotes = quotes.filter(
      (q) => q.stockStatus === "in_stock" && q.sellingPriceInr !== null && q.sellingPriceInr > 0
    );
    const unconfirmedPricedQuotes = quotes.filter(
      (q) => q.stockStatus === "unavailable" && q.sellingPriceInr !== null && q.sellingPriceInr > 0
    );
    const soldOutQuotes = quotes.filter(
      (q) => q.stockStatus === "sold_out" && q.sellingPriceInr !== null && q.sellingPriceInr > 0
    );

    const priorityInStock = inStockQuotes.filter((q) => PRIORITY_RETAILERS.has(q.retailerId));
    const prioritySoldOut = soldOutQuotes.filter((q) => PRIORITY_RETAILERS.has(q.retailerId));

    const pickCheapest = (list: typeof quotes) =>
      list.reduce((best, cur) =>
        (cur.sellingPriceInr ?? Infinity) < (best.sellingPriceInr ?? Infinity) ? cur : best
      );

    const bestQuote =
      priorityInStock.length > 0
        ? pickCheapest(priorityInStock)
        : inStockQuotes.length > 0
          ? pickCheapest(inStockQuotes)
          : unconfirmedPricedQuotes.length > 0
            ? pickCheapest(unconfirmedPricedQuotes)
            : prioritySoldOut.length > 0
              ? pickCheapest(prioritySoldOut)
              : soldOutQuotes.length > 0
                ? pickCheapest(soldOutQuotes)
                : null;

    const finalPayload = !bestQuote
      ? {
          primarySource: "unavailable" as const,
          retailerName: "Unavailable",
          sellingPriceInr: null,
          originalPriceInr: null,
          bottleSize: "",
          stockStatus: "unavailable" as const,
          productUrl: "",
          imageUrl: resolvedImageUrl,
          fallbackChecked: true,
          lastChecked: today,
          retailerQuotes: quotes,
          storeMeta,
        }
      : {
          primarySource: bestQuote.retailerId,
          retailerName: bestQuote.retailerName,
          sellingPriceInr: bestQuote.sellingPriceInr,
          originalPriceInr: bestQuote.originalPriceInr,
          bottleSize: bestQuote.bottleSize,
          stockStatus: bestQuote.stockStatus,
          productUrl: bestQuote.productUrl,
          imageUrl: resolvedImageUrl,
          fallbackChecked: true,
          lastChecked: today,
          retailerQuotes: quotes,
          storeMeta,
        };

    if (!hasCustomUrls) {
      pricingLookupCache.set(cacheKey, { expiresAt: Date.now() + 15 * 60 * 1000, data: finalPayload });
    }
    return finalPayload;
  }

  app.post("/api/check-price", async (req, res): Promise<any> => {
    try {
      const {
        name,
        brand,
        belvishUrl,
        perfumePalaceUrl,
        myntraUrl,
        perfumeNetworkUrl,
        secondTheoryUrl,
        fragdictionUrl,
      } = req.body || {};
      const queryText = [brand, name].filter(Boolean).join(" ").trim();
      if (!queryText) {
        return res.status(400).json({ error: "Fragrance name or brand is required." });
      }
      const { storeMeta: _meta, ...result } = await lookupIndianStorePricing({
        name,
        brand,
        belvishUrl,
        perfumePalaceUrl,
        myntraUrl,
        perfumeNetworkUrl,
        secondTheoryUrl,
        fragdictionUrl,
      });
      return res.json(result);
    } catch (error: any) {
      console.error("[Backend] /api/check-price error:", error);
      return res.status(500).json({ error: error.message || "Failed to check live Indian retail price." });
    }
  });

  async function findFragranceMedia(opts: {
    brand: string;
    name: string;
    currentImageUrl?: string;
    galleryImages?: string[];
    fragranticaUrl?: string;
    groundingChunks?: any[];
  }): Promise<{ imageUrl: string; heroImageUrl: string; fragranticaUrl?: string }> {
    const query = expandFragranceQuery([opts.brand, opts.name].filter(Boolean).join(" ").trim());
    const mediaCacheKey = normalizeCatalogKey(query);
    if (!opts.currentImageUrl && mediaCacheKey) {
      const cached = mediaLookupCache.get(mediaCacheKey);
      if (cached && cached.expiresAt > Date.now() && cached.data.imageUrl) {
        return cached.data;
      }
    }

    const rawCurrent = (opts.currentImageUrl || "").trim();
    const whiteFallbackUrl =
      rawCurrent && !rawCurrent.toLowerCase().includes("whiffculture") ? rawCurrent : "";
    const gallery = (opts.galleryImages || []).filter(
      (u) => Boolean(u) && !u.toLowerCase().includes("whiffculture")
    );

    let fallbackBottleUrl = whiteFallbackUrl;
    if (!fallbackBottleUrl && gallery.length > 0) {
      for (const candidate of gallery) {
        const verified = await validateCandidateImageUrl(candidate, 10000);
        if (verified) {
          fallbackBottleUrl = verified;
          break;
        }
      }
    }

    // 1. Check Fragrantica official CDN (`fimgs.net/mdimg/perfume/o.<id>.jpg`) whenever URL/ID is known
    let resolvedFragranticaUrl = String(opts.fragranticaUrl || "").trim();
    if (!resolvedFragranticaUrl.includes("fragrantica.com/perfume/") && Array.isArray(opts.groundingChunks)) {
      const chunkHit = opts.groundingChunks.find(
        (c: any) => typeof c?.web?.uri === "string" && c.web.uri.includes("fragrantica.com/perfume/")
      );
      if (chunkHit?.web?.uri) resolvedFragranticaUrl = chunkHit.web.uri;
    }

    let fragranticaBottleUrl = "";
    for (const fImg of extractFragranticaImageCandidates(resolvedFragranticaUrl)) {
      const verified = await validateCandidateImageUrl(fImg, 8000);
      if (verified) {
        fragranticaBottleUrl = verified;
        if (!fallbackBottleUrl) fallbackBottleUrl = verified;
        break;
      }
    }

    let betterBottleUrl = "";
    let heroImageUrl = "";
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    const needsGeminiMediaLookup = !fallbackBottleUrl || (!heroImageUrl && gallery.length < 2);
    if (apiKey && needsGeminiMediaLookup) {
      try {
        const ai = createGeminiClient(apiKey);
        const prompt = `Search the official brand website (e.g. azzaro.com, dior.com, yslbeauty.com, rasasi.com), Fragrantica, Parfumo, Myntra, Nykaa, Sephora, FragranceNet, and Belvish for "${query}".
Return ONLY a raw JSON object:
{
  "editorialBottleUrl": "Direct HTTPS image URL (.jpg, .png, or .webp) of a richer, high-resolution bottle photograph of ${query} with a styled studio or lifestyle background (NEVER whiffculture.com). Empty string if only plain white photos exist.",
  "whiteBottleUrl": "Direct HTTPS image URL (.jpg, .png, or .webp) of the clean retail ${query} bottle on a white background if found (NEVER whiffculture.com), else empty string",
  "heroImageUrl": "Direct HTTPS image URL (.jpg, .png, or .webp) of an official brand campaign editorial photo, model portrait holding/wearing the bottle, or atmospheric lifestyle advert banner for ${query} (NEVER whiffculture.com) if found, else empty string",
  "fragranticaUrl": "Exact https://www.fragrantica.com/perfume/... URL for ${query} if found, else empty string",
  "officialPageUrl": "Direct HTTPS product or campaign page URL from the official fragrance house website (e.g. azzaro.com) or major retailer if found, otherwise empty string"
}
Rules:
- Match ONLY "${query}" (never substitute a sibling flanker like Chrome Sport for Azzaro Sport).
- Only return real URLs directly from grounded search results. Never use whiffculture.com.`;

        let response: any = null;
        for (const searchModel of ["gemini-4-hydrogen", "gemini-3.5-flash-lite"]) {
          try {
            response = await generateContentWithRetry(ai, {
              model: searchModel,
              contents: prompt,
              config: { tools: [{ googleSearch: {} }] },
            });
            break;
          } catch {
            // Try fallback search model
          }
        }
        if (!response) {
          throw new Error("Media search unavailable");
        }

        const raw = (response.text || "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : {};

        // Check Fragrantica URL from response or grounding chunks for fimgs.net high-res bottle photo
        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        let foundFragUrl = String(parsed?.fragranticaUrl || resolvedFragranticaUrl || "").trim();
        if (!foundFragUrl.includes("fragrantica.com/perfume/")) {
          const chunkFrag = chunks.find(
            (c: any) => typeof c?.web?.uri === "string" && c.web.uri.includes("fragrantica.com/perfume/")
          );
          if (chunkFrag?.web?.uri) foundFragUrl = chunkFrag.web.uri;
        }
        if (foundFragUrl.includes("fragrantica.com/perfume/")) {
          resolvedFragranticaUrl = foundFragUrl;
          if (!fragranticaBottleUrl) {
            for (const fImg of extractFragranticaImageCandidates(foundFragUrl)) {
              const verified = await validateCandidateImageUrl(fImg, 8000);
              if (verified) {
                fragranticaBottleUrl = verified;
                if (!fallbackBottleUrl) fallbackBottleUrl = verified;
                break;
              }
            }
          }
        }

        if (typeof parsed?.editorialBottleUrl === "string" && parsed.editorialBottleUrl.trim()) {
          betterBottleUrl = await validateCandidateImageUrl(parsed.editorialBottleUrl, 12000);
        }
        if (!fallbackBottleUrl && typeof parsed?.whiteBottleUrl === "string" && parsed.whiteBottleUrl.trim()) {
          fallbackBottleUrl = await validateCandidateImageUrl(parsed.whiteBottleUrl, 8000);
        }
        const primaryBottle = betterBottleUrl || fallbackBottleUrl || fragranticaBottleUrl;
        if (typeof parsed?.heroImageUrl === "string" && parsed.heroImageUrl.trim()) {
          const candidateHero = await validateCandidateImageUrl(parsed.heroImageUrl, 16000);
          if (candidateHero && candidateHero.split("?")[0] !== primaryBottle.split("?")[0]) {
            heroImageUrl = candidateHero;
          }
        }

        const candidatePages: string[] = [];
        if (typeof parsed?.officialPageUrl === "string" && isSafePublicHttpUrl(parsed.officialPageUrl)) {
          candidatePages.push(parsed.officialPageUrl);
        }
        for (const ch of chunks) {
          const u = String(ch?.web?.uri || "").trim();
          if (u && isSafePublicHttpUrl(u) && !u.includes("fragrantica.com")) {
            candidatePages.push(u);
          }
        }
        for (const pageUrl of candidatePages.slice(0, 2)) {
          if (betterBottleUrl && heroImageUrl && fallbackBottleUrl) break;
          try {
            const pageResp = await fetch(pageUrl, {
              headers: { "User-Agent": "Mozilla/5.0 (compatible; Fragpedia/1.0)" },
              signal: AbortSignal.timeout(6000),
            });
            if (!pageResp.ok) continue;
            const html = await pageResp.text();
            const extracted = extractStructuredProductFromHtml(html);
            for (const candImg of extracted.imageUrls.slice(0, 3)) {
              const verifiedOg = await validateCandidateImageUrl(candImg, 12000);
              if (!verifiedOg) continue;
              if (!betterBottleUrl && !fallbackBottleUrl) {
                fallbackBottleUrl = verifiedOg;
              } else if (
                !heroImageUrl &&
                verifiedOg.split("?")[0] !== (betterBottleUrl || fallbackBottleUrl).split("?")[0]
              ) {
                heroImageUrl = verifiedOg;
              }
            }
          } catch {
            // Ignore unreachable brand page
          }
        }
      } catch {
        // Fall back cleanly to Fragrantica CDN or retail bottle photo on quota/network error
      }
    }

    const resolvedBottleUrl = betterBottleUrl || fallbackBottleUrl || fragranticaBottleUrl;

    if (!heroImageUrl) {
      const bottleBase = resolvedBottleUrl.split("?")[0];
      const secondaryGallery = gallery.filter((g) => g.split("?")[0] !== bottleBase);
      for (const candidate of secondaryGallery.slice(0, 3)) {
        const verified = await validateCandidateImageUrl(candidate, 16000);
        if (verified) {
          heroImageUrl = verified;
          break;
        }
      }
    }

    const result = {
      imageUrl: resolvedBottleUrl,
      heroImageUrl,
      ...(resolvedFragranticaUrl ? { fragranticaUrl: resolvedFragranticaUrl } : {}),
    };
    if (mediaCacheKey && result.imageUrl) {
      mediaLookupCache.set(mediaCacheKey, {
        expiresAt: Date.now() + 30 * 60 * 1000,
        data: { imageUrl: result.imageUrl, heroImageUrl: result.heroImageUrl },
      });
    }
    return result;
  }

  app.post("/api/find-fragrance-images", async (req, res): Promise<any> => {
    try {
      const name = String(req.body?.name || "").trim();
      const brand = String(req.body?.brand || "").trim();
      const currentImageUrl = String(req.body?.currentImageUrl || "").trim();
      const fragranticaUrl = String(req.body?.fragranticaUrl || "").trim();
      if (!name && !brand) {
        return res.status(400).json({ error: "Brand or fragrance name is required." });
      }
      const pricing = await lookupIndianStorePricing({ name, brand, skipGeminiFallback: true });
      const cleanCurrent = currentImageUrl.toLowerCase().includes("whiffculture") ? "" : currentImageUrl;
      const resolvedCurrentBottle = cleanCurrent || pricing.imageUrl || "";
      const media = await findFragranceMedia({
        brand,
        name,
        currentImageUrl: resolvedCurrentBottle,
        galleryImages: pricing.storeMeta?.galleryImages || [],
        fragranticaUrl,
      });
      return res.json(media);
    } catch (error: any) {
      console.error("[Backend] /api/find-fragrance-images error:", error);
      return res.status(500).json({ error: error.message || "Failed to look up fragrance images." });
    }
  });

  function extractStructuredNotesFromText(text: string): { top: string[]; heart: string[]; base: string[] } | null {
    if (!text) return null;
    const cleanList = (seg?: string) =>
      (seg || "")
        .split(/[,•|·]|\band\b/i)
        .map((s) => s.replace(/^[:\-\s]+|[\.\;\s]+$/g, "").trim())
        .filter((s) => s.length >= 2 && s.length <= 45);

    const topMatch = text.match(/top\s+notes?\s*(?:are|:|-)\s*([^\n\.;]+(?:\.[^\n]+)?)/i);
    const heartMatch = text.match(/(?:middle|heart)\s+notes?\s*(?:are|:|-)\s*([^\n\.;]+(?:\.[^\n]+)?)/i);
    const baseMatch = text.match(/base\s+notes?\s*(?:are|:|-)\s*([^\n\.;]+)/i);
    const top = cleanList(topMatch?.[1]?.split(/middle|heart|base/i)[0]);
    const heart = cleanList(heartMatch?.[1]?.split(/base/i)[0]);
    const base = cleanList(baseMatch?.[1]);
    if (top.length + heart.length + base.length >= 2) {
      return { top, heart, base };
    }
    return null;
  }

  app.post("/api/verify-notes", async (req, res): Promise<any> => {
    const name = String(req.body?.name || "").trim();
    const brand = String(req.body?.brand || "").trim();
    const fragranticaUrlInput = String(req.body?.fragranticaUrl || "").trim();
    const query = [brand, name].filter(Boolean).join(" ").trim();
    if (!query) {
      return res.status(400).json({ error: "Brand and fragrance name are required." });
    }

    const catalogHit = findVerifiedFragranceRecord(brand, name);
    if (catalogHit) {
      return res.json({
        notes: catalogHit.notes,
        category: catalogHit.category,
        fragranticaUrl: catalogHit.fragranticaUrl,
        fragranticaVerified: catalogHit.fragranticaVerified,
        noteSourceLabel: catalogHit.noteSourceLabel,
      });
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.",
      });
    }

    try {
      const storeLookup = await lookupIndianStorePricing({ name, brand }).catch(() => null);
      const storeDesc = storeLookup?.storeMeta?.descriptionText || "";
      const storeHint = storeDesc
        ? `\nIndian retailer listing excerpt for "${query}":\n${storeDesc}\n`
        : "";

      const ai = createGeminiClient(apiKey);
      const prompt = `Verify the EXACT olfactory note pyramid on Fragrantica (or official fragrance house specifications if unlisted on Fragrantica) for "${query}"${fragranticaUrlInput ? ` (Reference URL: ${fragranticaUrlInput})` : ""}.${storeHint}
CRITICAL ACCURACY RULES:
- Verify the EXACT notes published specifically for "${query}" — NEVER substitute or copy notes from an inspiration/clone parent fragrance (for example: do NOT copy Louis Vuitton Imagination notes for Arabiyat Marwa, Creed Aventus notes for Afnan Supremacy, PDM Althair notes for Liquid Brun, or JPG Le Beau notes for Rasasi Hawas Tropical).
- Distinguish flankers carefully (e.g. Hawas vs Hawas Ice vs Hawas Tropical vs Hawas Black vs Hawas Elixir have completely different pyramids).
- Never guess or invent notes. Only list notes confirmed for "${query}".

Return ONLY a single raw JSON object (no markdown commentary):
{
  "category": "Exact Fragrantica olfactory family e.g. Aromatic, Chypre Fruity, Oriental Vanilla",
  "notes": {
    "top": ["Verified top notes"],
    "heart": ["Verified middle/heart notes"],
    "base": ["Verified base notes"]
  },
  "fragranticaUrl": "Exact verified https://www.fragrantica.com/perfume/... URL if found, otherwise empty string"
}`;

      const attempts: Array<{ model: string; useSearch: boolean; delayMs: number }> = [
        { model: "gemini-4-hydrogen", useSearch: true, delayMs: 0 },
        { model: "gemini-3.5-flash-lite", useSearch: true, delayMs: 850 },
        { model: "gemini-4-hydrogen", useSearch: false, delayMs: 750 },
        { model: "gemini-3.5-flash-lite", useSearch: false, delayMs: 550 },
      ];

      let geminiResult: any = null;
      let usedSearch = false;
      for (const attempt of attempts) {
        if (attempt.delayMs > 0) await sleep(attempt.delayMs);
        try {
          geminiResult = await runWithGeminiPacing(() =>
            ai.models.generateContent({
              model: attempt.model,
              contents: prompt,
              config: attempt.useSearch
                ? { tools: [{ googleSearch: {} }] }
                : { responseMimeType: "application/json" },
            })
          );
          usedSearch = attempt.useSearch;
          break;
        } catch (err: any) {
          if (!isQuotaOrRateLimitError(err)) {
            console.warn(`[Verify Notes] Attempt ${attempt.model} failed:`, err?.message);
          }
        }
      }

      if (!geminiResult) {
        const parsedFromStore = extractStructuredNotesFromText(storeDesc);
        if (parsedFromStore) {
          const verifiedRef = await resolveFragranticaReference({
            candidateUrl: fragranticaUrlInput,
            fromGroundingChunk: false,
            brand,
            name,
          });
          return res.json({
            notes: parsedFromStore,
            category: "",
            fragranticaUrl: verifiedRef.fragranticaUrl,
            fragranticaVerified: verifiedRef.fragranticaVerified,
            noteSourceLabel: "Retailer & Official Specification",
          });
        }
        return res.status(503).json({
          error: "Could not reach Fragrantica sources right now — please retry in a moment.",
        });
      }

      const rawText = (geminiResult.text || "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return res.status(502).json({ error: "Could not parse verified note pyramid." });
      }
      const parsed = JSON.parse(jsonMatch[0]);
      const cleanStrArr = (arr: unknown): string[] =>
        Array.isArray(arr) ? arr.map((x) => String(x || "").trim()).filter(Boolean) : [];

      const chunks = geminiResult.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const matchingChunk = chunks.find(
        (c: any) =>
          typeof c?.web?.uri === "string" &&
          isCanonicalFragranticaUrl(c.web.uri) &&
          doesFragranticaUrlMatchTarget(c.web.uri, brand, name)
      );
      const rawCandUrl = String(matchingChunk?.web?.uri || parsed?.fragranticaUrl || fragranticaUrlInput || "").trim();
      const resolvedRef = await resolveFragranticaReference({
        candidateUrl: rawCandUrl,
        fromGroundingChunk: Boolean(matchingChunk?.web?.uri),
        brand,
        name,
      });

      return res.json({
        notes: {
          top: cleanStrArr(parsed?.notes?.top),
          heart: cleanStrArr(parsed?.notes?.heart),
          base: cleanStrArr(parsed?.notes?.base),
        },
        category: String(parsed?.category || "").trim(),
        fragranticaUrl: resolvedRef.fragranticaUrl,
        fragranticaVerified: resolvedRef.fragranticaVerified,
        noteSourceLabel: resolvedRef.fragranticaVerified
          ? "Fragrantica · Live Verified"
          : usedSearch
            ? "Web Search · House & Fragrance Reference"
            : "House & Retailer Specification",
      });
    } catch (error: any) {
      console.error("[Backend] /api/verify-notes error:", error);
      return res.status(500).json({ error: error.message || "Failed to verify fragrance notes." });
    }
  });

  interface SearchCandidateItem {
    query: string;
    name: string;
    brand: string;
    concentration: string;
    releaseYear: string;
    category: string;
    fragranticaVerified: boolean;
  }

  const DISAMBIGUATION_FAMILIES: Array<{
    triggers: string[];
    candidates: SearchCandidateItem[];
  }> = [
    {
      triggers: ["hawas", "rasasi hawas"],
      candidates: [
        {
          query: "Rasasi Hawas for Him",
          name: "Hawas for Him",
          brand: "Rasasi",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2015",
          category: "Aromatic Aquatic",
          fragranticaVerified: true,
        },
        {
          query: "Rasasi Hawas Ice",
          name: "Hawas Ice",
          brand: "Rasasi",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2023",
          category: "Aromatic",
          fragranticaVerified: true,
        },
        {
          query: "Rasasi Hawas Tropical",
          name: "Hawas Tropical",
          brand: "Rasasi",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2025",
          category: "Aromatic Green",
          fragranticaVerified: false,
        },
        {
          query: "Rasasi Hawas Black",
          name: "Hawas Black",
          brand: "Rasasi",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2024",
          category: "Chypre Fruity",
          fragranticaVerified: false,
        },
        {
          query: "Rasasi Hawas Elixir",
          name: "Hawas Elixir",
          brand: "Rasasi",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2025",
          category: "Amber Gourmand",
          fragranticaVerified: false,
        },
      ],
    },
    {
      triggers: ["azzaro", "azzaro the most wanted", "the most wanted", "wanted"],
      candidates: [
        {
          query: "Azzaro The Most Wanted Eau de Parfum Intense",
          name: "The Most Wanted Eau de Parfum Intense",
          brand: "Azzaro",
          concentration: "Eau de Parfum Intense",
          releaseYear: "2021",
          category: "Amber Spicy",
          fragranticaVerified: false,
        },
        {
          query: "Azzaro The Most Wanted Parfum",
          name: "The Most Wanted Parfum",
          brand: "Azzaro",
          concentration: "Parfum",
          releaseYear: "2022",
          category: "Woody Spicy",
          fragranticaVerified: false,
        },
        {
          query: "Azzaro Wanted Eau de Toilette",
          name: "Wanted",
          brand: "Azzaro",
          concentration: "Eau de Toilette (EDT)",
          releaseYear: "2016",
          category: "Woody Spicy",
          fragranticaVerified: false,
        },
        {
          query: "Azzaro Sport",
          name: "Sport",
          brand: "Azzaro",
          concentration: "Eau de Toilette (EDT)",
          releaseYear: "2022",
          category: "Aromatic Fougere",
          fragranticaVerified: false,
        },
      ],
    },
    {
      triggers: ["khamrah", "lattafa khamrah"],
      candidates: [
        {
          query: "Lattafa Khamrah",
          name: "Khamrah",
          brand: "Lattafa Perfumes",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2022",
          category: "Aromatic Spicy",
          fragranticaVerified: false,
        },
        {
          query: "Lattafa Khamrah Qahwa",
          name: "Khamrah Qahwa",
          brand: "Lattafa Perfumes",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2023",
          category: "Oriental Vanilla Gourmand",
          fragranticaVerified: true,
        },
        {
          query: "Lattafa Khamrah Dukhan",
          name: "Khamrah Dukhan",
          brand: "Lattafa Perfumes",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2025",
          category: "Amber Spicy",
          fragranticaVerified: false,
        },
      ],
    },
    {
      triggers: ["supremacy", "afnan supremacy"],
      candidates: [
        {
          query: "Afnan Supremacy Collector's Edition",
          name: "Supremacy Collector's Edition",
          brand: "Afnan",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2024",
          category: "Chypre Fruity",
          fragranticaVerified: true,
        },
        {
          query: "Afnan Supremacy Not Only Intense",
          name: "Supremacy Not Only Intense",
          brand: "Afnan",
          concentration: "Extrait de Parfum",
          releaseYear: "2021",
          category: "Amber Spicy",
          fragranticaVerified: false,
        },
        {
          query: "Afnan Supremacy Silver",
          name: "Supremacy Silver",
          brand: "Afnan",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2013",
          category: "Woody Floral Musk",
          fragranticaVerified: false,
        },
      ],
    },
    {
      triggers: ["sauvage", "dior sauvage"],
      candidates: [
        {
          query: "Dior Sauvage Eau de Toilette",
          name: "Sauvage Eau de Toilette",
          brand: "Dior",
          concentration: "Eau de Toilette (EDT)",
          releaseYear: "2015",
          category: "Aromatic Fougere",
          fragranticaVerified: false,
        },
        {
          query: "Dior Sauvage Eau de Parfum",
          name: "Sauvage Eau de Parfum",
          brand: "Dior",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2018",
          category: "Oriental Fougere",
          fragranticaVerified: false,
        },
        {
          query: "Dior Sauvage Parfum",
          name: "Sauvage Parfum",
          brand: "Dior",
          concentration: "Parfum",
          releaseYear: "2019",
          category: "Oriental Fougere",
          fragranticaVerified: false,
        },
        {
          query: "Dior Sauvage Elixir",
          name: "Sauvage Elixir",
          brand: "Dior",
          concentration: "Elixir",
          releaseYear: "2021",
          category: "Aromatic",
          fragranticaVerified: false,
        },
      ],
    },
    {
      triggers: ["dior homme"],
      candidates: [
        {
          query: "Dior Homme Eau de Toilette",
          name: "Dior Homme (2020)",
          brand: "Dior",
          concentration: "Eau de Toilette (EDT)",
          releaseYear: "2020",
          category: "Woody",
          fragranticaVerified: false,
        },
        {
          query: "Dior Homme Intense",
          name: "Dior Homme Intense",
          brand: "Dior",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2011",
          category: "Woody Floral Musk",
          fragranticaVerified: false,
        },
        {
          query: "Dior Homme Sport",
          name: "Dior Homme Sport",
          brand: "Dior",
          concentration: "Eau de Toilette (EDT)",
          releaseYear: "2021",
          category: "Woody Spicy",
          fragranticaVerified: false,
        },
      ],
    },
    {
      triggers: ["stronger with you", "emporio armani stronger with you"],
      candidates: [
        {
          query: "Emporio Armani Stronger With You Eau de Toilette",
          name: "Stronger With You",
          brand: "Emporio Armani",
          concentration: "Eau de Toilette (EDT)",
          releaseYear: "2017",
          category: "Aromatic Fougere",
          fragranticaVerified: false,
        },
        {
          query: "Emporio Armani Stronger With You Intensely",
          name: "Stronger With You Intensely",
          brand: "Emporio Armani",
          concentration: "Eau de Parfum (EDP)",
          releaseYear: "2019",
          category: "Oriental Fougere",
          fragranticaVerified: false,
        },
        {
          query: "Emporio Armani Stronger With You Absolutely",
          name: "Stronger With You Absolutely",
          brand: "Emporio Armani",
          concentration: "Parfum",
          releaseYear: "2021",
          category: "Oriental Fougere",
          fragranticaVerified: false,
        },
      ],
    },
    {
      triggers: ["le male", "jean paul gaultier le male"],
      candidates: [
        {
          query: "Jean Paul Gaultier Le Male Eau de Toilette",
          name: "Le Male",
          brand: "Jean Paul Gaultier",
          concentration: "Eau de Toilette (EDT)",
          releaseYear: "1995",
          category: "Oriental Fougere",
          fragranticaVerified: false,
        },
        {
          query: "Jean Paul Gaultier Le Male Le Parfum",
          name: "Le Male Le Parfum",
          brand: "Jean Paul Gaultier",
          concentration: "Eau de Parfum Intense",
          releaseYear: "2020",
          category: "Oriental",
          fragranticaVerified: false,
        },
        {
          query: "Jean Paul Gaultier Le Male Elixir",
          name: "Le Male Elixir",
          brand: "Jean Paul Gaultier",
          concentration: "Parfum",
          releaseYear: "2023",
          category: "Oriental Fougere",
          fragranticaVerified: false,
        },
      ],
    },
  ];

  app.post("/api/search-candidates", async (req, res): Promise<any> => {
    const rawQuery = String(req.body?.query || "").trim();
    if (!rawQuery) {
      return res.status(400).json({ error: "Please enter a fragrance name to search." });
    }
    const expanded = expandFragranceQuery(rawQuery);
    const norm = normalizeCatalogKey(expanded);

    // 1. Check known ambiguous family triggers first
    for (const family of DISAMBIGUATION_FAMILIES) {
      if (family.triggers.some((t) => normalizeCatalogKey(t) === norm)) {
        return res.json({ ambiguous: true, expandedQuery: expanded, candidates: family.candidates });
      }
    }

    // 2. If it uniquely matches a single verified catalog record, skip candidate chooser
    const exactCatalog = findVerifiedFragranceRecord(undefined, expanded);
    if (exactCatalog) {
      return res.json({
        ambiguous: false,
        expandedQuery: `${exactCatalog.brand} ${exactCatalog.name}`,
        candidates: [
          {
            query: `${exactCatalog.brand} ${exactCatalog.name}`,
            name: exactCatalog.name,
            brand: exactCatalog.brand,
            concentration: exactCatalog.concentration || "Eau de Parfum (EDP)",
            releaseYear: (exactCatalog.releaseInfo || "").match(/\b(19|20)\d{2}\b/)?.[0] || "",
            category: exactCatalog.category,
            fragranticaVerified: exactCatalog.fragranticaVerified,
          },
        ],
      });
    }

    // 3. For broad queries without explicit flanker/concentration keywords, ask Gemini if there are multiple distinct flankers/editions
    const hasQualifier =
      /\b(edt|edp|parfum|extrait|elixir|intense|intensely|absolutely|sport|ice|tropical|for him|for her|for men|for women|pour homme|pour femme|edition|collector|qahwa|limited|absolu|prive)\b/i.test(
        expanded
      ) || expanded.split(/\s+/).length >= 4;

    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (!hasQualifier && apiKey) {
      try {
        const ai = createGeminiClient(apiKey);
        const candResp = await runWithGeminiPacing(() =>
          ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: `List the distinct official fragrance editions / flankers matching the query "${expanded}" (up to 5).
If only ONE specific fragrance clearly matches, return an array of length 1.
If multiple popular flankers/concentrations exist (e.g. EDT, EDP, Parfum, Intense, Sport), list the top 3-5 distinct options.
Return ONLY a raw JSON object:
{
  "candidates": [
    {
      "name": "Exact fragrance / flanker name",
      "brand": "House / Brand",
      "concentration": "EDT | EDP | Parfum | Extrait | Elixir",
      "releaseYear": "4-digit year or empty string",
      "category": "Olfactory family"
    }
  ]
}`,
            config: { responseMimeType: "application/json" },
          })
        );
        const raw = (candResp.text || "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
        const match = raw.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          const list: SearchCandidateItem[] = Array.isArray(parsed?.candidates)
            ? parsed.candidates
                .filter((c: any) => c?.name && c?.brand)
                .slice(0, 5)
                .map((c: any) => ({
                  query: `${String(c.brand).trim()} ${String(c.name).trim()}`,
                  name: String(c.name).trim(),
                  brand: String(c.brand).trim(),
                  concentration: String(c.concentration || "Eau de Parfum (EDP)").trim(),
                  releaseYear: String(c.releaseYear || "").trim(),
                  category: String(c.category || "").trim(),
                  fragranticaVerified: false,
                }))
            : [];
          if (list.length > 1) {
            return res.json({ ambiguous: true, expandedQuery: expanded, candidates: list });
          }
        }
      } catch {
        // Proceed cleanly to single lookup on quota/network error
      }
    }

    return res.json({ ambiguous: false, expandedQuery: expanded, candidates: [] });
  });

  app.post("/api/research-fragrance", async (req, res): Promise<any> => {
    const rawQuery = String(req.body?.query || "").trim();
    if (!rawQuery) {
      return res.status(400).json({ error: "Please enter a fragrance name to search." });
    }
    const query = expandFragranceQuery(rawQuery);

    const catalogMatch = findVerifiedFragranceRecord(undefined, query);
    let initialStorePricing: any = null;
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      const storeLookupPromise = lookupIndianStorePricing({ name: query });

      if (!apiKey) {
        initialStorePricing = await storeLookupPromise;
        return res.status(503).json({
          error: "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.",
        });
      }

      const ai = createGeminiClient(apiKey);

      const buildResearchPrompt = (storeContext?: { vendor?: string; productTitle?: string; descriptionText?: string }) => {
        const storeHint =
          storeContext?.descriptionText || storeContext?.productTitle
            ? `\nVerified Indian retailer product details (use ONLY if it matches the exact fragrance line requested):\n- Store Title: ${storeContext.productTitle || "N/A"}\n- Store Brand/Vendor: ${storeContext.vendor || "N/A"}\n- Store Description: ${storeContext.descriptionText || "N/A"}\n`
            : "";
        return `Look up Fragrantica and official house fragrance details for "${query}"${rawQuery.toLowerCase() !== query.toLowerCase() ? ` (user typed shorthand "${rawQuery}")` : ""}.${storeHint}
Return ONLY a single raw JSON object (no markdown commentary outside JSON) with this exact shape:
{
  "name": "Official fragrance name without repeating the brand if clearly separable, or exact model name",
  "brand": "Fragrance house / brand name",
  "concentration": "e.g. Eau de Parfum (EDP), Extrait de Parfum, Parfum, Eau de Toilette (EDT)",
  "bottleSize": "Standard full bottle size e.g. 100 ml",
  "category": "Olfactory family from Fragrantica e.g. Woody Spicy, Amber Vanilla, Chypre Fruity",
  "releaseInfo": "Release year and perfumer if verified e.g. 2021 · Perfumer: François Demachy, or empty string if unverified",
  "notes": {
    "top": ["Verified top notes only; empty array if unavailable"],
    "heart": ["Verified middle/heart notes only; empty array if unavailable"],
    "base": ["Verified base notes only; empty array if unavailable"]
  },
  "seasons": {
    "summer": "ideal | suitable | avoid | unrated",
    "winter": "ideal | suitable | avoid | unrated",
    "spring": "ideal | suitable | avoid | unrated",
    "autumnMonsoon": "ideal | suitable | avoid | unrated"
  },
  "bestTimeOfDay": ["Daytime", "Evening", "Night"],
  "occasions": ["2 to 4 suitable occasions e.g. Dates, Formal Events, Office / Smart Casual"],
  "weatherSuitability": {
    "hotWeather": "1 concise sentence on warm/humid weather wearability",
    "coldWeather": "1 concise sentence on cool weather wearability",
    "communityNote": "1 concise sentence summarizing Fragrantica community consensus (longevity, projection, vibe)",
    "editorialNote": "1 concise editorial wearing recommendation"
  },
  "fragranticaUrl": "Exact verified https://www.fragrantica.com/perfume/... URL if found, otherwise empty string",
  "officialPageUrl": "Official fragrance house page URL (e.g. azzaro.com, dior.com) if found, else empty string",
  "bottleImageUrl": "Direct HTTPS bottle image URL from official house or Fragrantica if found, else empty string"
}
Rules:
- EXACT LINE & FLANKER MATCHING: Return ONLY the exact fragrance line requested. NEVER substitute a more famous sibling or flanker (for example: "Azzaro Sport" is Azzaro Sport 2020 EDT — NEVER return "Azzaro Chrome Sport"; "Rasasi Hawas" is NOT "Hawas Ice" or "Hawas Tropical"; "Dior Homme" is NOT "Dior Homme Intense").
- SHORTHAND RESOLUTION: Automatically resolve community abbreviations (e.g. "Azzaro TMW" = "Azzaro The Most Wanted", "SWY" = "Stronger With You", "JPG LMLP" = "Jean Paul Gaultier Le Male Le Parfum", "ADG" = "Acqua di Gio", "CDNIM" = "Club de Nuit Intense Man", "DHI" = "Dior Homme Intense").
- Never invent or guess fragrance notes. Only include notes verified from Fragrantica, official house disclosures, or the verified store description.
- NEVER copy or substitute notes from a fragrance that inspired this perfume (for example: do NOT copy Louis Vuitton Imagination notes for Arabiyat Marwa, Creed Aventus notes for Afnan Supremacy, PDM Althair notes for Liquid Brun, or JPG Le Beau notes for Rasasi Hawas Tropical).
- If a field cannot be verified, leave it as "" or [].`;
      };

      const runGeminiResearch = async (storeCtx?: { vendor?: string; productTitle?: string; descriptionText?: string }) => {
        const prompt = buildResearchPrompt(storeCtx);
        const attempts: Array<{ model: string; useSearch: boolean; delayMs: number }> = [
          { model: "gemini-4-hydrogen", useSearch: true, delayMs: 0 },
          { model: "gemini-3.5-flash-lite", useSearch: true, delayMs: 900 },
          { model: "gemini-3.5-flash-lite", useSearch: false, delayMs: 500 },
        ];

        let lastErr: any = null;
        for (const attempt of attempts) {
          if (attempt.delayMs > 0) await sleep(attempt.delayMs);
          try {
            const response = await runWithGeminiPacing(() =>
              ai.models.generateContent({
                model: attempt.model,
                contents: prompt,
                config: attempt.useSearch
                  ? { tools: [{ googleSearch: {} }] }
                  : { responseMimeType: "application/json" },
              })
            );
            return { response, usedWebSearch: attempt.useSearch };
          } catch (err: any) {
            lastErr = err;
            if (!isTransientGeminiError(err)) {
              throw err;
            }
          }
        }
        throw lastErr;
      };

      initialStorePricing = await storeLookupPromise;

      let geminiPayload: { response: any; usedWebSearch: boolean };
      try {
        geminiPayload = await runGeminiResearch(initialStorePricing.storeMeta);
      } catch (geminiErr: any) {
        const isQuota = isQuotaOrRateLimitError(geminiErr);
        const isTransient = isTransientGeminiError(geminiErr);
        if (catalogMatch || isQuota || isTransient) {
          console.warn(
            `[Backend] /api/research-fragrance Gemini fallback triggered (${isQuota ? "429 quota" : "503 transient"}); using ${catalogMatch ? "verified catalog + " : ""}real store pricing.`
          );
          const { imageUrl, storeMeta, ...pricingFields } = initialStorePricing;
          const inferredBrand = catalogMatch?.brand || storeMeta?.vendor || "";
          const inferredTitle = catalogMatch?.name || storeMeta?.productTitle || query;
          const cleanName = inferredBrand && inferredTitle.toLowerCase().startsWith(inferredBrand.toLowerCase())
            ? inferredTitle.slice(inferredBrand.length).replace(/^[\s\-–:]+/, "").trim() || inferredTitle
            : inferredTitle;
          const concentrationMatch = inferredTitle.match(/\b(Extrait de Parfum|Eau de Parfum|Eau de Toilette|Eau de Cologne|Parfum)\b/i);
          let fallbackImg = imageUrl || "";
          if (!fallbackImg && catalogMatch?.fragranticaUrl) {
            for (const fImg of extractFragranticaImageCandidates(catalogMatch.fragranticaUrl)) {
              const verified = await validateCandidateImageUrl(fImg, 8000);
              if (verified) {
                fallbackImg = verified;
                break;
              }
            }
          }

          const extractedStoreNotes = !catalogMatch
            ? extractStructuredNotesFromText(storeMeta?.descriptionText || "")
            : null;

          const resolvedFragranticaUrl = isCanonicalFragranticaUrl(catalogMatch?.fragranticaUrl)
            ? catalogMatch!.fragranticaUrl
            : "";
          const resolvedFragranticaVerified = Boolean(
            catalogMatch?.fragranticaVerified && resolvedFragranticaUrl
          );

          const fallbackPayload = {
            name: cleanName,
            brand: inferredBrand || "Independent House",
            imageUrl: fallbackImg,
            heroImageUrl: storeMeta?.galleryImages?.[1] || "",
            concentration:
              catalogMatch?.concentration ||
              (concentrationMatch ? concentrationMatch[1] : "Eau de Parfum (EDP)"),
            bottleSize: pricingFields.bottleSize || "100 ml",
            category: catalogMatch?.category || "Unclassified",
            releaseInfo: catalogMatch?.releaseInfo || "",
            notes: catalogMatch?.notes || extractedStoreNotes || { top: [], heart: [], base: [] },
            seasons: { summer: "unrated", winter: "unrated", spring: "unrated", autumnMonsoon: "unrated" },
            bestTimeOfDay: ["Evening"],
            occasions: [],
            weatherSuitability: { hotWeather: "", coldWeather: "", communityNote: "", editorialNote: "" },
            pricing: pricingFields,
            sources: {
              fragranticaUrl: resolvedFragranticaUrl,
              fragranticaVerified: resolvedFragranticaVerified,
              belvishUrl:
                pricingFields.retailerQuotes.find((q: any) => q.retailerId === "belvish")?.productUrl || "",
              perfumePalaceUrl:
                pricingFields.retailerQuotes.find((q: any) => q.retailerId === "perfume_palace")?.productUrl || "",
              myntraUrl:
                pricingFields.retailerQuotes.find((q: any) => q.retailerId === "myntra")?.productUrl || "",
              perfumeNetworkUrl:
                pricingFields.retailerQuotes.find((q: any) => q.retailerId === "perfume_network")?.productUrl || "",
              secondTheoryUrl:
                pricingFields.retailerQuotes.find((q: any) => q.retailerId === "second_theory")?.productUrl || "",
              fragdictionUrl:
                pricingFields.retailerQuotes.find((q: any) => q.retailerId === "fragdiction")?.productUrl || "",
              noteSourceLabel: catalogMatch
                ? catalogMatch.noteSourceLabel
                : extractedStoreNotes
                  ? "Retailer & Official Specification"
                  : "Notes Pending · Live Indian Store Pricing",
            },
          };

          if (catalogMatch) {
            return res.json(fallbackPayload);
          }

          return res.status(isQuota ? 429 : 503).json({
            code: isQuota ? "RESOURCE_EXHAUSTED" : "SERVICE_UNAVAILABLE",
            error: isQuota
              ? "AI search quota exceeded. Real Indian retail prices and bottle details retrieved from stores are preloaded below — you can review or enter notes manually."
              : "Online editorial search is temporarily busy. Real Indian retail prices and bottle details retrieved from stores are preloaded below — you can review or enter notes manually.",
            partialFragrance: fallbackPayload,
          });
        }
        throw geminiErr;
      }

      const geminiResult = geminiPayload.response;
      const rawText = (geminiResult.text || "")
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return res.status(502).json({
          error: "Could not extract structured fragrance details from search results. Please try a more specific fragrance name.",
        });
      }

      let parsed: any;
      try {
        parsed = JSON.parse(jsonMatch[0]);
      } catch {
        return res.status(502).json({
          error: "Received incomplete fragrance data from search. Please try searching again.",
        });
      }
      const resolvedName = String(parsed?.name || query).trim();
      const resolvedBrand = String(parsed?.brand || initialStorePricing.storeMeta?.vendor || "").trim();
      const verifiedOverride =
        findVerifiedFragranceRecord(resolvedBrand, resolvedName) || catalogMatch;

      const chunks = geminiResult.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const matchingChunkHit = chunks.find(
        (c: any) =>
          typeof c?.web?.uri === "string" &&
          isCanonicalFragranticaUrl(c.web.uri) &&
          doesFragranticaUrlMatchTarget(
            c.web.uri,
            verifiedOverride?.brand || resolvedBrand,
            verifiedOverride?.name || resolvedName
          )
      );
      const rawCandidateFragUrl = String(
        verifiedOverride?.fragranticaUrl ||
          matchingChunkHit?.web?.uri ||
          (geminiPayload.usedWebSearch ? parsed?.fragranticaUrl : "") ||
          ""
      ).trim();

      const resolvedFragRef = await resolveFragranticaReference({
        candidateUrl: rawCandidateFragUrl,
        fromGroundingChunk: Boolean(matchingChunkHit?.web?.uri),
        catalogOverride: verifiedOverride,
        brand: verifiedOverride?.brand || resolvedBrand,
        name: verifiedOverride?.name || resolvedName,
      });
      const fragranticaUrl = resolvedFragRef.fragranticaUrl;
      const fragranticaVerified = resolvedFragRef.fragranticaVerified;

      let storePricing = initialStorePricing;
      const foundStoresCount = initialStorePricing.retailerQuotes.filter(
        (q: any) => q.stockStatus !== "unavailable"
      ).length;
      if (
        (foundStoresCount === 0 || !initialStorePricing.imageUrl) &&
        resolvedName &&
        `${resolvedBrand} ${resolvedName}`.toLowerCase() !== query.toLowerCase()
      ) {
        const refinedPricing = await lookupIndianStorePricing({
          name: resolvedName,
          brand: resolvedBrand,
        });
        const refinedStoresCount = refinedPricing.retailerQuotes.filter(
          (q: any) => q.stockStatus !== "unavailable"
        ).length;
        if (refinedStoresCount > foundStoresCount || (!initialStorePricing.imageUrl && refinedPricing.imageUrl)) {
          storePricing = refinedPricing;
        }
      }

      let directBottleUrl = storePricing.imageUrl || "";
      if (!directBottleUrl && typeof parsed?.bottleImageUrl === "string" && parsed.bottleImageUrl.trim()) {
        directBottleUrl = await validateCandidateImageUrl(parsed.bottleImageUrl, 8000);
      }

      const media = await findFragranceMedia({
        brand: resolvedBrand || verifiedOverride?.brand || "",
        name: resolvedName || verifiedOverride?.name || query,
        currentImageUrl: directBottleUrl,
        galleryImages: storePricing.storeMeta?.galleryImages || [],
        fragranticaUrl,
        groundingChunks: chunks,
      });

      const validSeason = (val: unknown): "ideal" | "suitable" | "avoid" | "unrated" => {
        return val === "ideal" || val === "suitable" || val === "avoid" || val === "unrated" ? val : "unrated";
      };
      const cleanStrArr = (arr: unknown): string[] =>
        Array.isArray(arr) ? arr.map((x) => String(x || "").trim()).filter(Boolean) : [];

      const { imageUrl: _storeImg, storeMeta: _unusedMeta, ...pricingFields } = storePricing;

      return res.json({
        name: verifiedOverride?.name || resolvedName,
        brand: verifiedOverride?.brand || resolvedBrand || "Independent House",
        imageUrl: media.imageUrl || "",
        heroImageUrl: media.heroImageUrl || "",
        concentration: String(verifiedOverride?.concentration || parsed?.concentration || "Eau de Parfum (EDP)").trim(),
        bottleSize: String(parsed?.bottleSize || pricingFields.bottleSize || "100 ml").trim(),
        category: String(verifiedOverride?.category || parsed?.category || "Unclassified").trim(),
        releaseInfo: String(verifiedOverride?.releaseInfo || parsed?.releaseInfo || "").trim(),
        notes: verifiedOverride?.notes || {
          top: cleanStrArr(parsed?.notes?.top),
          heart: cleanStrArr(parsed?.notes?.heart),
          base: cleanStrArr(parsed?.notes?.base),
        },
        seasons: {
          summer: validSeason(parsed?.seasons?.summer),
          winter: validSeason(parsed?.seasons?.winter),
          spring: validSeason(parsed?.seasons?.spring),
          autumnMonsoon: validSeason(parsed?.seasons?.autumnMonsoon),
        },
        bestTimeOfDay: cleanStrArr(parsed?.bestTimeOfDay),
        occasions: cleanStrArr(parsed?.occasions),
        weatherSuitability: {
          hotWeather: String(parsed?.weatherSuitability?.hotWeather || "").trim(),
          coldWeather: String(parsed?.weatherSuitability?.coldWeather || "").trim(),
          communityNote: String(parsed?.weatherSuitability?.communityNote || "").trim(),
          editorialNote: String(parsed?.weatherSuitability?.editorialNote || "").trim(),
        },
        pricing: pricingFields,
        sources: {
          fragranticaUrl,
          fragranticaVerified,
          belvishUrl:
            pricingFields.retailerQuotes.find((q: any) => q.retailerId === "belvish")?.productUrl || "",
          perfumePalaceUrl:
            pricingFields.retailerQuotes.find((q: any) => q.retailerId === "perfume_palace")?.productUrl || "",
          myntraUrl:
            pricingFields.retailerQuotes.find((q: any) => q.retailerId === "myntra")?.productUrl || "",
          perfumeNetworkUrl:
            pricingFields.retailerQuotes.find((q: any) => q.retailerId === "perfume_network")?.productUrl || "",
          secondTheoryUrl:
            pricingFields.retailerQuotes.find((q: any) => q.retailerId === "second_theory")?.productUrl || "",
          fragdictionUrl:
            pricingFields.retailerQuotes.find((q: any) => q.retailerId === "fragdiction")?.productUrl || "",
          noteSourceLabel: verifiedOverride
            ? verifiedOverride.noteSourceLabel
            : fragranticaVerified
              ? "Fragrantica · Live Verified"
              : geminiPayload.usedWebSearch
                ? "Web Search · House & Retail Reference"
                : "House & Store Reference",
        },
      });
    } catch (error: any) {
      console.error("[Backend] /api/research-fragrance error:", error);
      return res.status(500).json({
        error: error.message || "Failed to research fragrance details. Please try again or enter manually.",
      });
    }
  });

  app.post("/api/generate-content", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const ai = createGeminiClient(apiKey);
      const params = { ...req.body, model: resolveModel(req.body?.model) };
      const response = await ai.models.generateContent(params);
      return res.json(serializeGenerateContentResponse(response));
    } catch (error: any) {
      console.error("[Backend] /api/generate-content error:", error);
      return res.status(500).json({ error: error.message || "Failed to generate content." });
    }
  });

  app.post("/api/generate-content-stream", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const ai = createGeminiClient(apiKey);
      const params = { ...req.body, model: resolveModel(req.body?.model) };
      const stream = await ai.models.generateContentStream(params);
      res.setHeader("Content-Type", "application/x-ndjson");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      for await (const chunk of stream) {
        res.write(JSON.stringify(serializeGenerateContentResponse(chunk)) + "\n");
      }
      res.end();
    } catch (error: any) {
      console.error("[Backend] /api/generate-content-stream error:", error);
      if (!res.headersSent) {
        return res.status(500).json({ error: error.message || "Failed to stream content." });
      }
      res.end();
    }
  });

  app.post("/api/chat-message", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const { sessionId, model, config, history, message, msgConfig } = req.body || {};
      const ai = createGeminiClient(apiKey);
      const chatKey = sessionId ? `${getClientKey(req)}:${String(sessionId).slice(0, 128)}` : "";
      let chat = chatKey ? chats.get(chatKey) : undefined;
      if (!chat) {
        chat = ai.chats.create({
          model: resolveModel(model),
          config,
          history,
        });
        if (chatKey) chats.set(chatKey, chat);
      }
      const response = await chat.sendMessage({ message, config: msgConfig });
      return res.json(serializeGenerateContentResponse(response));
    } catch (error: any) {
      console.error("[Backend] /api/chat-message error:", error);
      return res.status(500).json({ error: error.message || "Failed to send chat message." });
    }
  });

  app.post("/api/chat-stream", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const { sessionId, model, config, history, message, msgConfig } = req.body || {};
      const ai = createGeminiClient(apiKey);
      const chatKey = sessionId ? `${getClientKey(req)}:${String(sessionId).slice(0, 128)}` : "";
      let chat = chatKey ? chats.get(chatKey) : undefined;
      if (!chat) {
        chat = ai.chats.create({
          model: resolveModel(model),
          config,
          history,
        });
        if (chatKey) chats.set(chatKey, chat);
      }
      const stream = await chat.sendMessageStream({ message, config: msgConfig });
      res.setHeader("Content-Type", "application/x-ndjson");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      for await (const chunk of stream) {
        res.write(JSON.stringify(serializeGenerateContentResponse(chunk)) + "\n");
      }
      res.end();
    } catch (error: any) {
      console.error("[Backend] /api/chat-stream error:", error);
      if (!res.headersSent) {
        return res.status(500).json({ error: error.message || "Failed to stream chat message." });
      }
      res.end();
    }
  });

  app.post("/api/generate-images", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const ai = createGeminiClient(apiKey);
      const response = await ai.models.generateImages({ ...req.body, model: resolveModel(req.body?.model || "imagen-3.0-generate-002") });
      return res.json(response);
    } catch (error: any) {
      console.error("[Backend] /api/generate-images error:", error);
      return res.status(500).json({ error: error.message || "Failed to generate images." });
    }
  });

  app.post("/api/generate-videos", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const ai = createGeminiClient(apiKey);
      const body = { ...req.body };
      delete body.video;
      if (body.video && typeof body.video === 'object') { const c = { ...body.video }; delete c.uri; delete c.videoUri; body.video = Object.keys(c).length ? c : undefined; }
      delete body.source;
      body.model = resolveModel(body.model || "veo-3.1-fast-generate-preview");
      const op = await ai.models.generateVideos(body);
      if (op.name) {
        videoOps.set(op.name, { op, ownerKey: getClientKey(req) });
      }
      return res.json({
        name: op.name,
        done: op.done,
        metadata: op.metadata,
        error: op.error,
        response: op.response,
      });
    } catch (error: any) {
      console.error("[Backend] /api/generate-videos error:", error);
      return res.status(500).json({ error: error.message || "Failed to start video generation." });
    }
  });

  app.post("/api/videos-operation", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const ai = createGeminiClient(apiKey);
      const opName = req.body?.operation?.name;
      const storedOp = opName ? videoOps.get(opName) : undefined;
      if (!storedOp) {
        return res.status(404).json({ error: "Video operation not found on server." });
      }
      const op = await ai.operations.getVideosOperation({ operation: storedOp.op });
      if (op.name) {
        videoOps.set(op.name, { op, ownerKey: getClientKey(req) });
      }
      const responseCopy = op.response ? JSON.parse(JSON.stringify(op.response)) : undefined;
      if (op.done && responseCopy?.generatedVideos) {
        for (const gv of responseCopy.generatedVideos) {
          if (gv.video?.uri) {
            gv.video.uri = `/api/video-download?uri=${encodeURIComponent(gv.video.uri)}`;
          }
        }
      }
      return res.json({
        name: op.name,
        done: op.done,
        metadata: op.metadata,
        error: op.error,
        response: responseCopy,
      });
    } catch (error: any) {
      console.error("[Backend] /api/videos-operation error:", error);
      return res.status(500).json({ error: error.message || "Failed to poll video operation." });
    }
  });

  app.get("/api/video-download", (_req, res) => {
    res.status(404).json({ error: "Video download is not enabled for this applet." });
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(["/server.cjs", "/server.cjs.map"], (_req: any, res: any) => res.status(404).end());
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Backend] Server running on http://localhost:${PORT}`);
  });
}

startServer();
