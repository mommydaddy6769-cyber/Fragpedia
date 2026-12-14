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
  "gemini-2.5-flash": "gemini-3.5-flash-lite",
  "gemini-2.5-pro": "gemini-3.8-flash",
  "gemini-3-pro-preview": "gemini-3.1-pro-preview",
  "gemini-2.0-flash": "gemini-3-flash-preview",
  "gemini-2.0-flash-exp": "gemini-3-flash-preview",
};

const ALLOWED_MODEL_RE = /^(?!.*\.\.)(?:models\/)?(?:gemini-|imagen-|veo-|lyria-|learnlm-|text-embedding-|gemini-embedding-)[a-zA-Z0-9._-]+$/;

function resolveModel(model?: string): string {
  const candidate = !model ? "gemini-3-flash-preview" : MODEL_UPGRADES[model] || model;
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

  interface VerifiedFragranceRecord {
    brand: string;
    name: string;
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
        category: "Citrus Aromatic",
        notes: {
          top: ["Bergamot", "Petitgrain", "Ginger"],
          heart: ["Geranium", "Tea", "Incense"],
          base: ["Guaiac Wood", "Ambroxan", "Musk"],
        },
        fragranticaUrl:
          "https://www.fragrantica.com/search/?query=Arabiyat+Prestige+Marwa",
        fragranticaVerified: false,
        noteSourceLabel: "Verified via Arabiyat Prestige Official & Parfumo",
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
        category: "Aromatic Green",
        notes: {
          top: ["Coconut Water", "Fig Leaf", "Ginger"],
          heart: ["Coconut", "Fig", "Mint"],
          base: ["Sandalwood", "Tonka Bean", "Musk"],
        },
        fragranticaUrl:
          "https://www.fragrantica.com/search/?query=Rasasi+Hawas+Tropical",
        fragranticaVerified: false,
        noteSourceLabel: "Verified via Rasasi Official",
      },
    },
    {
      aliases: [
        "rasasi hawas",
        "rasasi hawas for him",
        "hawas for him",
        "hawas rasasi",
      ],
      record: {
        brand: "Rasasi",
        name: "Hawas for Him",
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

  function extractOgImageFromHtml(html: string): string {
    const match =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
    if (!match?.[1]) return "";
    const raw = match[1].trim();
    return raw.startsWith("//") ? `https:${raw}` : raw;
  }

  const BAD_IMAGE_RE = /(logo|icon|favicon|avatar|placeholder|sprite|badge|1x1|\.svg(?:\?|$))/i;

  async function validateCandidateImageUrl(url: string, minBytes = 12000): Promise<string> {
    const clean = url.trim();
    if (!clean || !/^https?:\/\//i.test(clean) || BAD_IMAGE_RE.test(clean)) return "";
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
      const ctype = (resp.headers.get("content-type") || "").toLowerCase();
      if (!ctype.startsWith("image/") || ctype.includes("svg")) return "";
      const lenHeader = Number(resp.headers.get("content-length") || "0");
      if (lenHeader > 0 && lenHeader < minBytes) return "";
      const buf = await resp.arrayBuffer();
      if (buf.byteLength < minBytes) return "";
      return resp.url || clean;
    } catch {
      return "";
    }
  }

  async function lookupIndianStorePricing(input: {
    name?: string;
    brand?: string;
    perfumeNetworkUrl?: string;
    whiffCultureUrl?: string;
    secondTheoryUrl?: string;
    fragdictionUrl?: string;
  }) {
    const {
      name,
      brand,
      perfumeNetworkUrl,
      whiffCultureUrl,
      secondTheoryUrl,
      fragdictionUrl,
    } = input;
    const queryText = [brand, name].filter(Boolean).join(" ").trim();
    const nameOnly = String(name || "").trim();
    const today = new Date().toISOString().slice(0, 10);

    const queryHasTester = /\btester\b/i.test(queryText);
    const isDecantOrSample = (text: string) =>
      /\b(decant|sample|sampling|discovery|partial|atomiser|atomizer|1ml|2ml|3ml|5ml|8ml|10ml|15ml|20ml|30ml)\b/i.test(
        text
      ) || (!queryHasTester && /\btester\b/i.test(text));

    const tokenize = (s: string) =>
      s
        .toLowerCase()
        .replace(/['’]/g, "")
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((t) => t.length >= 2);

    const nameTokens = tokenize(nameOnly || queryText);
    const allTokens = tokenize(queryText);
    const queryHasExtrait = /\bextrait\b/i.test(queryText);
    const queryHasLimited = /\blimited\b/i.test(queryText);

    const scoreCandidateTitle = (title: string): number => {
      const lower = title.toLowerCase();
      if (isDecantOrSample(lower)) return -100;
      let nameHits = 0;
      for (const t of nameTokens) {
        if (lower.includes(t)) nameHits += 1;
      }
      if (nameTokens.length > 0 && nameHits < nameTokens.length) {
        return -50;
      }
      let score = nameHits * 3;
      for (const t of allTokens) {
        if (lower.includes(t)) score += 1;
      }
      if (!queryHasExtrait && /\bextrait\b/.test(lower)) score -= 5;
      if (!queryHasLimited && /\blimited\b/.test(lower)) score -= 5;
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
      retailerId: "perfume_network" | "second_theory";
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
            productJson = await r.json();
            resolvedUrl = cleanUrl;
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
              .map((p: any) => ({ p, score: scoreCandidateTitle(String(p?.title || "")) }))
              .filter((x: any) => x.score > 0)
              .sort((a: any, b: any) => b.score - a.score);

            if (candidates.length > 0) {
              const handle = candidates[0].p.handle;
              resolvedUrl = `${opts.baseUrl}/products/${handle}`;
              const pjResp = await fetch(`${resolvedUrl}.js`, { signal: AbortSignal.timeout(7000) });
              if (pjResp.ok) {
                productJson = await pjResp.json();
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
        console.warn(`[Price Check] ${opts.retailerName} lookup failed:`, err);
      }
      return fallbackQuote;
    };

    const fetchWhiffCulture = async () => {
      const fallbackQuote = {
        retailerId: "whiff_culture" as const,
        retailerName: "Whiff Culture",
        sellingPriceInr: null as number | null,
        originalPriceInr: null as number | null,
        bottleSize: "100ml",
        stockStatus: "unavailable" as "in_stock" | "sold_out" | "unavailable",
        productUrl: "",
        lastChecked: today,
        imageUrl: "",
      };

      try {
        let wcUrl = "";
        if (typeof whiffCultureUrl === "string" && whiffCultureUrl.startsWith("https://www.whiffculture.com/products/")) {
          wcUrl = whiffCultureUrl.split("?")[0];
        } else if (nameTokens.length > 0) {
          const sitemapResp = await fetch("https://www.whiffculture.com/sitemap.xml", {
            signal: AbortSignal.timeout(7000),
          });
          if (sitemapResp.ok) {
            const xml = await sitemapResp.text();
            const urls: string[] = Array.from(
              xml.match(/https:\/\/www\.whiffculture\.com\/products\/[^<]+/g) || []
            );
            const match = urls
              .filter((u) => !/partial|discovery/i.test(u))
              .map((u) => {
                const slug = u.split("/products/")[1] || "";
                const hits = nameTokens.filter((t) => slug.toLowerCase().includes(t)).length;
                return { u, hits };
              })
              .filter((x) => x.hits >= Math.min(2, nameTokens.length))
              .sort((a, b) => b.hits - a.hits)[0];
            if (match) wcUrl = match.u;
          }
        }

        if (wcUrl) {
          const htmlResp = await fetch(wcUrl, { signal: AbortSignal.timeout(7000) });
          if (htmlResp.ok) {
            const html = await htmlResp.text();
            const ogImg = extractOgImageFromHtml(html);

            const ldMatches = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
            for (const m of ldMatches) {
              if (!m[1].includes('"Product"')) continue;
              try {
                const parsed = JSON.parse(m[1]);
                const prod = parsed["@graph"]
                  ? parsed["@graph"].find((g: any) => g["@type"] === "Product")
                  : parsed["@type"] === "Product"
                    ? parsed
                    : null;
                const offers = Array.isArray(prod?.offers) ? prod.offers : prod?.offers ? [prod.offers] : [];
                const retailOffer = offers.find((o: any) => {
                  const oName = String(o?.name || "");
                  if (/atomiser|atomizer|decant|glass bottle/i.test(oName)) return false;
                  if (/retail\s*pack/i.test(oName)) return true;
                  const mlMatch = oName.match(/(\d+)\s*ml/i);
                  return mlMatch ? Number(mlMatch[1]) >= 50 : false;
                });
                if (retailOffer && Number(retailOffer.price) > 0) {
                  const sizeMatch = String(retailOffer.name || "").match(/(\d+\s*ml)/i);
                  const inStock = String(retailOffer.availability || "").toLowerCase().includes("instock");
                  return {
                    retailerId: "whiff_culture" as const,
                    retailerName: "Whiff Culture",
                    sellingPriceInr: Math.round(Number(retailOffer.price)),
                    originalPriceInr: null,
                    bottleSize: sizeMatch ? sizeMatch[1].toLowerCase() : "100ml",
                    stockStatus: (inStock ? "in_stock" : "sold_out") as "in_stock" | "sold_out",
                    productUrl: wcUrl,
                    lastChecked: today,
                    imageUrl: ogImg,
                  };
                }
              } catch {
                // Ignore malformed JSON-LD and try fallback regex
              }
            }

            const matches = [...html.matchAll(/"size":"([^"]+)","price":(\d+),"inStock":(true|false)/g)];
            const retailPack = matches.find((m) => /retail\s*pack/i.test(m[1]) && !isDecantOrSample(m[1]));
            if (retailPack) {
              const sizeClean = retailPack[1].replace(/\s*-\s*Retail Pack/i, "").trim();
              return {
                retailerId: "whiff_culture" as const,
                retailerName: "Whiff Culture",
                sellingPriceInr: Number(retailPack[2]),
                originalPriceInr: null,
                bottleSize: sizeClean,
                stockStatus: (retailPack[3] === "true" ? "in_stock" : "sold_out") as "in_stock" | "sold_out",
                productUrl: wcUrl,
                lastChecked: today,
                imageUrl: ogImg,
              };
            }
          }
        }
      } catch (err) {
        console.warn("[Price Check] Whiff Culture lookup failed:", err);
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
          fdUrl = fragdictionUrl.split("?")[0];
        } else if (nameTokens.length > 0) {
          const sitemapResp = await fetch("https://www.fragdiction.com/sitemap.xml", {
            signal: AbortSignal.timeout(7000),
          });
          if (sitemapResp.ok) {
            const xml = await sitemapResp.text();
            const urls: string[] = Array.from(
              xml.match(/https:\/\/www\.fragdiction\.com\/products\/[^<]+/g) || []
            );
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
                const hits = nameTokens.filter((t) => slugWords.includes(t) || slug.includes(t)).length;
                const retailBonus = slug.includes("retail") ? 1 : 0;
                return { u, hits, score: hits * 3 + retailBonus };
              })
              .filter((x) => x.hits >= nameTokens.length)
              .sort((a, b) => b.score - a.score)[0];

            if (candidate) fdUrl = candidate.u;
          }
        }

        if (fdUrl) {
          const htmlResp = await fetch(fdUrl, { signal: AbortSignal.timeout(7000) });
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
        console.warn("[Price Check] Fragdiction lookup failed:", err);
      }
      return fallbackQuote;
    };

    const [pnRaw, stRaw, fdRaw, wcRaw] = await Promise.all([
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
      fetchFragdiction(),
      fetchWhiffCulture(),
    ]);

    const { imageUrl: pnImageUrl, galleryImages: pnGallery, vendor: pnVendor, productTitle: pnTitle, descriptionText: pnDesc, ...pnQuote } = pnRaw;
    const { imageUrl: stImageUrl, galleryImages: stGallery, vendor: stVendor, productTitle: stTitle, descriptionText: stDesc, ...stQuote } = stRaw;
    const { imageUrl: fdImageUrl, ...fdQuote } = fdRaw;
    const { imageUrl: wcImageUrl, ...wcQuote } = wcRaw;
    const quotes = [stQuote, fdQuote, pnQuote, wcQuote];
    const resolvedImageUrl = pnImageUrl || stImageUrl || fdImageUrl || wcImageUrl || "";
    const galleryImages = Array.from(
      new Set([
        ...pnGallery,
        ...stGallery,
        ...(fdImageUrl ? [fdImageUrl] : []),
        ...(wcImageUrl ? [wcImageUrl] : []),
      ].filter(Boolean))
    );
    const storeMeta = {
      vendor: pnVendor || stVendor || "",
      productTitle: pnTitle || stTitle || "",
      descriptionText: pnDesc || stDesc || "",
      galleryImages,
    };

    const inStockQuotes = quotes.filter(
      (q) => q.stockStatus === "in_stock" && q.sellingPriceInr !== null && q.sellingPriceInr > 0
    );
    const soldOutQuotes = quotes.filter(
      (q) => q.stockStatus === "sold_out" && q.sellingPriceInr !== null && q.sellingPriceInr > 0
    );

    const bestQuote =
      inStockQuotes.length > 0
        ? inStockQuotes.reduce((best, cur) =>
            (cur.sellingPriceInr ?? Infinity) < (best.sellingPriceInr ?? Infinity) ? cur : best
          )
        : soldOutQuotes.length > 0
          ? soldOutQuotes.reduce((best, cur) =>
              (cur.sellingPriceInr ?? Infinity) < (best.sellingPriceInr ?? Infinity) ? cur : best
            )
          : null;

    if (!bestQuote) {
      return {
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
      };
    }

    return {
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
  }

  app.post("/api/check-price", async (req, res): Promise<any> => {
    try {
      const {
        name,
        brand,
        perfumeNetworkUrl,
        whiffCultureUrl,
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
        perfumeNetworkUrl,
        whiffCultureUrl,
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
  }): Promise<{ imageUrl: string; heroImageUrl: string }> {
    const query = [opts.brand, opts.name].filter(Boolean).join(" ").trim();
    let bottleUrl = (opts.currentImageUrl || "").trim();
    const gallery = (opts.galleryImages || []).filter(Boolean);

    if (!bottleUrl && gallery.length > 0) {
      for (const candidate of gallery) {
        const verified = await validateCandidateImageUrl(candidate, 12000);
        if (verified) {
          bottleUrl = verified;
          break;
        }
      }
    }

    let heroImageUrl = "";
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (apiKey) {
      try {
        const ai = createGeminiClient(apiKey);
        const prompt = `Search the official brand website and reputable perfume campaign photography sources for "${query}".
Return ONLY a raw JSON object:
{
  "bottleImageUrl": "Direct HTTPS image URL (.jpg, .png, or .webp) of the official ${query} bottle if found, otherwise empty string",
  "heroImageUrl": "Direct HTTPS image URL (.jpg, .png, or .webp) of an official brand campaign editorial photo, model portrait holding/wearing the bottle, or atmospheric lifestyle advert banner for ${query} (NEVER a plain white-background bottle cutout or barcode box) if found, otherwise empty string",
  "officialPageUrl": "Direct HTTPS product or campaign page URL from the fragrance house website if found, otherwise empty string"
}
Rules:
- Only return real image URLs directly from grounded search results. Never invent URLs or use placeholder URLs.`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: prompt,
          config: { tools: [{ googleSearch: {} }] },
        });

        const raw = (response.text || "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (!bottleUrl && typeof parsed?.bottleImageUrl === "string") {
            bottleUrl = await validateCandidateImageUrl(parsed.bottleImageUrl, 12000);
          }
          if (typeof parsed?.heroImageUrl === "string") {
            const candidateHero = await validateCandidateImageUrl(parsed.heroImageUrl, 18000);
            if (candidateHero && candidateHero.split("?")[0] !== bottleUrl.split("?")[0]) {
              heroImageUrl = candidateHero;
            }
          }
          if (!heroImageUrl && typeof parsed?.officialPageUrl === "string" && /^https?:\/\//i.test(parsed.officialPageUrl)) {
            try {
              const pageResp = await fetch(parsed.officialPageUrl, {
                headers: { "User-Agent": "Mozilla/5.0 (compatible; Fragpedia/1.0)" },
                signal: AbortSignal.timeout(6000),
              });
              if (pageResp.ok) {
                const html = await pageResp.text();
                const ogImg = extractOgImageFromHtml(html);
                if (ogImg) {
                  const verifiedOg = await validateCandidateImageUrl(ogImg, 18000);
                  if (verifiedOg) {
                    if (!bottleUrl) bottleUrl = verifiedOg;
                    else if (verifiedOg.split("?")[0] !== bottleUrl.split("?")[0]) heroImageUrl = verifiedOg;
                  }
                }
              }
            } catch {
              // Ignore unreachable brand page
            }
          }
        }
      } catch {
        // Skip silently on quota/network errors
      }
    }

    if (!heroImageUrl) {
      const bottleBase = bottleUrl.split("?")[0];
      const secondaryGallery = gallery.filter((g) => g.split("?")[0] !== bottleBase);
      for (const candidate of secondaryGallery.slice(0, 3)) {
        const verified = await validateCandidateImageUrl(candidate, 18000);
        if (verified) {
          heroImageUrl = verified;
          break;
        }
      }
    }

    return { imageUrl: bottleUrl, heroImageUrl };
  }

  app.post("/api/find-fragrance-images", async (req, res): Promise<any> => {
    try {
      const name = String(req.body?.name || "").trim();
      const brand = String(req.body?.brand || "").trim();
      const currentImageUrl = String(req.body?.currentImageUrl || "").trim();
      if (!name && !brand) {
        return res.status(400).json({ error: "Brand or fragrance name is required." });
      }
      const pricing = await lookupIndianStorePricing({ name, brand });
      const resolvedCurrentBottle = currentImageUrl || pricing.imageUrl || "";
      const media = await findFragranceMedia({
        brand,
        name,
        currentImageUrl: resolvedCurrentBottle,
        galleryImages: pricing.storeMeta?.galleryImages || [],
      });
      return res.json(media);
    } catch (error: any) {
      console.error("[Backend] /api/find-fragrance-images error:", error);
      return res.status(500).json({ error: error.message || "Failed to look up fragrance images." });
    }
  });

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

      const attempts: Array<{ model: string; delayMs: number }> = [
        { model: "gemini-4-hydrogen", delayMs: 0 },
        { model: "gemini-3.5-flash-lite", delayMs: 700 },
      ];

      let geminiResult: any = null;
      let lastErr: any = null;
      for (const attempt of attempts) {
        if (attempt.delayMs > 0) await sleep(attempt.delayMs);
        try {
          geminiResult = await ai.models.generateContent({
            model: attempt.model,
            contents: prompt,
            config: { tools: [{ googleSearch: {} }] },
          });
          break;
        } catch (err: any) {
          lastErr = err;
          if (!isQuotaOrRateLimitError(err)) throw err;
        }
      }

      if (!geminiResult) {
        if (isQuotaOrRateLimitError(lastErr)) {
          return res.status(429).json({
            code: "RESOURCE_EXHAUSTED",
            error: "Note verification rate limit reached. Please retry shortly.",
          });
        }
        throw lastErr;
      }

      const rawText = (geminiResult.text || "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return res.status(502).json({ error: "Could not parse verified note pyramid." });
      }
      const parsed = JSON.parse(jsonMatch[0]);
      const cleanStrArr = (arr: unknown): string[] =>
        Array.isArray(arr) ? arr.map((x) => String(x || "").trim()).filter(Boolean) : [];

      let resolvedFragranticaUrl = String(parsed?.fragranticaUrl || fragranticaUrlInput || "").trim();
      const chunks = geminiResult.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      if (!resolvedFragranticaUrl.includes("fragrantica.com/perfume/")) {
        const chunkMatch = chunks.find(
          (c: any) => typeof c?.web?.uri === "string" && c.web.uri.includes("fragrantica.com/perfume/")
        );
        if (chunkMatch?.web?.uri) resolvedFragranticaUrl = chunkMatch.web.uri;
      }
      const fragranticaVerified = resolvedFragranticaUrl.includes("fragrantica.com/perfume/");
      if (!resolvedFragranticaUrl) {
        resolvedFragranticaUrl = `https://www.fragrantica.com/search/?query=${encodeURIComponent(query)}`;
      }

      return res.json({
        notes: {
          top: cleanStrArr(parsed?.notes?.top),
          heart: cleanStrArr(parsed?.notes?.heart),
          base: cleanStrArr(parsed?.notes?.base),
        },
        category: String(parsed?.category || "").trim(),
        fragranticaUrl: resolvedFragranticaUrl,
        fragranticaVerified,
        noteSourceLabel: fragranticaVerified
          ? "Fragrantica · Live Verified"
          : "Web Search · Fragrantica & House Reference",
      });
    } catch (error: any) {
      console.error("[Backend] /api/verify-notes error:", error);
      return res.status(500).json({ error: error.message || "Failed to verify fragrance notes." });
    }
  });

  app.post("/api/research-fragrance", async (req, res): Promise<any> => {
    const query = String(req.body?.query || "").trim();
    if (!query) {
      return res.status(400).json({ error: "Please enter a fragrance name to search." });
    }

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
            ? `\nVerified Indian retailer product details:\n- Store Title: ${storeContext.productTitle || "N/A"}\n- Store Brand/Vendor: ${storeContext.vendor || "N/A"}\n- Store Description: ${storeContext.descriptionText || "N/A"}\n`
            : "";
        return `Look up Fragrantica and official house fragrance details for "${query}".${storeHint}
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
  "fragranticaUrl": "Exact verified https://www.fragrantica.com/perfume/... URL if found, otherwise empty string"
}
Rules:
- Never invent or guess fragrance notes. Only include notes verified from Fragrantica, official house disclosures, or the verified store description.
- NEVER copy or substitute notes from a fragrance that inspired this perfume (for example: do NOT copy Louis Vuitton Imagination notes for Arabiyat Marwa, Creed Aventus notes for Afnan Supremacy, PDM Althair notes for Liquid Brun, or JPG Le Beau notes for Rasasi Hawas Tropical).
- Distinguish flankers carefully (e.g. Hawas vs Hawas Ice vs Hawas Tropical have distinct pyramids).
- If a field cannot be verified, leave it as "" or [].`;
      };

      const runGeminiResearch = async (storeCtx?: { vendor?: string; productTitle?: string; descriptionText?: string }) => {
        const prompt = buildResearchPrompt(storeCtx);
        const attempts: Array<{ model: string; useSearch: boolean; delayMs: number }> = [
          { model: "gemini-4-hydrogen", useSearch: true, delayMs: 0 },
          { model: "gemini-3.5-flash-lite", useSearch: true, delayMs: 700 },
          { model: "gemini-3.5-flash-lite", useSearch: false, delayMs: 400 },
        ];

        let lastErr: any = null;
        for (const attempt of attempts) {
          if (attempt.delayMs > 0) await sleep(attempt.delayMs);
          try {
            const response = await ai.models.generateContent({
              model: attempt.model,
              contents: prompt,
              config: attempt.useSearch
                ? { tools: [{ googleSearch: {} }] }
                : { responseMimeType: "application/json" },
            });
            return { response, usedWebSearch: attempt.useSearch };
          } catch (err: any) {
            lastErr = err;
            if (!isQuotaOrRateLimitError(err)) {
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
        if (isQuotaOrRateLimitError(geminiErr)) {
          console.warn("[Backend] /api/research-fragrance quota exhausted (429 RESOURCE_EXHAUSTED); returning real store pricing fallback.");
          const { imageUrl, storeMeta, ...pricingFields } = initialStorePricing;
          const inferredBrand = catalogMatch?.brand || storeMeta?.vendor || "";
          const inferredTitle = catalogMatch?.name || storeMeta?.productTitle || query;
          const cleanName = inferredBrand && inferredTitle.toLowerCase().startsWith(inferredBrand.toLowerCase())
            ? inferredTitle.slice(inferredBrand.length).replace(/^[\s\-–:]+/, "").trim() || inferredTitle
            : inferredTitle;
          const concentrationMatch = inferredTitle.match(/\b(Extrait de Parfum|Eau de Parfum|Eau de Toilette|Eau de Cologne|Parfum)\b/i);

          return res.status(429).json({
            code: "RESOURCE_EXHAUSTED",
            error:
              "Gemini API quota exceeded (429 RESOURCE_EXHAUSTED). Check your plan and billing details, or select a billing-enabled API key in Settings > Secrets. Real Indian retail prices and bottle details retrieved from stores are preloaded below — you can review or enter notes manually.",
            partialFragrance: {
              name: cleanName,
              brand: inferredBrand,
              imageUrl: imageUrl || "",
              heroImageUrl: storeMeta?.galleryImages?.[1] || "",
              concentration: concentrationMatch ? concentrationMatch[1] : "Eau de Parfum (EDP)",
              bottleSize: pricingFields.bottleSize || "100 ml",
              category: catalogMatch?.category || "",
              releaseInfo: "",
              notes: catalogMatch?.notes || { top: [], heart: [], base: [] },
              seasons: { summer: "unrated", winter: "unrated", spring: "unrated", autumnMonsoon: "unrated" },
              bestTimeOfDay: ["Evening"],
              occasions: [],
              weatherSuitability: { hotWeather: "", coldWeather: "", communityNote: "", editorialNote: "" },
              pricing: pricingFields,
              sources: {
                fragranticaUrl:
                  catalogMatch?.fragranticaUrl ||
                  `https://www.fragrantica.com/search/?query=${encodeURIComponent(query)}`,
                fragranticaVerified: catalogMatch?.fragranticaVerified ?? false,
                perfumeNetworkUrl:
                  pricingFields.retailerQuotes.find((q: any) => q.retailerId === "perfume_network")?.productUrl || "",
                whiffCultureUrl:
                  pricingFields.retailerQuotes.find((q: any) => q.retailerId === "whiff_culture")?.productUrl || "",
                secondTheoryUrl:
                  pricingFields.retailerQuotes.find((q: any) => q.retailerId === "second_theory")?.productUrl || "",
                fragdictionUrl:
                  pricingFields.retailerQuotes.find((q: any) => q.retailerId === "fragdiction")?.productUrl || "",
                noteSourceLabel: catalogMatch?.noteSourceLabel || "Notes Pending · Live Indian Store Pricing",
              },
            },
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

      let fragranticaUrl = String(
        verifiedOverride?.fragranticaUrl || parsed?.fragranticaUrl || ""
      ).trim();
      const chunks = geminiResult.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      if (!fragranticaUrl.includes("fragrantica.com/perfume/")) {
        const chunkMatch = chunks.find(
          (c: any) => typeof c?.web?.uri === "string" && c.web.uri.includes("fragrantica.com/perfume/")
        );
        if (chunkMatch?.web?.uri) {
          fragranticaUrl = chunkMatch.web.uri;
        }
      }
      const fragranticaVerified =
        verifiedOverride?.fragranticaVerified ??
        (geminiPayload.usedWebSearch && fragranticaUrl.includes("fragrantica.com/perfume/"));
      if (!fragranticaUrl) {
        fragranticaUrl = `https://www.fragrantica.com/search/?query=${encodeURIComponent(
          [resolvedBrand, resolvedName].filter(Boolean).join(" ")
        )}`;
      }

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

      const media = await findFragranceMedia({
        brand: resolvedBrand || verifiedOverride?.brand || "",
        name: resolvedName || verifiedOverride?.name || query,
        currentImageUrl: storePricing.imageUrl || "",
        galleryImages: storePricing.storeMeta?.galleryImages || [],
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
        concentration: String(parsed?.concentration || "Eau de Parfum (EDP)").trim(),
        bottleSize: String(parsed?.bottleSize || pricingFields.bottleSize || "100 ml").trim(),
        category: String(verifiedOverride?.category || parsed?.category || "Unclassified").trim(),
        releaseInfo: String(parsed?.releaseInfo || "").trim(),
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
          perfumeNetworkUrl:
            pricingFields.retailerQuotes.find((q: any) => q.retailerId === "perfume_network")?.productUrl || "",
          whiffCultureUrl:
            pricingFields.retailerQuotes.find((q: any) => q.retailerId === "whiff_culture")?.productUrl || "",
          secondTheoryUrl:
            pricingFields.retailerQuotes.find((q: any) => q.retailerId === "second_theory")?.productUrl || "",
          fragdictionUrl:
            pricingFields.retailerQuotes.find((q: any) => q.retailerId === "fragdiction")?.productUrl || "",
          noteSourceLabel: verifiedOverride
            ? verifiedOverride.noteSourceLabel
            : fragranticaVerified
              ? "Fragrantica · Live Search"
              : geminiPayload.usedWebSearch
                ? "Web Search · Fragrantica Reference"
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
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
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
      const ai = new GoogleGenAI({ apiKey });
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
      const ai = new GoogleGenAI({ apiKey });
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
      const ai = new GoogleGenAI({ apiKey });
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
      const ai = new GoogleGenAI({ apiKey });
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
      const ai = new GoogleGenAI({ apiKey });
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
      const ai = new GoogleGenAI({ apiKey });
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
