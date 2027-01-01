import { GoogleGenAI } from '@google/genai';

const GROQ_TTS_URL = 'https://api.groq.com/openai/v1/audio/speech';
const GROQ_TTS_MODEL = process.env.GROQ_TTS_MODEL || 'canopylabs/orpheus-v1-english';
const GROQ_TTS_VOICE = process.env.GROQ_TTS_VOICE || 'autumn';
const GEMINI_TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const GEMINI_TTS_VOICE = process.env.GEMINI_TTS_VOICE || 'achernar';

function trimForCloudTts(text: string, maxLen = 200): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 2);
  const lastStop = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('!'), cut.lastIndexOf('?'));
  return lastStop > 60 ? cut.slice(0, lastStop + 1) : cut;
}

function pcmToWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitDepth = 16): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * channels * bitDepth) / 8;
  const blockAlign = (channels * bitDepth) / 8;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function synthesizeWithGemini(text: string, apiKey: string): Promise<Buffer | null> {
  const ai = new GoogleGenAI({ apiKey });
  const interaction = await ai.interactions.create({
    model: GEMINI_TTS_MODEL,
    input: `Say in a bright, sweet, cheerful young anime-assistant girl voice: ${text}`,
    response_modalities: ['audio'],
    generation_config: {
      speech_config: [{ voice: GEMINI_TTS_VOICE, language: 'en-US' }],
    },
  });

  const steps = (interaction as unknown as {
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; data?: string; mime_type?: string }>;
    }>;
  }).steps;

  for (const step of steps ?? []) {
    if (step.type !== 'model_output') continue;
    for (const part of step.content ?? []) {
      if (part.type === 'audio' && part.data) {
        const raw = Buffer.from(part.data, 'base64');
        const mime = (part.mime_type || '').toLowerCase();
        if (mime.includes('wav')) return raw;
        const rateMatch = mime.match(/rate=(\d+)/);
        const rate = rateMatch ? Number(rateMatch[1]) : 24000;
        return pcmToWav(raw, rate);
      }
    }
  }
  return null;
}

interface VercelReq {
  method?: string;
  body?: { text?: unknown } | string;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (payload: unknown) => void;
  send: (body: Buffer | string) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let body: { text?: unknown } = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as { text?: unknown };
    } catch {
      res.status(400).json({ error: 'Invalid JSON body' });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body;
  }

  const rawText = typeof body.text === 'string' ? body.text.trim() : '';
  if (!rawText || rawText.length > 500) {
    res.status(400).json({ error: 'Invalid text' });
    return;
  }

  // 1. Prefer Gemini Neural TTS (bright young female voice, works directly on Vercel).
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') {
    try {
      const wav = await synthesizeWithGemini(trimForCloudTts(rawText, 300), geminiKey);
      if (wav) {
        res.setHeader('Content-Type', 'audio/wav');
        res.status(200).send(wav);
        return;
      }
    } catch {
      // Fall through to Groq Orpheus if configured.
    }
  }

  // 2. Fallback to Groq Orpheus cloud neural TTS (requires terms acceptance on Groq).
  const groqKey = process.env.GROQ_API_KEY?.trim() || process.env.XAI_API_KEY?.trim();
  if (groqKey && groqKey.startsWith('gsk_')) {
    try {
      const upstream = await fetch(GROQ_TTS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: GROQ_TTS_MODEL,
          voice: GROQ_TTS_VOICE,
          input: trimForCloudTts(rawText, 200),
          response_format: 'wav',
        }),
        signal: AbortSignal.timeout(12000),
      });

      if (upstream.ok) {
        const wav = Buffer.from(await upstream.arrayBuffer());
        res.setHeader('Content-Type', 'audio/wav');
        res.status(200).send(wav);
        return;
      }
    } catch {
      // Fall through cleanly (client stays silent — never uses system voice).
    }
  }

  res.status(503).json({ error: 'Cloud neural TTS unavailable' });
}
