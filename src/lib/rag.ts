import { GoogleGenAI } from "@google/genai";
import { KNOWLEDGE_BASE, KnowledgeDoc } from "@/data/knowledgeBase";

export interface RetrievedChunk extends KnowledgeDoc {
  score: number;
  mode: "embedding" | "keyword-fallback";
}

interface EmbeddedDoc {
  doc: KnowledgeDoc;
  vector: number[];
}

const DEFAULT_EMBEDDING_MODEL =
  process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";

let cachedDocs: EmbeddedDoc[] | null = null;
let indexingPromise: Promise<EmbeddedDoc[]> | null = null;

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

async function getOrCreateIndex(ai: GoogleGenAI): Promise<EmbeddedDoc[]> {
  if (cachedDocs) return cachedDocs;
  if (indexingPromise) return indexingPromise;

  indexingPromise = (async () => {
    const response = await ai.models.embedContent({
      model: DEFAULT_EMBEDDING_MODEL,
      contents: KNOWLEDGE_BASE.map((d) => `${d.title}\n${d.content}`),
    });

    const embeddings = response.embeddings ?? [];
    if (embeddings.length !== KNOWLEDGE_BASE.length) {
      throw new Error(
        `Expected ${KNOWLEDGE_BASE.length} embeddings, received ${embeddings.length}.`
      );
    }

    const indexed = KNOWLEDGE_BASE.map((doc, idx) => ({
      doc,
      vector: embeddings[idx]?.values ?? [],
    }));

    cachedDocs = indexed;
    return indexed;
  })();

  try {
    return await indexingPromise;
  } finally {
    indexingPromise = null;
  }
}

function keywordFallbackRetrieve(query: string, topK: number): RetrievedChunk[] {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2);

  const scored = KNOWLEDGE_BASE.map((doc) => {
    const haystack = `${doc.title} ${doc.category} ${doc.content}`.toLowerCase();
    const hits = terms.reduce(
      (acc, term) => (haystack.includes(term) ? acc + 1 : acc),
      0
    );
    const score = terms.length > 0 ? Math.min(0.95, hits / terms.length) : 0;
    return { ...doc, score, mode: "keyword-fallback" as const };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}

export async function retrieveRelevantContext(
  ai: GoogleGenAI,
  query: string,
  topK = 3
): Promise<RetrievedChunk[]> {
  try {
    const [index, queryRes] = await Promise.all([
      getOrCreateIndex(ai),
      ai.models.embedContent({
        model: DEFAULT_EMBEDDING_MODEL,
        contents: query,
      }),
    ]);

    const queryVector = queryRes.embeddings?.[0]?.values ?? [];
    if (queryVector.length === 0) {
      return keywordFallbackRetrieve(query, topK);
    }

    return index
      .map(({ doc, vector }) => ({
        ...doc,
        score: cosineSimilarity(queryVector, vector),
        mode: "embedding" as const,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  } catch (err) {
    console.warn("RAG embedding retrieval failed, using keyword fallback:", err);
    return keywordFallbackRetrieve(query, topK);
  }
}
