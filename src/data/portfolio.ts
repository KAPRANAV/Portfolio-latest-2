export interface ProjectItem {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  highlights: string[];
  stack: string[];
  specs: { label: string; value: string }[];
  repoUrl: string;
  liveUrl?: string;
}

export interface ExperienceRole {
  id: string;
  period: string;
  role: string;
  company: string;
  location: string;
  bullets: string[];
}

export interface SkillGroup {
  area: string;
  items: string[];
}

export const PROFILE = {
  name: 'K A Pranav',
  role: 'Full Stack Developer',
  location: 'Thiruvananthapuram, Kerala',
  email: 'kapranav011@gmail.com',
  github: 'https://github.com/KAPRANAV',
  linkedin: 'https://www.linkedin.com/in/k-a-pranav-4613b7377',
  resumeUrl: '/K-A-Pranav-Resume.pdf',
  summary:
    'Computer Engineering graduate building full-stack web apps with React.js, Node.js, Express.js, and MongoDB, alongside practical AI tools in Python.',
};

export const PROJECTS: ProjectItem[] = [
  {
    id: 'study-ai',
    index: '01',
    title: 'StudyAI',
    subtitle: 'AI-Powered Study Platform',
    highlights: [
      'Converts uploaded PDFs into smart notes, quizzes, flashcards, and summaries.',
      'Integrates Groq Llama 3.1 8B with custom prompt engineering and JSON parsing for structured output.',
      'Secure REST APIs with JWT authentication, MongoDB persistence, PDF text extraction, and progress tracking.',
      'Interactive React.js dashboard for real-time generation and study progress visualization.',
    ],
    stack: ['React.js', 'Node.js', 'Express.js', 'MongoDB', 'Groq LLM API'],
    specs: [
      { label: 'Model', value: 'Groq Llama 3.1 8B' },
      { label: 'Auth', value: 'JWT' },
      { label: 'Database', value: 'MongoDB' },
    ],
    repoUrl: 'https://github.com/KAPRANAV',
    liveUrl: 'https://studyai-six.vercel.app/auth',
  },
  {
    id: 'rag-application',
    index: '02',
    title: 'RAG-Application',
    subtitle: 'PDF Question-Answering System',
    highlights: [
      'Answers questions from uploaded PDF documents using semantic search and LLM responses.',
      'Implements PDF ingestion, text chunking, local embeddings, and persistent vector storage with ChromaDB.',
      'Context-grounded Groq LLM prompts with safeguards against unsupported answers and prompt injection.',
      'Content-hash embedding deduplication and query-response caching to prevent redundant API calls.',
    ],
    stack: ['Python', 'Streamlit', 'ChromaDB', 'Sentence Transformers', 'Groq LLM API'],
    specs: [
      { label: 'Vector DB', value: 'ChromaDB' },
      { label: 'Embeddings', value: 'Sentence Transformers' },
      { label: 'Caching', value: 'Content-hash' },
    ],
    repoUrl: 'https://github.com/KAPRANAV',
  },
  {
    id: '3d-room-portfolio',
    index: '03',
    title: '3D Room Portfolio',
    subtitle: 'Interactive 3D Room & Virtual Desktop',
    highlights: [
      'First-person 3D bedroom with collision detection, interactive props, vinyl turntable player, and procedural Web Audio synthesis.',
      'Windows 95/98-inspired virtual desktop OS with draggable windows, persistent themes, MS-DOS terminal, browser, and 4 mini-games.',
      'Dynamic Japanese village exterior with day/night sky shader and weather states, plus an attached armor lab and 160m combat dome.',
      'Adaptive low/medium/high quality tiers and Draco/Meshopt GLTF loading with automatic retry for client-side WebGL rendering.',
    ],
    stack: ['React 19', 'TypeScript', 'Three.js', 'Tailwind CSS', 'Web Audio API'],
    specs: [
      { label: '3D Engine', value: 'Three.js / WebGL' },
      { label: 'Audio', value: 'Web Audio API' },
      { label: 'Assets', value: 'Draco & Meshopt' },
    ],
    repoUrl: 'https://github.com/KAPRANAV/3D-Room-Portfolio',
    liveUrl: 'https://3d-room-portfolio-black.vercel.app/',
  },
  {
    id: 'open-world-portfolio',
    index: '04',
    title: '3D World Portfolio',
    subtitle: 'Open-World 3D Developer Portfolio',
    highlights: [
      'Procedural forest valley with a river, wooden bridges, animated wildlife, and five interactive portfolio display zones.',
      'Dual exploration modes featuring a Rapier3D physics-driven 4×4 off-roader and an Iron Man flight rig with three camera views.',
      'Topographical world map with click-to-route glowing navigation paths, six sky/weather presets, and a 24-hour time-of-day scrubber.',
      'Self-hosted Draco WASM decoding, concurrent GLB loading queue, procedural Web Audio, and adaptive mobile touch controls.',
    ],
    stack: ['React 19', 'TypeScript', 'Three.js', 'Rapier3D', 'Tailwind CSS'],
    specs: [
      { label: 'Physics', value: 'Rapier3D (WASM)' },
      { label: '3D Engine', value: 'Three.js / WebGL2' },
      { label: 'Modes', value: '4×4 Car & Flight' },
    ],
    repoUrl: 'https://github.com/KAPRANAV/open-world-portfolio',
    liveUrl: 'https://pranav-3d-portfolio.vercel.app/',
  },
];

export const EXPERIENCE: ExperienceRole[] = [
  {
    id: 'luminar',
    period: 'Jul 2025 — Feb 2026',
    role: 'MERN Stack Web Development Intern',
    company: 'Luminar Technolab',
    location: 'Trivandrum',
    bullets: [
      'Hands-on training across MongoDB, Express.js, React.js, and Node.js.',
      'Built frontend interfaces with React.js, JavaScript, HTML, CSS, and Bootstrap.',
      'Developed backend applications and REST APIs using Node.js and Express.js.',
      'Worked with MongoDB for storing and managing application data.',
    ],
  },
  {
    id: 'whitetrack',
    period: 'Nov 2024',
    role: 'Frontend Development Intern',
    company: 'White Track Technologies',
    location: 'Kerala',
    bullets: [
      'Practical frontend development training using HTML5, CSS3, and Bootstrap.',
      'Built user-friendly and visually structured web interfaces.',
    ],
  },
];

export const SKILLS: SkillGroup[] = [
  { area: 'Languages', items: ['JavaScript', 'TypeScript', 'Python'] },
  { area: 'Frontend', items: ['React.js', 'Three.js', 'Tailwind CSS', 'HTML5', 'CSS3', 'Bootstrap'] },
  { area: 'Backend & DB', items: ['Node.js', 'Express.js', 'MongoDB'] },
  { area: 'AI & Search', items: ['Groq LLM API', 'ChromaDB', 'Sentence Transformers', 'Streamlit'] },
  { area: 'Tools', items: ['Git', 'GitHub', 'VS Code', 'Figma', 'Claude', 'Google Antigravity'] },
];

export const EDUCATION = {
  degree: 'Diploma in Computer Engineering',
  school: 'MGM Polytechnic College',
  location: 'Kilimanoor, Trivandrum',
  period: '2023 — 2025',
  cgpa: '7.62 / 10',
};

export const CERTIFICATIONS = [
  { title: 'Web Development using Python Django', issuer: 'IPCS Global' },
  { title: 'Front-End Development Internship Certification', issuer: 'White Track Technologies' },
];
