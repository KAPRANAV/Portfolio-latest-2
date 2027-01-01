import { GoogleGenAI } from '@google/genai';

const XAI_API_URL = 'https://api.x.ai/v1/chat/completions';
const XAI_MODEL = process.env.XAI_MODEL || 'grok-3-mini-fast';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
const GEMINI_CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || 'gemini-3.6-flash';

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

function detectSection(query: string): string | undefined {
  const q = query.toLowerCase();
  if (/\b(project|projects|study\s*ai|rag|chroma|room portfolio|world portfolio|built)\b/.test(q)) return 'work';
  if (/\b(experience|intern|internship|luminar|white track|work history)\b/.test(q)) return 'experience';
  if (/\b(skill|skills|stack|tech|education|college|degree|diploma|cgpa)\b/.test(q)) return 'skills';
  if (/\b(contact|email|mail|hire|github|linkedin|resume|cv)\b/.test(q)) return 'contact';
  if (/\b(about pranav|who is pranav|where.*pranav.*from|location)\b/.test(q)) return 'about';
  return undefined;
}

interface VercelReq {
  method?: string;
  body?: { message?: unknown; history?: unknown } | string;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (payload: unknown) => void;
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

  const groqKey = process.env.GROQ_API_KEY?.trim();
  const xaiKey = process.env.XAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const primaryKey = groqKey || xaiKey;
  const hasGemini = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');
  if (!primaryKey && !hasGemini) {
    res.status(503).json({ error: 'API key not configured on Vercel' });
    return;
  }

  let body: { message?: unknown; history?: unknown } = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as { message?: unknown; history?: unknown };
    } catch {
      res.status(400).json({ error: 'Invalid JSON body' });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body;
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message || message.length > 500) {
    res.status(400).json({ error: 'Invalid message' });
    return;
  }

  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const history = rawHistory
    .filter(
      (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
        Boolean(m) &&
        typeof m === 'object' &&
        ((m as { role?: string }).role === 'user' || (m as { role?: string }).role === 'assistant') &&
        typeof (m as { content?: string }).content === 'string',
    )
    .slice(-6)
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 400) }));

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
      // Fall through to Gemini if configured.
    }
  }

  if (!reply && hasGemini && geminiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const transcriptContext = history
        .map((m) => `${m.role === 'user' ? 'User' : 'Jiya'}: ${m.content}`)
        .join('\n');
      const prompt = transcriptContext
        ? `${SYSTEM_PROMPT}\n\nRecent conversation:\n${transcriptContext}\nUser: ${message}\nJiya:`
        : `${SYSTEM_PROMPT}\n\nUser: ${message}\nJiya:`;
      const interaction = await ai.interactions.create({
        model: GEMINI_CHAT_MODEL,
        input: prompt,
      });
      reply = (interaction as unknown as { output_text?: string }).output_text?.trim();
    } catch {
      // Handled below.
    }
  }

  if (!reply) {
    res.status(502).json({ error: 'AI chat request failed' });
    return;
  }

  res.status(200).json({
    reply,
    section: detectSection(message),
    farewell: /\b(bye|goodbye|see you|see ya|stop ai|go to sleep)\b/i.test(message),
  });
}
