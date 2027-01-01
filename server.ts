import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

// Fastest measured pipeline:
//   STT  -> Groq whisper-large-v3-turbo (~630ms, studio accuracy)
//   Chat -> Groq openai/gpt-oss-20b (reasoning_effort: low, ~813ms vs Gemini ~9.7s)
//   TTS  -> Single unified voice: Gemini gemini-2.5-flash-preview-tts (achernar, works on Vercel & local)
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
const GROQ_STT_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const GROQ_STT_MODEL = process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo';
const XAI_API_URL = 'https://api.x.ai/v1/chat/completions';
const XAI_MODEL = process.env.XAI_MODEL || 'grok-3-mini-fast';
const GEMINI_CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || 'gemini-3.6-flash';
const GEMINI_TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const GEMINI_TTS_VOICE = process.env.GEMINI_TTS_VOICE || 'achernar';

const STT_DOMAIN_PROMPT =
  'K A Pranav, Jiya, StudyAI, RAG-Application, ChromaDB, Three.js, MERN, Luminar Technolab, White Track Technologies, MGM Polytechnic College, CGPA, Thiruvananthapuram, Groq LLM, Rapier3D, GitHub, LinkedIn.';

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
  '- Experience 1: MERN Stack Web Development Intern, Luminar Technolab, Trivandrum, India, July 2025 to February 2026.',
  '- Experience 2: Frontend Development Intern, White Track Technologies, November 2024. HTML5, CSS3, Bootstrap.',
  '- Project 1 (StudyAI): React, Node, Express, MongoDB, Groq Llama 3.1 8B PDF-to-notes/quizzes/flashcards platform with JWT auth and dashboard.',
  '- Project 2 (RAG-Application): Python, Streamlit, ChromaDB, Sentence Transformers, Groq LLM PDF Q&A with caching and prompt-injection safeguards.',
  '- Project 3 (3D Room Portfolio): First-person Three.js bedroom with Windows 95 virtual desktop, mini-games, Japanese village, and Web Audio.',
  '- Project 4 (3D World Portfolio): Open-world Three.js/Rapier3D forest valley with 4x4 off-roader, Iron Man flight mode, and dynamic weather.',
].join('\n');

const MAX_TTS_CACHE = 40;
const ttsCache = new Map<string, Buffer>();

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
    const primaryKey = groqKey || xaiKey;
    const hasGemini = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');
    if (!primaryKey && !hasGemini) {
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

    if (primaryKey) {
      const useGroq = Boolean(groqKey) || primaryKey.startsWith('gsk_');
      const apiUrl = useGroq ? GROQ_API_URL : XAI_API_URL;
      const model = useGroq ? GROQ_MODEL : XAI_MODEL;

      try {
        const upstream = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${primaryKey}`,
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
        }
      } catch {
        // Fall through to Gemini.
      }
    }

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
        res.status(upstream.status).json({ error: 'Transcription failed' });
        return;
      }
      const data = (await upstream.json()) as { text?: string };
      res.status(200).json({ text: (data.text || '').trim() });
    } catch {
      res.status(502).json({ error: 'Groq Whisper request failed' });
    }
  });

  // Single unified neural anime-girl voice (Gemini achernar) matching all pre-rendered /voice/*.ogg clips.
  app.post('/api/tts', express.json({ limit: '16kb' }), async (req, res) => {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (!geminiKey || geminiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({ error: 'GEMINI_API_KEY not configured' });
      return;
    }

    const text = typeof req.body?.text === 'string' ? trimText(req.body.text) : '';
    if (!text) {
      res.status(400).json({ error: 'Invalid text' });
      return;
    }

    const cached = ttsCache.get(text);
    if (cached) {
      res.status(200).type('audio/wav').send(cached);
      return;
    }

    try {
      const ai = new GoogleGenAI({ apiKey: geminiKey });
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
            const wav = mime.includes('wav')
              ? raw
              : pcmToWav(raw, Number(mime.match(/rate=(\d+)/)?.[1] || 24000));
            if (ttsCache.size >= MAX_TTS_CACHE) {
              const firstKey = ttsCache.keys().next().value;
              if (firstKey) ttsCache.delete(firstKey);
            }
            ttsCache.set(text, wav);
            res.status(200).type('audio/wav').send(wav);
            return;
          }
        }
      }
      res.status(502).json({ error: 'No audio returned' });
    } catch (err) {
      console.error('[tts] Gemini error:', err instanceof Error ? err.message : err);
      res.status(502).json({ error: 'Gemini TTS failed' });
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

  // Dual-stack bind prevents Windows 2s IPv6 localhost stall.
  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
