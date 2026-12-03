# Titan Tennis Academy — AI Coach & RAG Concierge

A single-screen AI chat application for **Titan Tennis Academy**, built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and the official **`@google/genai`** SDK. It acts as both a virtual academy concierge (court hours, surface rates, coaching tiers, junior/adult clinics) and an interactive tennis coach (technique, drills, and clay-court tactics).

## Features

- **Single-Screen Floating-Card UI:** Topic filter rail, searchable quick-prompt FAQ cards, and a centered conversation feed with structured message cards, timestamps, and streaming Markdown responses.
- **Live RAG Citations:** Every AI Coach reply displays the **Retrieved Context (RAG)** pills with the matched knowledge base documents and similarity scores.
- **Resilient Streaming:** Server-side streaming via `POST /api/chat` with automatic fallback between `gemini-3.8-flash` and `gemini-3.5-flash-lite`.

## How RAG Is Implemented

This project uses an in-memory **Retrieval-Augmented Generation (RAG)** pipeline powered by Gemini embeddings—requiring no external vector database:

1. **Knowledge Base ([`src/data/knowledgeBase.ts`](src/data/knowledgeBase.ts))**  
   Structured documents covering court hours & booking policies, red clay / hard court rates, private coaching tiers, junior & adult programs, kick-serve & topspin mechanics, clay-court sliding, and academy etiquette.
2. **Embedding & Vector Cache ([`src/lib/rag.ts`](src/lib/rag.ts))**  
   On the first request, `getOrCreateIndex()` embeds all documents in `KNOWLEDGE_BASE` via `ai.models.embedContent` using `GEMINI_EMBEDDING_MODEL` (`gemini-embedding-001`) and caches the vectors in server memory.
3. **Cosine Similarity Retrieval ([`src/lib/rag.ts`](src/lib/rag.ts))**  
   `retrieveRelevantContext()` embeds the latest user message, computes cosine similarity against every cached document vector, and selects the **top 3** most relevant chunks (with a keyword-overlap fallback if an embedding call fails).
4. **Grounded Generation & Source Headers ([`src/app/api/chat/route.ts`](src/app/api/chat/route.ts))**  
   The top-3 retrieved chunks are injected into Gemini's `systemInstruction`, streamed back to the client with `ai.models.generateContentStream`, and returned in the `X-Rag-Sources` response header so [`ChatInterface.tsx`](src/components/ChatInterface.tsx) can render the retrieved sources and similarity percentages beneath each reply.

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**  
   Create a `.env.local` file in the project root:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.8-flash
   GEMINI_EMBEDDING_MODEL=gemini-embedding-001
   ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

- [`src/config/academy.ts`](src/config/academy.ts) — Academy name, hours, court rates, coaching tiers, programs, and starter prompts
- [`src/data/knowledgeBase.ts`](src/data/knowledgeBase.ts) — Chunked knowledge base used for RAG retrieval
- [`src/lib/rag.ts`](src/lib/rag.ts) — Gemini embedding indexer and cosine-similarity retriever
- [`src/app/api/chat/route.ts`](src/app/api/chat/route.ts) — Streaming Gemini chat endpoint with RAG context injection
- [`src/components/ChatInterface.tsx`](src/components/ChatInterface.tsx) — Single-screen chat UI and RAG citation pills
