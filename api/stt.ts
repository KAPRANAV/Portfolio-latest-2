const GROQ_STT_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const GROQ_STT_MODEL = process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo';
const DOMAIN_PROMPT =
  'K A Pranav, Jiya, StudyAI, RAG-Application, ChromaDB, Three.js, MERN, Luminar Technolab, White Track Technologies, MGM Polytechnic College, CGPA, Thiruvananthapuram, Groq LLM, Rapier3D, GitHub, LinkedIn.';

interface VercelReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  [Symbol.asyncIterator]: () => AsyncIterator<Buffer>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

const MAX_AUDIO_BYTES = 4 * 1024 * 1024;

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const groqKey = process.env.GROQ_API_KEY?.trim() || process.env.XAI_API_KEY?.trim();
  if (!groqKey || !groqKey.startsWith('gsk_')) {
    res.status(503).json({ error: 'Groq STT key not configured' });
    return;
  }

  const chunks: Buffer[] = [];
  let total = 0;
  try {
    for await (const chunk of req) {
      total += chunk.length;
      if (total > MAX_AUDIO_BYTES) {
        res.status(413).json({ error: 'Audio payload too large' });
        return;
      }
      chunks.push(chunk);
    }
  } catch {
    res.status(400).json({ error: 'Failed to read audio stream' });
    return;
  }

  if (total < 1200) {
    res.status(400).json({ error: 'Audio too short' });
    return;
  }

  const rawContentType = String(req.headers['content-type'] || 'audio/webm').split(';')[0].trim();
  const ext = rawContentType.includes('mp4')
    ? 'mp4'
    : rawContentType.includes('ogg')
      ? 'ogg'
      : rawContentType.includes('wav')
        ? 'wav'
        : 'webm';

  const audioBuffer = Buffer.concat(chunks);
  const form = new FormData();
  form.append('model', GROQ_STT_MODEL);
  form.append('language', 'en');
  form.append('temperature', '0');
  form.append('prompt', DOMAIN_PROMPT);
  form.append('file', new Blob([new Uint8Array(audioBuffer)], { type: rawContentType }), `speech.${ext}`);

  try {
    const upstream = await fetch(GROQ_STT_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqKey}` },
      body: form,
      signal: AbortSignal.timeout(15000),
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      res.status(upstream.status).json({ error: errText.slice(0, 260) });
      return;
    }

    const data = (await upstream.json()) as { text?: string };
    const text = (data.text || '').trim();
    res.status(200).json({ text });
  } catch {
    res.status(502).json({ error: 'Groq Whisper transcription failed' });
  }
}
