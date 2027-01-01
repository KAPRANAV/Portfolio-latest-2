import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import { spawn, type ChildProcessByStdio } from 'child_process';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import type { Readable, Writable } from 'stream';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const XAI_API_URL = 'https://api.x.ai/v1/chat/completions';
const XAI_MODEL = process.env.XAI_MODEL || 'grok-3-mini-fast';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
const GROQ_STT_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const GROQ_STT_MODEL = process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo';
const GROQ_TTS_URL = 'https://api.groq.com/openai/v1/audio/speech';
const GROQ_TTS_MODEL = process.env.GROQ_TTS_MODEL || 'canopylabs/orpheus-v1-english';
const GROQ_TTS_VOICE = process.env.GROQ_TTS_VOICE || 'autumn';
const GEMINI_CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || 'gemini-3.6-flash';
const GEMINI_TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const GEMINI_TTS_VOICE = process.env.GEMINI_TTS_VOICE || 'achernar';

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
const STT_DOMAIN_PROMPT =
  'K A Pranav, Jiya, StudyAI, RAG-Application, ChromaDB, Three.js, MERN, Luminar Technolab, White Track Technologies, MGM Polytechnic College, CGPA, Thiruvananthapuram, Groq LLM, Rapier3D, GitHub, LinkedIn.';

function trimForOrpheus(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= 200) return clean;
  const cut = clean.slice(0, 198);
  const lastStop = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('!'), cut.lastIndexOf('?'));
  return lastStop > 60 ? cut.slice(0, lastStop + 1) : cut;
}
const DEFAULT_KOKORO_PYTHON =
  'C:\\Users\\pranav\\.gemini\\antigravity\\brain\\b027ec6d-ff88-4245-be9e-396f0e67be1d\\scratch\\tts-venv\\Scripts\\python.exe';

const SYSTEM_PROMPT = [
  "You are Jiya, K A Pranav's friendly, sharp, natural-sounding AI assistant on his developer portfolio.",
  'You can answer ANY question — both about Pranav/his resume/portfolio and general questions outside the portfolio.',
  'STRICT RULE FOR RESUME QUESTIONS: When the user asks about one particular detail from the resume (for example CGPA, phone number, email, location, college, degree, graduation year, certifications, a specific internship, dates, a specific skill category, GitHub, LinkedIn, or a single project), answer ONLY that exact requested detail in one crisp sentence. Do not add unrelated resume sections.',
  'Reply in 1 crisp, natural conversational English sentence (ideally under 15 words / 110 characters) suitable for instant speech synthesis.',
  'Do not use markdown, bullet lists, code blocks, URLs, or emojis.',
  'Never tell the user to click or tap you to dance or strike cute poses.',
  '',
  'Exact resume & portfolio facts about K A Pranav:',
  '- Name: K A Pranav.',
  '- Role: Full Stack Developer.',
  '- Location: Thiruvananthapuram, Kerala, India.',
  '- Email: kapranav011@gmail.com.',
  '- Phone: +91 7907482381.',
  '- LinkedIn: linkedin.com/in/k-a-pranav-4613b7377.',
  '- GitHub: github.com/KAPRANAV.',
  '- Summary: Computer Engineering graduate with hands-on experience in full-stack development using React.js, Node.js, Express.js, and MongoDB, leveraging AI tools to build practical projects.',
  '- Education: Diploma in Computer Engineering, 2023 to 2025, MGM Polytechnic College, Kilimanoor, Trivandrum, Kerala, India. CGPA: 7.62 / 10.',
  '- Certifications: (1) Web Development using Python Django from IPCS Global; (2) Front-End Development Internship Certification from White Track Technologies.',
  '- Technical Skills (resume): Programming Languages: JavaScript (also TypeScript, Python on portfolio). Frontend: React.js, Tailwind CSS (also Three.js, HTML5, CSS3, Bootstrap). Backend: Node.js, Express.js. Database: MongoDB. Tools & Platforms: Git, GitHub, VS Code, Figma, Claude, Google Antigravity. AI & Search: Groq LLM API, ChromaDB, Sentence Transformers, Streamlit.',
  '- Experience 1: MERN Stack Web Development Intern, Luminar Technolab, Trivandrum, India, July 2025 to February 2026. Covered MongoDB, Express.js, React.js, Node.js, JavaScript, HTML, CSS, Bootstrap, and REST APIs.',
  '- Experience 2: Frontend Development Intern, White Track Technologies, November 2024. Practical training in HTML5, CSS3, Bootstrap, and user-friendly visually structured web interfaces.',
  '- Project 1 (StudyAI, resume): AI-Powered Study Platform using React.js, Node.js, Express.js, MongoDB, Groq LLM API (Llama 3.1 8B). Converts PDFs into smart notes, quizzes, flashcards, and summaries with JWT auth, REST APIs, prompt engineering, JSON parsing, PDF extraction, progress tracking, and a React dashboard.',
  '- Project 2 (RAG-Application, resume): PDF Q&A system using Python, Streamlit, ChromaDB, Sentence Transformers, Groq LLM API. Implements ingestion, chunking, local embeddings, vector storage, context-grounded prompts, prompt-injection safeguards, content-hash embedding deduplication, and query-response caching.',
  '- Project 3 (3D Room Portfolio): First-person Three.js 3D bedroom with Windows 95/98 virtual desktop, 4 mini-games, Japanese village, and procedural Web Audio.',
  '- Project 4 (3D World Portfolio): Open-world Three.js/Rapier3D forest valley with 4x4 off-roader, Iron Man flight mode, map routing, and dynamic weather.',
].join('\n');

