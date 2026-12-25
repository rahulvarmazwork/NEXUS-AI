import { splitIntoCitedChunks } from '../document-processing/tenderExtractor.ts';

export function localAnswerTenderQuestion(question: string, documentText: string) {
  const stopWords = new Set(['what', 'is', 'the', 'are', 'for', 'and', 'with', 'that', 'this', 'from', 'does', 'state', 'stated', 'about', 'there', 'have', 'how', 'when', 'where', 'which', 'who', 'can', 'will']);
  const tokens = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  const chunks = splitIntoCitedChunks(documentText);
  const scored = chunks
    .map((chunk) => {
      const lower = chunk.line.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (lower.includes(tok)) score += tok.length >= 4 ? 2 : 1;
      }
      return { ...chunk, score };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  if (scored.length === 0) {
    return {
      answer: 'Not found in this document.',
      found_in_document: false,
      citations: [],
      caveat: 'Searched locally using zero-cost keyword/clause matching. Enable local Ollama for semantic Q&A.',
    };
  }

  return {
    answer: scored.map((s) => `${s.line} [${s.location}]`).join(' '),
    found_in_document: true,
    citations: scored.map((s) => ({ location: s.location, quote: s.line.slice(0, 220) })),
    caveat: 'Extracted via zero-cost local retrieval (no paid API called). Always verify against the official portal PDF.',
  };
}
