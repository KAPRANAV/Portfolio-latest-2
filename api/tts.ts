import { GoogleGenAI } from '@google/genai';

const GEMINI_TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const GEMINI_TTS_VOICE = process.env.GEMINI_TTS_VOICE || 'achernar';

function trimText(text: string, maxLen = 280): string {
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

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey || geminiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({ error: 'GEMINI_API_KEY not configured' });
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

  try {
    const ai = new GoogleGenAI({ apiKey: geminiKey });
    const interaction = await ai.interactions.create({
      model: GEMINI_TTS_MODEL,
      input: `Say in a bright, sweet, cheerful young anime-assistant girl voice: ${trimText(rawText)}`,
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
          const wav = mime.includes('wav')
            ? raw
            : pcmToWav(raw, Number(mime.match(/rate=(\d+)/)?.[1] || 24000));
          res.setHeader('Content-Type', 'audio/wav');
          res.status(200).send(wav);
          return;
        }
      }
    }

    res.status(502).json({ error: 'No audio returned' });
  } catch {
    res.status(502).json({ error: 'Gemini TTS failed' });
  }
}