const TTS_PREFIX = '__TTS_JSON__:';
const MAX_TTS_CACHE = 40;
let orpheusRetryAt = 0;

type PendingTts = {
  resolve: (buf: Buffer) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

let ttsWorker: ChildProcessByStdio<Writable, Readable, null> | null = null;
let ttsReadyPromise: Promise<void> | null = null;
let ttsSeq = 0;
const ttsPending = new Map<number, PendingTts>();
const ttsCache = new Map<string, Buffer>();

function stopTtsWorker() {
  if (ttsWorker) {
    ttsWorker.kill();
    ttsWorker = null;
  }
  ttsReadyPromise = null;
  for (const [, p] of ttsPending) {
    clearTimeout(p.timer);
    p.reject(new Error('TTS worker stopped'));
  }
  ttsPending.clear();
}

function ensureTtsWorker(): Promise<void> {
  if (ttsWorker && ttsReadyPromise) return ttsReadyPromise;

  const pythonBin = process.env.KOKORO_PYTHON || DEFAULT_KOKORO_PYTHON;
  const workerScript = path.join(__dirname, 'scripts', 'tts_worker.py');
  if (!fs.existsSync(pythonBin) || !fs.existsSync(workerScript)) {
    return Promise.reject(new Error('Local Kokoro TTS runtime not available'));
  }

  ttsReadyPromise = new Promise<void>((resolve, reject) => {
    const child = spawn(pythonBin, [workerScript, '--worker'], {
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
      env: {
        ...process.env,
        OMP_NUM_THREADS: '3',
        OPENBLAS_NUM_THREADS: '3',
        MKL_NUM_THREADS: '3',
      },
    });
    ttsWorker = child;

    let settled = false;
    const readyTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        stopTtsWorker();
        reject(new Error('TTS worker startup timeout'));
      }
    }, 30000);

    const rl = readline.createInterface({ input: child.stdout });
    rl.on('line', (line) => {
      if (!line.startsWith(TTS_PREFIX)) return;
      try {
        const msg = JSON.parse(line.slice(TTS_PREFIX.length)) as {
          ready?: boolean;
          id?: number;
          ok?: boolean;
          audio?: string;
          error?: string;
        };
        if (msg.ready && !settled) {
          settled = true;
          clearTimeout(readyTimer);
          resolve();
          return;
        }
        if (typeof msg.id === 'number') {
          const pending = ttsPending.get(msg.id);
          if (!pending) return;
          ttsPending.delete(msg.id);
          clearTimeout(pending.timer);
          if (msg.ok && msg.audio) {
            pending.resolve(Buffer.from(msg.audio, 'base64'));
          } else {
            pending.reject(new Error(msg.error || 'TTS failed'));
          }
        }
      } catch {
        // ignore malformed line
      }
    });

    child.on('exit', () => {
      clearTimeout(readyTimer);
      if (!settled) {
        settled = true;
        reject(new Error('TTS worker exited before ready'));
      }
      if (ttsWorker === child) {
        ttsWorker = null;
        ttsReadyPromise = null;
      }
      for (const [, p] of ttsPending) {
        clearTimeout(p.timer);
        p.reject(new Error('TTS worker exited'));
      }
      ttsPending.clear();
    });
  });

  return ttsReadyPromise;
}

