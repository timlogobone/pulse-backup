/**
 * Shared Gemini API client for all AI edge functions.
 * Replaces the Lovable AI Gateway (ai.gateway.lovable.dev) with direct Google Gemini API calls.
 * 
 * Usage:
 *   import { callGemini, callGeminiWithTools } from "../_shared/geminiClient.ts";
 */

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

interface GeminiMessage {
  role: "system" | "user" | "assistant";
  content: string | any[];
}

interface GeminiTool {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, any>;
  };
}

interface GeminiOptions {
  model?: string;
  messages: GeminiMessage[];
  temperature?: number;
  max_tokens?: number;
  tools?: GeminiTool[];
  tool_choice?: any;
}

interface GeminiResponse {
  content: string | null;
  toolCall: { name: string; arguments: string } | null;
  raw: any;
}

function mapModel(model?: string): string {
  // Map from OpenAI-style model names to Gemini model names
  const modelMap: Record<string, string> = {
    "google/gemini-3-flash-preview": "gemini-2.5-flash",
    "google/gemini-2.5-flash": "gemini-2.5-flash",
    "google/gemini-2.5-flash-lite": "gemini-2.5-flash-lite-preview-06-17",
    "google/gemini-2.5-pro": "gemini-2.5-pro",
    "google/gemini-3-pro-preview": "gemini-2.5-pro",
  };
  return modelMap[model || ""] || "gemini-2.5-flash";
}

function convertMessagesToGemini(messages: GeminiMessage[]): { systemInstruction?: any; contents: any[] } {
  let systemInstruction: any = undefined;
  const contents: any[] = [];

  for (const msg of messages) {
    if (msg.role === "system") {
      systemInstruction = { parts: [{ text: msg.content as string }] };
    } else {
      const role = msg.role === "assistant" ? "model" : "user";
      
      if (typeof msg.content === "string") {
        contents.push({ role, parts: [{ text: msg.content }] });
      } else if (Array.isArray(msg.content)) {
        // Handle multimodal content (images, etc.)
        const parts: any[] = [];
        for (const part of msg.content) {
          if (part.type === "text") {
            parts.push({ text: part.text });
          } else if (part.type === "image_url") {
            const url = part.image_url?.url || "";
            if (url.startsWith("data:")) {
              const match = url.match(/^data:([^;]+);base64,(.+)$/);
              if (match) {
                parts.push({
                  inlineData: {
                    mimeType: match[1],
                    data: match[2],
                  },
                });
              }
            }
          }
        }
        contents.push({ role, parts });
      }
    }
  }

  return { systemInstruction, contents };
}

function convertToolsToGemini(tools?: GeminiTool[]): any[] | undefined {
  if (!tools || tools.length === 0) return undefined;

  return [{
    functionDeclarations: tools.map(t => ({
      name: t.function.name,
      description: t.function.description,
      parameters: cleanParametersForGemini(t.function.parameters),
    })),
  }];
}

function cleanParametersForGemini(params: Record<string, any>): Record<string, any> {
  // Gemini doesn't support 'additionalProperties' and some other OpenAI-specific fields
  const cleaned: Record<string, any> = {};
  
  for (const [key, value] of Object.entries(params)) {
    if (key === "additionalProperties") continue;
    if (key === "nullable") continue;
    
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      cleaned[key] = cleanParametersForGemini(value);
    } else if (Array.isArray(value)) {
      cleaned[key] = value.map(v => 
        typeof v === "object" && v !== null ? cleanParametersForGemini(v) : v
      );
    } else {
      cleaned[key] = value;
    }
  }
  
  return cleaned;
}

function convertToolChoiceToGemini(toolChoice?: any): any {
  if (!toolChoice) return undefined;
  
  if (typeof toolChoice === "object" && toolChoice.type === "function") {
    return {
      mode: "ANY",
      allowedFunctionNames: [toolChoice.function.name],
    };
  }
  
  return undefined;
}

export async function callGemini(options: GeminiOptions): Promise<GeminiResponse> {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const model = mapModel(options.model);
  const { systemInstruction, contents } = convertMessagesToGemini(options.messages);
  const tools = convertToolsToGemini(options.tools);
  const toolConfig = convertToolChoiceToGemini(options.tool_choice);

  const body: Record<string, any> = {
    contents,
    generationConfig: {
      temperature: options.temperature ?? 0.7,
      ...(options.max_tokens ? { maxOutputTokens: options.max_tokens } : {}),
    },
  };

  if (systemInstruction) {
    body.systemInstruction = systemInstruction;
  }

  if (tools) {
    body.tools = tools;
  }

  if (toolConfig) {
    body.toolConfig = { functionCallingConfig: toolConfig };
  }

  const url = `${GEMINI_BASE_URL}/models/${model}:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`Gemini API error (${response.status}):`, errorText);
    
    if (response.status === 429) {
      throw new GeminiError("Rate limit exceeded. Please try again later.", 429);
    }
    if (response.status === 403) {
      throw new GeminiError("API key invalid or quota exceeded.", 403);
    }
    
    throw new GeminiError(`Gemini API error: ${response.status}`, response.status);
  }

  const result = await response.json();
  
  const candidate = result.candidates?.[0];
  if (!candidate) {
    throw new GeminiError("No response from Gemini", 500);
  }

  const parts = candidate.content?.parts || [];
  
  // Check for function call
  const functionCallPart = parts.find((p: any) => p.functionCall);
  if (functionCallPart) {
    return {
      content: null,
      toolCall: {
        name: functionCallPart.functionCall.name,
        arguments: JSON.stringify(functionCallPart.functionCall.args),
      },
      raw: result,
    };
  }

  // Extract text content
  const textContent = parts
    .filter((p: any) => p.text)
    .map((p: any) => p.text)
    .join("");

  return {
    content: textContent || null,
    toolCall: null,
    raw: result,
  };
}

export class GeminiError extends Error {
  status: number;
  
  constructor(message: string, status: number) {
    super(message);
    this.name = "GeminiError";
    this.status = status;
  }
}

/**
 * Helper to call Gemini with retry logic (for functions that had callAIWithRetry)
 */
export async function callGeminiWithRetry(options: GeminiOptions, retries = 2): Promise<GeminiResponse> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await callGemini(options);
    } catch (error) {
      if (error instanceof GeminiError && error.status === 429) {
        if (attempt < retries) {
          await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
          continue;
        }
      }
      throw error;
    }
  }
  throw new Error("All retries exhausted");
}
