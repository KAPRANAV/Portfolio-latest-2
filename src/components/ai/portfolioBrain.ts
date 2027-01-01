import { EDUCATION, EXPERIENCE, PROFILE, PROJECTS, SKILLS } from '../../data/portfolio';

export interface PortfolioAIReply {
  speech: string;
  audioUrl?: string;
  animation: string;
  section?: string;
  farewell?: boolean;
}

export const GREETING_SPEECH = {
  en: `Hi! I'm Jiya, ${PROFILE.name}'s AI assistant. Ask me anything about him, his projects, or any question you have.`,
  audioUrl: '/voice/greeting.ogg',
};

export function answerPortfolioQuery(raw: string): PortfolioAIReply {
  const q = raw.toLowerCase().trim();

  if (/\b(bye|goodbye|see you|see ya|stop ai|go to sleep|sleep|close)\b/.test(q)) {
    return {
      speech: 'Okay, bye! Click the AI button whenever you need me again.',
      audioUrl: '/voice/bye.ogg',
      animation: 'Custom_Wave',
      farewell: true,
    };
  }

  if (/\b(cute|pretty|adorable|kawaii|sweet|gorgeous|love you|like you|shy|blush)\b/.test(q)) {
    return {
      speech: "Aww, thank you so much! That's really sweet of you.",
      audioUrl: '/voice/cute.ogg',
      animation: 'Custom_Shy',
    };
  }

  if (/\b(dance|groove|party|music|boogie|vibe)\b/.test(q)) {
    return {
      speech: "Sure, here's a quick dance!",
      audioUrl: '/voice/dance.ogg',
      animation: 'All_Night_Dance',
    };
  }

  if (/\b(pose|selfie|photo|picture|idol)\b/.test(q)) {
    return {
      speech: 'Here you go!',
      audioUrl: '/voice/pose.ogg',
      animation: 'Custom_Shy',
    };
  }

  if (/\b(yay|happy|cheer|excited|jump|bounce|woohoo)\b/.test(q)) {
    return {
      speech: 'I love that energy!',
      audioUrl: '/voice/happy.ogg',
      animation: 'Custom_Bounce',
    };
  }

  // Name / Identity
  if (/\b(who are you|your name|jiya)\b/.test(q)) {
    return {
      speech: `I'm Jiya, ${PROFILE.name}'s AI assistant. I can tell you about his work or help answer any question you ask.`,
      audioUrl: '/voice/who_are_you.ogg',
      animation: 'Custom_Wave',
    };
  }

  // Greetings
  if (/\b(hi|hello|hey|good morning|good afternoon|good evening|wave)\b/.test(q)) {
    return {
      speech: 'Hey there! Nice to meet you. What would you like to talk about?',
      audioUrl: '/voice/hello.ogg',
      animation: 'Custom_Wave',
    };
  }

  if (/study\s*ai/.test(q)) {
    const p = PROJECTS[0];
    return {
      speech: `${p.title} is an AI study platform built with React, Node, Express, MongoDB, and Groq Llama 3.1. It turns uploaded PDFs into notes, quizzes, and flashcards.`,
      audioUrl: '/voice/study_ai.ogg',
      animation: 'Agree_Gesture',
      section: 'work',
    };
  }
  if (/\brag\b|chroma/.test(q)) {
    const p = PROJECTS[1];
    return {
      speech: `${p.title} is a Python PDF question-answering system using ChromaDB, Sentence Transformers, Streamlit, and Groq LLM with smart caching.`,
      audioUrl: '/voice/rag.ogg',
      animation: 'Agree_Gesture',
      section: 'work',
    };
  }
  if (/room portfolio|virtual desktop|bedroom/.test(q)) {
    const p = PROJECTS[2];
    return {
      speech: `${p.title} is a first-person Three.js 3D bedroom with a Windows 95 virtual desktop, mini games, a Japanese village, and procedural Web Audio.`,
      audioUrl: '/voice/room_portfolio.ogg',
      animation: 'Agree_Gesture',
      section: 'work',
    };
  }
  if (/world portfolio|open[- ]world|iron man|4x4/.test(q)) {
    const p = PROJECTS[3];
    return {
      speech: `${p.title} is an open-world 3D portfolio featuring a forest valley, Rapier physics off-roader, Iron Man flight mode, and dynamic weather.`,
      audioUrl: '/voice/world_portfolio.ogg',
      animation: 'Agree_Gesture',
      section: 'work',
    };
  }

  if (/\b(project|projects|work|portfolio|built|make|made)\b/.test(q)) {
    return {
      speech: `${PROFILE.name} has built four standout projects: StudyAI, a RAG PDF assistant, a 3D Room Portfolio, and an Open-World 3D Portfolio. Ask me about any of them.`,
      audioUrl: '/voice/projects.ogg',
      animation: 'Agree_Gesture',
      section: 'work',
    };
  }

  if (/\b(skill|skills|stack|tech|technology|language|languages|know|framework)\b/.test(q)) {
    const top = SKILLS.slice(0, 3).flatMap((g) => g.items.slice(0, 2)).join(', ');
    return {
      speech: `${PROFILE.name} works with ${top}, Tailwind CSS, Groq LLM, ChromaDB, and Three.js for interactive 3D web experiences.`,
      audioUrl: '/voice/skills.ogg',
      animation: 'Agree_Gesture',
      section: 'skills',
    };
  }

  // --- Specific resume fields (answer ONLY the exact requested detail) ---
  if (/\b(phone|mobile|cell|number|call|whatsapp|telephone)\b/.test(q)) {
    return {
      speech: 'His phone number is plus nine one, seven nine zero seven four eight two three eight one.',
      audioUrl: '/voice/phone.ogg',
      animation: 'Agree_Gesture',
      section: 'contact',
    };
  }

  if (/\b(email|e-mail|mail|gmail)\b/.test(q)) {
    return {
      speech: `His email address is ${PROFILE.email}.`,
      audioUrl: '/voice/email.ogg',
      animation: 'Agree_Gesture',
      section: 'contact',
    };
  }

  if (/\b(github|git hub|repo|repositories)\b/.test(q)) {
    return {
      speech: 'His GitHub profile is github.com/KAPRANAV.',
      audioUrl: '/voice/github.ogg',
      animation: 'Agree_Gesture',
      section: 'contact',
    };
  }

  if (/\b(linkedin|linked in)\b/.test(q)) {
    return {
      speech: 'His LinkedIn profile is linked right in the contact section.',
      audioUrl: '/voice/linkedin.ogg',
      animation: 'Agree_Gesture',
      section: 'contact',
    };
  }

  if (/\b(resume|cv|download)\b/.test(q)) {
    return {
      speech: 'You can download his resume using the Download Resume button on the page.',
      audioUrl: '/voice/resume.ogg',
      animation: 'Agree_Gesture',
    };
  }

  if (/\b(cgpa|gpa|grade|grades|score|marks|percentage)\b/.test(q)) {
    return {
      speech: `His CGPA is ${EDUCATION.cgpa}.`,
      audioUrl: '/voice/cgpa.ogg',
      animation: 'Agree_Gesture',
      section: 'skills',
    };
  }

  if (/\b(college|school|institute|polytechnic|university|campus)\b/.test(q)) {
    return {
      speech: `He studied at ${EDUCATION.school} in ${EDUCATION.location}, Kerala, India.`,
      audioUrl: '/voice/college.ogg',
      animation: 'Agree_Gesture',
      section: 'skills',
    };
  }

  if (/\b(when.*(?:graduate|study|finish|pass|complete)|batch|graduation|years?\b.*(?:college|diploma|education)|education.*period)\b/.test(q)) {
    return {
      speech: 'He completed his Diploma in Computer Engineering from 2023 to 2025.',
      audioUrl: '/voice/grad_year.ogg',
      animation: 'Agree_Gesture',
      section: 'skills',
    };
  }

  if (/\b(degree|diploma|qualification|course|major|branch)\b/.test(q)) {
    return {
      speech: `He holds a ${EDUCATION.degree}.`,
      audioUrl: '/voice/degree.ogg',
      animation: 'Agree_Gesture',
      section: 'skills',
    };
  }

  if (/\b(certif|certificate|certificates|certification|certifications|django|ipcs)\b/.test(q)) {
    return {
      speech:
        'He has two certifications: Web Development using Python Django from IPCS Global, and a Front-End Development Internship Certification from White Track Technologies.',
      audioUrl: '/voice/certifications.ogg',
      animation: 'Agree_Gesture',
      section: 'skills',
    };
  }

  if (/\b(location|where.*from|where.*live|city|state|country|address|place)\b/.test(q)) {
    return {
      speech: `He is from ${PROFILE.location}, India.`,
      audioUrl: '/voice/location.ogg',
      animation: 'Agree_Gesture',
      section: 'about',
    };
  }

  if (/\b(role|title|designation|profession|what does he do)\b/.test(q)) {
    return {
      speech: `He is a ${PROFILE.role}.`,
      audioUrl: '/voice/role.ogg',
      animation: 'Agree_Gesture',
      section: 'about',
    };
  }

  if (/\b(luminar|mern.*intern)\b/.test(q)) {
    return {
      speech:
        'At Luminar Technolab in Trivandrum, he was a MERN Stack Web Development Intern from July 2025 to February 2026.',
      audioUrl: '/voice/luminar.ogg',
      animation: 'Agree_Gesture',
      section: 'experience',
    };
  }

  if (/\b(white\s*track|frontend.*intern)\b/.test(q)) {
    return {
      speech:
        'At White Track Technologies, he was a Frontend Development Intern in November 2024, focusing on HTML5, CSS3, and Bootstrap.',
      audioUrl: '/voice/whitetrack.ogg',
      animation: 'Agree_Gesture',
      section: 'experience',
    };
  }

  if (/\b(database|databases|mongo|mongodb)\b/.test(q)) {
    return {
      speech: 'He uses MongoDB for application databases, and ChromaDB for vector storage.',
      audioUrl: '/voice/database.ogg',
      animation: 'Agree_Gesture',
      section: 'skills',
    };
  }

  if (/\b(backend|back-end|server)\b/.test(q)) {
    return {
      speech: 'His backend skills are Node.js and Express.js.',
      audioUrl: '/voice/backend.ogg',
      animation: 'Agree_Gesture',
      section: 'skills',
    };
  }

  if (/\b(frontend|front-end|ui)\b/.test(q)) {
    return {
      speech: 'His frontend skills include React.js, Tailwind CSS, HTML5, CSS3, Bootstrap, and Three.js.',
      audioUrl: '/voice/frontend.ogg',
      animation: 'Agree_Gesture',
      section: 'skills',
    };
  }

  if (/\b(tools?|platforms?|editor|vs\s*code|figma|claude|antigravity)\b/.test(q)) {
    return {
      speech: 'His tools and platforms are Git, GitHub, VS Code, Figma, Claude, and Google Antigravity.',
      audioUrl: '/voice/tools.ogg',
      animation: 'Agree_Gesture',
      section: 'skills',
    };
  }

  if (/\b(programming language|programming languages|coding language|languages)\b/.test(q)) {
    return {
      speech: 'His resume lists JavaScript, and his portfolio also includes TypeScript and Python.',
      audioUrl: '/voice/languages.ogg',
      animation: 'Agree_Gesture',
      section: 'skills',
    };
  }

  if (/\b(summary|objective|profile summary)\b/.test(q)) {
    return {
      speech: PROFILE.summary,
      audioUrl: '/voice/summary.ogg',
      animation: 'Agree_Gesture',
      section: 'about',
    };
  }

  if (/\b(experience|intern|internship|job|work history|company)\b/.test(q)) {
    const latest = EXPERIENCE[0];
    return {
      speech: `He completed a MERN Stack internship at ${latest.company} and a Frontend internship at ${EXPERIENCE[1].company}.`,
      audioUrl: '/voice/experience.ogg',
      animation: 'Agree_Gesture',
      section: 'experience',
    };
  }

  if (/\b(education|college|study|studied|degree|diploma|cgpa|school)\b/.test(q)) {
    return {
      speech: `${PROFILE.name} earned a ${EDUCATION.degree} from ${EDUCATION.school} with a CGPA of ${EDUCATION.cgpa}.`,
      audioUrl: '/voice/education.ogg',
      animation: 'Agree_Gesture',
      section: 'skills',
    };
  }

  if (/\b(contact|reach|hire)\b/.test(q)) {
    return {
      speech: `You can reach ${PROFILE.name} at ${PROFILE.email}, or check his contact section for GitHub, LinkedIn, and his resume.`,
      audioUrl: '/voice/contact.ogg',
      animation: 'Agree_Gesture',
      section: 'contact',
    };
  }

  if (/\b(who is|about|pranav|owner|developer)\b/.test(q)) {
    return {
      speech: `${PROFILE.name} is a ${PROFILE.role} from ${PROFILE.location}. He builds full-stack MERN apps, Python AI tools, and interactive 3D web experiences.`,
      audioUrl: '/voice/about.ogg',
      animation: 'Agree_Gesture',
      section: 'about',
    };
  }

  if (/\b(thank|thanks|awesome|cool|great|nice)\b/.test(q)) {
    return {
      speech: "You're welcome! Let me know if there's anything else I can help with.",
      audioUrl: '/voice/thanks.ogg',
      animation: 'Agree_Gesture',
    };
  }

  return {
    speech: `I can tell you about ${PROFILE.name}'s projects, skills, experience, education, or contact info. Feel free to ask me anything else too.`,
    audioUrl: '/voice/fallback.ogg',
    animation: 'Agree_Gesture',
  };
}