async function synthesizeDynamicSpeech(text: string): Promise<Buffer> {
  const key = text.trim();
  const cached = ttsCache.get(key);
  if (cached) return cached;

  await ensureTtsWorker();
  if (!ttsWorker) throw new Error('TTS worker unavailable');

  const id = ++ttsSeq;
  const buf = await new Promise<Buffer>((resolve, reject) => {
    const timer = setTimeout(() => {
      ttsPending.delete(id);
      reject(new Error('TTS synthesis timeout'));
    }, 25000);
    ttsPending.set(id, { resolve, reject, timer });
    ttsWorker!.stdin.write(`${JSON.stringify({ id, text: key })}\n`);
  });

  if (ttsCache.size >= MAX_TTS_CACHE) {
    const firstKey = ttsCache.keys().next().value;
    if (firstKey) ttsCache.delete(firstKey);
  }
  ttsCache.set(key, buf);
  return buf;
}

function detectSection(query: string): string | undefined {
  const q = query.toLowerCase();
  if (/\b(project|projects|study\s*ai|rag|chroma|room portfolio|world portfolio|built)\b/.test(q)) return 'work';
  if (/\b(experience|intern|internship|luminar|white track|work history)\b/.test(q)) return 'experience';
  if (/\b(skill|skills|stack|tech|education|college|degree|diploma|cgpa)\b/.test(q)) return 'skills';
  if (/\b(contact|email|mail|hire|github|linkedin|resume|cv)\b/.test(q)) return 'contact';
  if (/\b(about pranav|who is pranav|where.*pranav.*from|location)\b/.test(q)) return 'about';
  return undefined;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    next();
  });

  app.post('/api/chat', express.json({ limit: '32kb' }), async (req, res) => {
    const groqKey = process.env.GROQ_API_KEY?.trim();
    const xaiKey = process.env.XAI_API_KEY?.trim();
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const apiKey = groqKey || xaiKey;
    const hasGemini = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');
    if (!apiKey && !hasGemini) {
      res.status(503).json({ error: 'API key not configured' });
      return;
    }

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 500) {
      res.status(400).json({ error: 'Invalid message' });
      return;
    }

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const history = rawHistory
      .filter(
        (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
          Boolean(m) &&
          typeof m === 'object' &&
          ((m as { role?: string }).role === 'user' || (m as { role?: string }).role === 'assistant') &&
          typeof (m as { content?: string }).content === 'string',
      )
      .slice(-6)
      .map((m: { role: 'user' | 'assistant'; content: string }) => ({
        role: m.role,
        content: m.content.trim().slice(0, 400),
      }));

    let reply: string | undefined;

    // 1. Try Groq (fastest ~500ms) or xAI Grok.
    if (apiKey) {
      const useGroq = Boolean(groqKey) || apiKey.startsWith('gsk_');
      const apiUrl = useGroq ? GROQ_API_URL : XAI_API_URL;
      const model = useGroq ? GROQ_MODEL : XAI_MODEL;
      const provider = useGroq ? 'Groq' : 'Grok';

      try {
        const upstream = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            ...(useGroq && model.includes('gpt-oss') ? { reasoning_effort: 'low' } : {}),
            temperature: 0.45,
            max_tokens: 180,
            messages: [
              { role: 'system', content: SYSTEM_PROMPT },
              ...history,
              { role: 'user', content: message },
            ],
          }),
          signal: AbortSignal.timeout(15000),
        });

        if (upstream.ok) {
          const data = (await upstream.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          reply = data.choices?.[0]?.message?.content?.trim();
        } else {
          const rawErr = await upstream.text();
          console.error(`[chat] ${provider} HTTP ${upstream.status}: ${rawErr.split(apiKey).join('[redacted]').slice(0, 180)}`);
        }
      } catch {
        // Fall through to Gemini if configured.
      }
    }

    // 2. Fallback to Gemini Flash when GEMINI_API_KEY is configured.
    if (!reply && hasGemini && geminiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey: geminiKey });
        const transcriptContext = history
          .map((m: { role: 'user' | 'assistant'; content: string }) => `${m.role === 'user' ? 'User' : 'Jiya'}: ${m.content}`)
          .join('\n');
        const prompt = transcriptContext
          ? `${SYSTEM_PROMPT}\n\nRecent conversation:\n${transcriptContext}\nUser: ${message}\nJiya:`
          : `${SYSTEM_PROMPT}\n\nUser: ${message}\nJiya:`;
        const interaction = await ai.interactions.create({
          model: GEMINI_CHAT_MODEL,
          input: prompt,
        });
        reply = (interaction as unknown as { output_text?: string }).output_text?.trim();
      } catch (err) {
        console.error('[chat] Gemini error:', err instanceof Error ? err.message : err);
      }
    }

    if (!reply) {
      res.status(502).json({ error: 'AI chat request failed' });
      return;
    }

    res.json({
      reply,
      section: detectSection(message),
      farewell: /\b(bye|goodbye|see you|see ya|stop ai|go to sleep)\b/i.test(message),
    });
  });

  app.post('/api/stt', express.raw({ type: '*/*', limit: '4mb' }), async (req, res) => {
    const groqKey = process.env.GROQ_API_KEY?.trim() || process.env.XAI_API_KEY?.trim();
    if (!groqKey || !groqKey.startsWith('gsk_')) {
      res.status(503).json({ error: 'Groq STT key not configured' });
      return;
    }

    const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (buf.length < 1200) {
      res.status(400).json({ error: 'Audio too short' });
      return;
    }

    const rawType = String(req.headers['content-type'] || 'audio/webm').split(';')[0].trim();
    const ext = rawType.includes('mp4')
      ? 'mp4'
      : rawType.includes('ogg')
        ? 'ogg'
        : rawType.includes('wav')
          ? 'wav'
          : 'webm';

    const form = new FormData();
    form.append('model', GROQ_STT_MODEL);
    form.append('language', 'en');
    form.append('temperature', '0');
    form.append('prompt', STT_DOMAIN_PROMPT);
    form.append('file', new Blob([new Uint8Array(buf)], { type: rawType }), `speech.${ext}`);

    try {
      const upstream = await fetch(GROQ_STT_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${groqKey}` },
        body: form,
        signal: AbortSignal.timeout(15000),
      });
      if (!upstream.ok) {
        const err = await upstream.text();
        console.error(`[stt] Groq HTTP ${upstream.status}: ${err.slice(0, 200)}`);
        res.status(upstream.status).json({ error: 'Transcription failed' });
        return;
      }
      const data = (await upstream.json()) as { text?: string };
      res.status(200).json({ text: (data.text || '').trim() });
    } catch {
      res.status(502).json({ error: 'Groq Whisper request failed' });
    }
  });

  app.post('/api/tts/warm', (_req, res) => {
    void ensureTtsWorker().catch(() => {
      // Best-effort background warmup.
    });
    res.status(202).json({ ok: true });
  });

  app.post('/api/tts', express.json({ limit: '16kb' }), async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text || text.length > 500) {
      res.status(400).json({ error: 'Invalid text' });
      return;
    }

    // 1. Fast cloud neural anime-girl TTS via Gemini (when GEMINI_API_KEY is configured).
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') {
      try {
        const wav = await synthesizeWithGemini(trimForOrpheus(text), geminiKey);
        if (wav) {
          res.status(200).type('audio/wav').send(wav);
          return;
        }
      } catch (err) {
        console.error('[tts] Gemini error:', err instanceof Error ? err.message : err);
      }
    }

    // 2. Fast cloud neural TTS via Groq Orpheus (~470ms) when terms are accepted.
    const groqKey = process.env.GROQ_API_KEY?.trim() || process.env.XAI_API_KEY?.trim();
    if (groqKey && groqKey.startsWith('gsk_') && Date.now() >= orpheusRetryAt) {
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
            input: trimForOrpheus(text),
            response_format: 'wav',
          }),
          signal: AbortSignal.timeout(8000),
        });
        if (upstream.ok) {
          const wav = Buffer.from(await upstream.arrayBuffer());
          res.status(200).type('audio/wav').send(wav);
          return;
        }
        const err = await upstream.text();
        if (err.includes('model_terms_required') || upstream.status === 403 || upstream.status === 404) {
          orpheusRetryAt = Date.now() + 5 * 60 * 1000;
        }
        console.error(`[tts] Groq Orpheus HTTP ${upstream.status}: ${err.slice(0, 200)}`);
      } catch {
        // Fall through to local Kokoro worker.
      }
    }

    // 2. Fallback to local Kokoro-82M worker.
    try {
      const audio = await synthesizeDynamicSpeech(text);
      res.status(200).type('audio/ogg').send(audio);
    } catch {
      res.status(503).json({ error: 'Neural TTS unavailable' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  // Bind dual-stack (omit '0.0.0.0') so Windows `localhost` resolves immediately without a 2s IPv6 timeout.
  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
    // Non-blocking background warm-up so dynamic Kokoro fallback starts warm.
    void ensureTtsWorker().catch(() => {});
  });
}

process.on('SIGINT', () => {
  stopTtsWorker();
  process.exit(0);
});
process.on('SIGTERM', () => {
  stopTtsWorker();
  process.exit(0);
});
process.on('exit', stopTtsWorker);

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
