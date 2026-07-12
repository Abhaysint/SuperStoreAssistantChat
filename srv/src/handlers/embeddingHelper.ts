import axios from 'axios';

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://ollama:11434';
const EMBED_MODEL = process.env.EMBED_MODEL || 'nomic-embed-text';

/**
 * Calls the Ollama embeddings API and returns a 768-dimensional float array.
 * Used by ragHandler and memoryHandler to generate vectors before INSERT.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const response = await axios.post(`${OLLAMA_BASE_URL}/api/embeddings`, {
      model: EMBED_MODEL,
      prompt: text,
    });

    return response.data.embedding;
  } catch (error) {
    console.error('Embedding generation failed:', error);
    throw new Error('Failed to generate embedding from Ollama');
  }
}
