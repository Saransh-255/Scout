import { Message } from '@/types/chat';
import { TravelData } from '@/types/travel';

const GEMINI_MODEL = process.env.EXPO_PUBLIC_GEMINI_MODEL || 'gemini-3.8-flash';
const API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

export async function sendChatMessage(
  apiKey: string,
  messages: Message[],
  travelData?: TravelData | null
): Promise<string> {
  const resolvedKey =
    apiKey?.trim() ||
    (process.env.EXPO_PUBLIC_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim();

  const endpoint = `${API_BASE_URL}/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(resolvedKey)}`;

  // Build system instructions if travel data is available
  const systemInstruction = travelData?.destination
    ? {
        role: 'system',
        parts: [
          {
            text: `You are Scout, a friendly, concise, and knowledgeable AI travel companion. The user is planning a trip to ${travelData.destination} from ${travelData.startDate} to ${travelData.endDate}. Provide tailored, actionable travel advice, local recommendations, daily itineraries, and helpful insights suited for this destination and timeframe. Format responses with clean, readable Markdown (bullet points, bold text, headings).`,
          },
        ],
      }
    : undefined;

  const payload: Record<string, any> = {
    contents: messages.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    })),
  };

  if (systemInstruction) {
    payload.systemInstruction = systemInstruction;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    const errorMsg = data.error?.message || 'Failed to get response from Scout';
    throw new Error(errorMsg);
  }

  const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!candidateText) {
    return 'No response returned by Scout.';
  }

  return candidateText;
}

