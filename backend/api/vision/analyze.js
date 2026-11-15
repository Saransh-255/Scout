import { handleCors, methodNotAllowed } from '../../src/lib/http.js';
import { analyzeImageAI } from '../../src/lib/gemini.js';

export default async function handler(req, res) {
  if (handleCors(req, res, 'GET,OPTIONS,PATCH,DELETE,POST,PUT')) return;
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);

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

