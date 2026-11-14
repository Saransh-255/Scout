import { analyzeImageAI } from '../../src/lib/gemini.js';

export default async function handler(req, res) {
  // Handle CORS preflight
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: `Method ${req.method} not allowed. Please use POST.`,
    });
  }

  try {
    const { base64Image, mimeType, prompt, tripContext, apiKey } = req.body || {};

    if (!base64Image || typeof base64Image !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'base64Image is required as a base64-encoded string.',
      });
    }

    const analysis = await analyzeImageAI({
      base64Image,
      mimeType: mimeType || 'image/jpeg',
      userPrompt: prompt || '',
      tripContext: tripContext || {},
      apiKey,
    });

    return res.status(200).json({
      success: true,
      text: analysis,
      tripContext: tripContext || null,
    });
  } catch (err) {
    console.error('Vision analysis handler error:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Failed to process vision query with Gemini AI',
    });
  }
}

