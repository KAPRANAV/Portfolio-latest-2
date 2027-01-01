import os

# Keep CPU threads balanced to avoid ONNX Runtime thread thrashing on multi-core CPUs.
os.environ.setdefault("OMP_NUM_THREADS", "3")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "3")
os.environ.setdefault("MKL_NUM_THREADS", "3")

import base64
import io
import json
import sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

DEFAULT_MODEL_DIR = r"C:\Users\pranav\.gemini\antigravity\brain\b027ec6d-ff88-4245-be9e-396f0e67be1d\scratch\kokoro"
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DEFAULT_OUT_DIR = os.path.join(PROJECT_ROOT, "public", "voice")

# Pre-rendered clips for instant (0 ms) portfolio replies.
CLIPS = {
    "greeting": "Hi! I'm Jiya, Pranav's AI assistant. Ask me anything about him, his projects, or any question you have.",
    "bye": "Okay, bye! Click the AI button whenever you need me again.",
    "cute": "Aww, thank you so much! That's really sweet of you.",
    "dance": "Sure, here's a quick dance!",
    "pose": "Here you go!",
    "happy": "I love that energy!",
    "who_are_you": "I'm Jiya, Pranav's AI assistant. I can tell you about his work or help answer any question you ask.",
    "hello": "Hey there! Nice to meet you. What would you like to talk about?",
    "study_ai": "StudyAI is an AI study platform built with React, Node, Express, MongoDB, and Groq Llama three point one. It turns uploaded PDFs into notes, quizzes, and flashcards.",
    "rag": "RAG Application is a Python PDF question-answering system using ChromaDB, Sentence Transformers, Streamlit, and Groq LLM with smart caching.",
    "room_portfolio": "Three D Room Portfolio is a first-person Three J S bedroom with a Windows ninety five virtual desktop, mini games, a Japanese village, and procedural Web Audio.",
    "world_portfolio": "Three D World Portfolio is an open-world portfolio featuring a forest valley, Rapier physics off-roader, Iron Man flight mode, and dynamic weather.",
    "projects": "Pranav has built four standout projects: StudyAI, a RAG PDF assistant, a Three D Room Portfolio, and an Open-World Three D Portfolio. Ask me about any of them.",
    "skills": "Pranav works with JavaScript, TypeScript, React, Node, Python, Tailwind CSS, Groq LLM, ChromaDB, and Three J S for interactive three D web experiences.",
    "experience": "He completed a MERN Stack internship at Luminar Technolab and a Frontend internship at White Track Technologies.",
    "education": "Pranav earned a Diploma in Computer Engineering from MGM Polytechnic College with a CGPA of seven point six two out of ten.",
    "contact": "You can reach Pranav at k a pranav zero one one at gmail dot com, or check his contact section for GitHub, LinkedIn, and his resume.",
    "about": "Pranav is a Full Stack Developer from Thiruvananthapuram, Kerala. He builds full-stack MERN apps, Python AI tools, and interactive three D web experiences.",
    "thanks": "You're welcome! Let me know if there's anything else I can help with.",
    "fallback": "I can tell you about Pranav's projects, skills, experience, education, or contact info. Feel free to ask me anything else too.",
    # Specific single-fact resume clips (instant 0 ms Kokoro playback on both localhost & Vercel).
    "phone": "His phone number is plus nine one, seven nine zero seven four eight two three eight one.",
    "email": "His email address is k a pranav zero one one at gmail dot com.",
    "github": "His GitHub profile is github dot com slash K A Pranav.",
    "linkedin": "His LinkedIn profile is linked right in the contact section.",
    "resume": "You can download his resume using the Download Resume button on the page.",
    "cgpa": "His CGPA is seven point six two out of ten.",
    "college": "He studied at MGM Polytechnic College in Kilimanoor, Trivandrum, Kerala, India.",
    "grad_year": "He completed his Diploma in Computer Engineering from 2023 to 2025.",
    "degree": "He holds a Diploma in Computer Engineering.",
    "certifications": "He has two certifications: Web Development using Python Django from IPCS Global, and a Front-End Development Internship Certification from White Track Technologies.",
    "location": "He is from Thiruvananthapuram, Kerala, India.",
    "role": "He is a Full Stack Developer.",
    "luminar": "At Luminar Technolab in Trivandrum, he was a MERN Stack Web Development Intern from July 2025 to February 2026.",
    "whitetrack": "At White Track Technologies, he was a Frontend Development Intern in November 2024, focusing on HTML5, CSS3, and Bootstrap.",
    "database": "He uses MongoDB for application databases, and ChromaDB for vector storage.",
    "backend": "His backend skills are Node J S and Express J S.",
    "frontend": "His frontend skills include React J S, Tailwind CSS, HTML5, CSS3, Bootstrap, and Three J S.",
    "tools": "His tools and platforms are Git, GitHub, VS Code, Figma, Claude, and Google Antigravity.",
    "languages": "His resume lists JavaScript, and his portfolio also includes TypeScript and Python.",
    "summary": "Computer Engineering graduate building full-stack web apps with React J S, Node J S, Express J S, and MongoDB, alongside practical AI tools in Python.",
}


