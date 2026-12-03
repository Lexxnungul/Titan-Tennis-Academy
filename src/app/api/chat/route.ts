import { GoogleGenAI } from "@google/genai";
import { NextRequest } from "next/server";
import { buildSystemInstruction } from "@/config/academy";
import { retrieveRelevantContext } from "@/lib/rag";

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json(
      {
        error:
          "Missing GEMINI_API_KEY. Add GEMINI_API_KEY to your .env.local file and restart the server.",
      },
      { status: 500 }
    );
  }

  let body: { messages?: IncomingMessage[] };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return Response.json(
      { error: "Request must include a non-empty messages array." },
      { status: 400 }
    );
  }

  const sanitized = messages.filter(
    (m) => typeof m.content === "string" && m.content.trim().length > 0
  );

  if (sanitized.length === 0) {
    return Response.json(
      { error: "Messages must contain non-empty text." },
      { status: 400 }
    );
  }

  const contents = sanitized.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const latestUserMessage =
    [...sanitized].reverse().find((m) => m.role === "user")?.content ??
    sanitized[sanitized.length - 1].content;

  try {
    const ai = new GoogleGenAI({ apiKey });

    // Retrieve top-3 relevant knowledge chunks using Gemini embeddings
    const retrievedChunks = await retrieveRelevantContext(ai, latestUserMessage, 3);

    const ragContextBlock = retrievedChunks
      .map(
        (chunk, idx) =>
          `[Source ${idx + 1}: ${chunk.title} (${chunk.category}, similarity ${(
            chunk.score * 100
          ).toFixed(0)}%)]\n${chunk.content}`
      )
      .join("\n\n");

    const augmentedSystemInstruction = `${buildSystemInstruction()}

=== RETRIEVED KNOWLEDGE BASE CONTEXT (RAG) ===
Use the following retrieved academy & coaching documents as your primary grounded context when answering the user's latest question:

${ragContextBlock}
`;

    const modelsToTry = [
      DEFAULT_MODEL,
      ...FALLBACK_MODELS.filter((m) => m !== DEFAULT_MODEL),
    ];

    let responseStream: Awaited<
      ReturnType<typeof ai.models.generateContentStream>
    > | null = null;
    let lastError: unknown = null;

    for (const modelName of modelsToTry) {
      try {
        responseStream = await ai.models.generateContentStream({
          model: modelName,
          contents,
          config: {
            systemInstruction: augmentedSystemInstruction,
          },
        });
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        // Retry with fallback models if model is unavailable, overloaded, or not found
        if (
          !/not found|404|not supported|503|unavailable|high demand|overloaded|429/i.test(
            msg
          )
        ) {
          throw err;
        }
        console.warn(`Model "${modelName}" unavailable, trying fallback:`, msg);
      }
    }

    if (!responseStream) {
      throw lastError ?? new Error("No Gemini chat model was available.");
    }

    const sourceMetadata = retrievedChunks.map((c) => ({
      id: c.id,
      title: c.title,
      category: c.category,
      score: Number(c.score.toFixed(3)),
      mode: c.mode,
    }));

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of responseStream) {
            const text = chunk.text;
            if (text) {
              controller.enqueue(encoder.encode(text));
            }
          }
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Rag-Sources": encodeURIComponent(JSON.stringify(sourceMetadata)),
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to generate response.";
    return Response.json({ error: message }, { status: 500 });
  }
}
