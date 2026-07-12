import axios from 'axios';

const AI_AGENTS_URL = process.env.AI_AGENTS_URL || 'http://ai-agents:8000';

export async function processQueryViaAI(
  query: string,
  threadId: string,
  userId: string,
  storeId?: string | null
) {
  try {
    const response = await axios.post(`${AI_AGENTS_URL}/process_query`, {
      query,
      thread_id: threadId,
      user_id: userId,
      store_id: storeId,
    });
    return response.data; // Expected shape: { response, agent_name, latency_ms }
  } catch (error) {
    console.error('Failed to communicate with AI Layer:', error);
    throw new Error('AI Layer communication failed');
  }
}