def load_kokoro():
    model_dir = os.environ.get("KOKORO_MODEL_DIR", DEFAULT_MODEL_DIR)
    kokoro = Kokoro(
        os.path.join(model_dir, "kokoro-v1.0.onnx"),
        os.path.join(model_dir, "voices-v1.0.bin"),
    )
    # Balanced studio blend: warm expressive heart + bright bella + airy sky.
    heart = kokoro.get_voice_style("af_heart")
    bella = kokoro.get_voice_style("af_bella")
    sky = kokoro.get_voice_style("af_sky")
    blend = (0.50 * heart + 0.35 * bella + 0.15 * sky).astype(np.float32)
    return kokoro, blend


def master_audio(samples: np.ndarray, sr: int) -> np.ndarray:
    audio = np.asarray(samples, dtype=np.float32).copy()
    if audio.size == 0:
        return audio

    # Remove DC offset.
    audio -= np.mean(audio)

    # Trim dead silence cleanly while preserving a natural breath cushion.
    threshold = 0.008  # ~ -42 dBFS
    active = np.flatnonzero(np.abs(audio) > threshold)
    if active.size > 0:
        lead = int(0.035 * sr)
        tail = int(0.085 * sr)
        start = max(0, int(active[0]) - lead)
        end = min(audio.size, int(active[-1]) + tail)
        audio = audio[start:end]

    # Gentle soft-knee limiting + peak normalization to -1.0 dBFS.
    peak = float(np.max(np.abs(audio)))
    if peak > 1e-6:
        audio = audio / peak * 0.891
    audio = np.tanh(audio * 1.04) / np.tanh(1.04) * 0.891

    # Click-free micro fade-in/fade-out.
    fade_in = min(int(0.010 * sr), audio.size // 4)
    fade_out = min(int(0.030 * sr), audio.size // 4)
    if fade_in > 0:
        audio[:fade_in] *= np.linspace(0.0, 1.0, fade_in, dtype=np.float32)
    if fade_out > 0:
        audio[-fade_out:] *= np.linspace(1.0, 0.0, fade_out, dtype=np.float32)

    return audio


def synth_ogg_bytes(kokoro: Kokoro, voice_blend: np.ndarray, text: str) -> tuple[bytes, float]:
    # Light text normalization for cleaner technical pronunciations.
    clean = (
        text.replace("Three.js", "Three J S")
        .replace("three.js", "Three J S")
        .replace("Node.js", "Node J S")
        .replace("React.js", "React J S")
        .replace("Express.js", "Express J S")
        .replace("—", ", ")
        .strip()
    )
    samples, sr = kokoro.create(clean, voice=voice_blend, speed=1.06, lang="en-us")
    mastered = master_audio(samples, sr)
    buf = io.BytesIO()
    sf.write(buf, mastered, sr, format="OGG", subtype="VORBIS")
    return buf.getvalue(), len(mastered) / sr


def generate_all(kokoro: Kokoro, voice_blend: np.ndarray):
    os.makedirs(DEFAULT_OUT_DIR, exist_ok=True)
    # Remove any orphaned audio files not in CLIPS.
    keep = {f"{k}.ogg" for k in CLIPS}
    for name in os.listdir(DEFAULT_OUT_DIR):
        if name not in keep and name.endswith((".ogg", ".wav")):
            os.remove(os.path.join(DEFAULT_OUT_DIR, name))

    total = 0
    only_missing = "--missing-only" in sys.argv
    for clip_id, text in CLIPS.items():
        out_path = os.path.join(DEFAULT_OUT_DIR, f"{clip_id}.ogg")
        if only_missing and os.path.exists(out_path):
            total += os.path.getsize(out_path)
            continue
        data, dur = synth_ogg_bytes(kokoro, voice_blend, text)
        with open(out_path, "wb") as f:
            f.write(data)
        total += len(data)
        print(f"{clip_id}.ogg: {dur:.2f}s ({len(data)//1024} KB)")
    print(f"DONE: {len(CLIPS)} clips, {total/1024:.1f} KB total")


def serve_worker(kokoro: Kokoro, voice_blend: np.ndarray):
    # Pre-run a tiny utterance so the very first user question hits a hot ONNX graph (~1.2s).
    try:
        synth_ogg_bytes(kokoro, voice_blend, "Hi.")
    except Exception:
        pass
    # Signal readiness to Node parent process with an explicit prefix so stray library logs are ignored.
    sys.stdout.write("__TTS_JSON__:" + json.dumps({"ready": True}) + "\n")
    sys.stdout.flush()

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        req_id = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            text = str(req.get("text", "")).strip()[:500]
            if not text:
                raise ValueError("Empty text")
            data, _ = synth_ogg_bytes(kokoro, voice_blend, text)
            resp = {
                "id": req_id,
                "ok": True,
                "audio": base64.b64encode(data).decode("ascii"),
            }
        except Exception as exc:
            resp = {"id": req_id, "ok": False, "error": str(exc)}
        sys.stdout.write("__TTS_JSON__:" + json.dumps(resp) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    kokoro_inst, blend = load_kokoro()
    if "--worker" in sys.argv:
        serve_worker(kokoro_inst, blend)
    else:
        generate_all(kokoro_inst, blend)
