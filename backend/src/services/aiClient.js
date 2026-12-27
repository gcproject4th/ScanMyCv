import { GoogleGenAI } from "@google/genai";
import { ENV } from "../config/ENV.js";

const ai = ENV.geminiApi ? new GoogleGenAI({ apiKey: ENV.geminiApi }) : null;

const PARSER_MODELS = Array.from(
  new Set([ENV.geminiModel, "gemini-1.5-flash", "gemini-1.5-flash-8b", "gemini-2.0-flash"].filter(Boolean))
);

/**
 * Races an async AI provider call against a bounded deadline so requests fail fast to local fallback.
 */
async function callWithTimeout(promise, ms = 12000) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timer);
  }
}

export { ai, PARSER_MODELS, callWithTimeout };
