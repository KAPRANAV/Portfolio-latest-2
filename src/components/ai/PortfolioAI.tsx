import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Mic, MicOff, Square, Volume2, VolumeX } from 'lucide-react';
import { toast } from 'sonner';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildPortfolioAIClips } from './animations';
import { createHologramMaterial, type HologramHandle } from './hologramMaterial';
import { getCharacterInstance, preloadCharacterModel } from './modelCache';
import { answerPortfolioQuery, GREETING_SPEECH } from './portfolioBrain';
import { createAIVoice } from './voice';

interface PortfolioAIProps {
  onNavigate?: (sectionId: string) => void;
}

const LOOK_AT_ANIMS = new Set([
  'Custom_Idle',
  'Custom_Wake',
  'Custom_Listen',
  'Custom_Wave',
  'Custom_Bounce',
  'Custom_Shy',
  'Agree_Gesture',
]);

const CALM_ANIMS = new Set([
  'Custom_Idle',
  'Custom_Listen',
  'Agree_Gesture',
]);

// Keep only natural Agree_Gesture + All_Night_Dance (drifts right out of frame).
const ALLOWED_BUILTIN_ANIMS = new Set([
  'Agree_Gesture',
  'All_Night_Dance',
]);

// Always-active natural humanoid actions (removed lecturing, stone-throw pose, bow, fly, standing dances).
const LIVELY_ACTIONS: Array<{ id: string; durationMs: number }> = [
  { id: 'Custom_Wave', durationMs: 2600 },
  { id: 'Custom_Bounce', durationMs: 2900 },
  { id: 'Custom_Shy', durationMs: 3400 },
  { id: 'Agree_Gesture', durationMs: 4200 },
  { id: 'All_Night_Dance', durationMs: 7600 },
];

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function splitCaptionChunks(text: string, maxChars = 34): string[] {
  const clean = text.trim();
  if (clean.length <= maxChars) return [clean];
  const parts = clean.split(/(?<=[.!?])\s+|(?<=,)\s+/).filter(Boolean);
  const chunks: string[] = [];
  let buf = '';
  for (const part of parts) {
    if (!buf) {
      buf = part;
    } else if (`${buf} ${part}`.length <= maxChars) {
      buf = `${buf} ${part}`;
    } else {
      chunks.push(buf);
      buf = part;
    }
  }
  if (buf) chunks.push(buf);
  return chunks.flatMap((c) => {
    if (c.length <= maxChars) return [c];
    const words = c.split(/\s+/);
    const out: string[] = [];
    let cur = '';
    for (const w of words) {
      if (!cur) cur = w;
      else if (`${cur} ${w}`.length <= maxChars) cur = `${cur} ${w}`;
      else {
        out.push(cur);
        cur = w;
      }
    }
    if (cur) out.push(cur);
    return out;
  });
}

// Start fetching /character.glb immediately when this lazy chunk loads.
void preloadCharacterModel();

export function PortfolioAI({ onNavigate }: PortfolioAIProps) {
  const [active, setActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [heardText, setHeardText] = useState('');
  const [captionText, setCaptionText] = useState('');
  const [speakingUI, setSpeakingUI] = useState(false);
  const [thinkingUI, setThinkingUI] = useState(false);
  const captionClearRef = useRef<number | null>(null);
  const captionChunkTimersRef = useRef<number[]>([]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(false);
  const mutedRef = useRef(false);
  const micEnabledRef = useRef(false);
  const navRef = useRef(onNavigate);

  const openFnRef = useRef<(() => void) | null>(null);
  const exitFnRef = useRef<(() => void) | null>(null);
  const toggleMicFnRef = useRef<(() => void) | null>(null);
  const cuteClickRef = useRef<(() => void) | null>(null);
  const voiceRef = useRef<ReturnType<typeof createAIVoice> | null>(null);

  useEffect(() => {
    navRef.current = onNavigate;
  }, [onNavigate]);

  useEffect(() => {
    mutedRef.current = muted;
    voiceRef.current?.setMuted(muted);
  }, [muted]);

  // Persistent warm WebGL runtime: pre-compiles shaders & model once for instant opening.
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = stageRef.current;
    if (!canvas || !container) return;

    const voice = createAIVoice();
    voice.setMuted(mutedRef.current);
    voice.preload(GREETING_SPEECH.audioUrl);
    voiceRef.current = voice;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio || 1, 2.0), 2.5));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envTarget = pmrem.fromScene(envScene, 0.04);
    scene.environment = envTarget.texture;
    envScene.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 20);
    camera.position.set(0.04, 1.0, 3.68);
    camera.lookAt(0, 0.92, 0);

    // Bright electric sky-blue / cyan studio lighting (restrained glaze via material).
    const hemi = new THREE.HemisphereLight('#f0faff', '#1e4268', 1.25);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#f2faff', 2.65);
    key.position.set(2.2, 4.2, 3.8);
    scene.add(key);

    const fill = new THREE.DirectionalLight('#8ee8ff', 1.45);
    fill.position.set(-3.2, 2.0, 2.6);
    scene.add(fill);

    const rim = new THREE.DirectionalLight('#6ce4ff', 2.95);
    rim.position.set(-1.5, 3.0, -3.4);
    scene.add(rim);

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    let disposed = false;
    let modelReady = false;
    let wakeStarted = false;
    let isExiting = false;
    let isRunningLoop = false;
    let discProgress = 0;
    let holoProgress = 0;
    const DISC_DURATION = 0.42;
    const ENTRY_DURATION = 0.92;
    const EXIT_DURATION = 0.68;

    // Standalone instant emitter disc so clicking AI shows a circular hologram animation immediately
    // even while character.glb finishes downloading/compiling.
    const introDiscUniforms = {
      uTime: { value: 0 },
      uProgress: { value: 0 },
    };
    const introDiscGeo = new THREE.PlaneGeometry(1.58, 1.58);
    const introDiscMat = new THREE.ShaderMaterial({
      uniforms: introDiscUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uProgress;
        varying vec2 vUv;
        void main() {
          float r = length(vUv);
          float a = atan(vUv.y, vUv.x);
          float sweep = smoothstep(uProgress * 1.08, uProgress * 0.65, r);
          float outerR = mix(0.06, 0.74, uProgress);
          float outer = smoothstep(0.036, 0.0, abs(r - outerR));
          float spinArc = smoothstep(0.025, 0.0, abs(r - outerR * 0.78)) * smoothstep(0.25, 0.95, sin(a * 3.0 - uTime * 4.5));
          float inner = smoothstep(0.020, 0.0, abs(r - outerR * 0.52)) * (0.55 + 0.45 * sin(a * 6.0 + uTime * 2.2));
          float core = smoothstep(outerR * 0.95, 0.0, r) * 0.34;
          float alpha = (outer * 1.0 + spinArc * 0.85 + inner * 0.6 + core) * sweep * smoothstep(0.0, 0.08, uProgress);
          vec3 col = mix(vec3(0.14, 0.64, 1.0), vec3(0.46, 0.98, 1.0), 0.5 + 0.5 * sin(uTime * 2.2 + r * 4.0));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const introDiscMesh = new THREE.Mesh(introDiscGeo, introDiscMat);
    introDiscMesh.rotation.x = -Math.PI / 2;
    introDiscMesh.position.y = 0.006;
    scene.add(introDiscMesh);

    let modelRoot: THREE.Object3D | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    let hipsBone: THREE.Bone | null = null;
    let spineBone: THREE.Bone | null = null;
    let spine2Bone: THREE.Bone | null = null;
    let headBone: THREE.Bone | null = null;
    let savedHipsQ: THREE.Quaternion | null = null;
    let savedSpineQ: THREE.Quaternion | null = null;
    let savedSpine2Q: THREE.Quaternion | null = null;
    let savedHeadQ: THREE.Quaternion | null = null;
    const holoHandles: HologramHandle[] = [];
    const actions = new Map<string, THREE.AnimationAction>();
    let currentAction: THREE.AnimationAction | null = null;
    let currentAnimId = 'Custom_Idle';
    let isSpeaking = false;
    let isThinking = false;
    let activeTurnAbort: AbortController | null = null;
    let actionReturnTimer: number | null = null;
    let preloadNeuralTimer: number | null = null;
    let lastActionIdx = -1;
    let rafId = 0;
    const chatHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];

    const clock = new THREE.Clock();
    const pointerTarget = { x: 0, y: 0 };
    let headYaw = 0;
    let headPitch = 0;
    const scratchEuler = new THREE.Euler();
    const scratchQuat = new THREE.Quaternion();

    // Full-viewport gaze direction relative to Jiya's head center (always fresh even before opening).
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const headScreenX = rect.width ? rect.left + rect.width * 0.5 : window.innerWidth - 76;
      const headScreenY = rect.height ? rect.top + rect.height * 0.42 : window.innerHeight - 98;
      const nx = (e.clientX - headScreenX) / Math.max(window.innerWidth * 0.62, 320);
      const ny = (e.clientY - headScreenY) / Math.max(window.innerHeight * 0.55, 260);
      pointerTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const restoreProceduralBones = () => {
      if (hipsBone && savedHipsQ) {
        hipsBone.quaternion.copy(savedHipsQ);
        savedHipsQ = null;
      }
      if (spineBone && savedSpineQ) {
        spineBone.quaternion.copy(savedSpineQ);
        savedSpineQ = null;
      }
      if (spine2Bone && savedSpine2Q) {
        spine2Bone.quaternion.copy(savedSpine2Q);
        savedSpine2Q = null;
      }
      if (headBone && savedHeadQ) {
        headBone.quaternion.copy(savedHeadQ);
        savedHeadQ = null;
      }
    };

    const clearCaptionTimers = () => {
      if (captionClearRef.current !== null) {
        window.clearTimeout(captionClearRef.current);
        captionClearRef.current = null;
      }
      for (const id of captionChunkTimersRef.current) window.clearTimeout(id);
      captionChunkTimersRef.current = [];
    };

    const showCaption = (text: string) => {
      clearCaptionTimers();
      const chunks = splitCaptionChunks(text);
      setCaptionText(chunks[0] ?? '');
      if (chunks.length <= 1) return;
      let elapsed = 0;
      for (let i = 1; i < chunks.length; i++) {
        elapsed += Math.max(1500, Math.round(chunks[i - 1].length * 58));
        const nextChunk = chunks[i];
        const tid = window.setTimeout(() => {
          if (!disposed) setCaptionText(nextChunk);
        }, elapsed);
        captionChunkTimersRef.current.push(tid);
      }
    };

    const scheduleCaptionClear = (delayMs = 2200) => {
      clearCaptionTimers();
      captionClearRef.current = window.setTimeout(() => {
        captionClearRef.current = null;
        if (!disposed) setCaptionText('');
      }, delayMs);
    };

    const clearAutoTimers = () => {
      if (actionReturnTimer !== null) {
        window.clearTimeout(actionReturnTimer);
        actionReturnTimer = null;
      }
      if (preloadNeuralTimer !== null) {
        window.clearTimeout(preloadNeuralTimer);
        preloadNeuralTimer = null;
      }
      clearCaptionTimers();
    };

    const playAnim = (id: string, fadeSec = 0.28) => {
      const next = actions.get(id);
      if (!mixer || !next) return;
      currentAnimId = id;
      if (currentAction && currentAction !== next) {
        currentAction.fadeOut(fadeSec);
      }
      next.reset().setEffectiveWeight(1).fadeIn(fadeSec).play();
      currentAction = next;
    };

    const performRandomLivelyAction = () => {
      if (disposed || isExiting || !mixer || isSpeaking || !activeRef.current || holoProgress < 0.8) return;
      let nextIdx = Math.floor(Math.random() * LIVELY_ACTIONS.length);
      if (nextIdx === lastActionIdx && LIVELY_ACTIONS.length > 1) {
        nextIdx = (nextIdx + 1) % LIVELY_ACTIONS.length;
      }
      lastActionIdx = nextIdx;
      const pick = LIVELY_ACTIONS[nextIdx];
      if (!actions.has(pick.id)) return;

      if (actionReturnTimer !== null) {
        window.clearTimeout(actionReturnTimer);
        actionReturnTimer = null;
      }
      playAnim(pick.id, 0.28);
      actionReturnTimer = window.setTimeout(() => {
        actionReturnTimer = null;
        if (!disposed && !isExiting && !isSpeaking && activeRef.current) {
          playAnim(micEnabledRef.current ? 'Custom_Listen' : 'Custom_Idle', 0.36);
        }
      }, pick.durationMs);
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      isRunningLoop = false;
    };

    const animate = () => {
      if (disposed || !isRunningLoop) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);

      if (!isExiting) {
        if (discProgress < 1) {
          discProgress = Math.min(1, discProgress + delta / DISC_DURATION);
        } else if (modelReady) {
          if (!wakeStarted) {
            wakeStarted = true;
            startModelGreeting();
          }
          if (holoProgress < 1) {
            holoProgress = Math.min(1, holoProgress + delta / ENTRY_DURATION);
          }
        }
      } else {
        if (holoProgress > 0) {
          holoProgress = Math.max(0, holoProgress - delta / EXIT_DURATION);
        } else {
          discProgress = Math.max(0, discProgress - delta / (DISC_DURATION * 0.85));
          if (discProgress <= 0.001) {
            stopLoop();
            isExiting = false;
            wakeStarted = false;
            activeRef.current = false;
            setExiting(false);
            setActive(false);
            return;
          }
        }
      }

      // Restore mixer bones BEFORE update so layered humanoid life never accumulates or twists!
      restoreProceduralBones();

      if (mixer) {
        mixer.update(delta);
      }

      const elapsed = clock.elapsedTime;
      const easedDisc = isExiting ? discProgress * discProgress : easeOutCubic(discProgress);
      const easedProgress = isExiting ? holoProgress * holoProgress : easeOutCubic(holoProgress);
      introDiscUniforms.uTime.value = elapsed;
      introDiscUniforms.uProgress.value = easedDisc;
      introDiscMesh.visible = easedDisc > 0.002 && easedProgress < 0.99;
      for (const h of holoHandles) {
        h.update(elapsed, easedProgress, 1);
      }

      // Smooth damped pointer gaze immediately from frame 1 (chest leads subtly, head tracks cleanly).
      const canLook = !isExiting && LOOK_AT_ANIMS.has(currentAnimId);
      const wantYaw = canLook ? THREE.MathUtils.clamp(pointerTarget.x * 0.56, -0.56, 0.42) : 0;
      const wantPitch = canLook ? THREE.MathUtils.clamp(pointerTarget.y * 0.3, -0.28, 0.24) : 0;
      headYaw = THREE.MathUtils.damp(headYaw, wantYaw, 8.5, delta);
      headPitch = THREE.MathUtils.damp(headPitch, wantPitch, 8.5, delta);

      // Continuous gentle left-right body sway + breathing on calm states.
      if (!isExiting && CALM_ANIMS.has(currentAnimId)) {
        const sway = Math.sin(elapsed * 1.45) * 0.03;
        if (hipsBone) {
          savedHipsQ = hipsBone.quaternion.clone();
          scratchEuler.set(0, Math.sin(elapsed * 0.72) * 0.03 + headYaw * 0.14, sway, 'YXZ');
          scratchQuat.setFromEuler(scratchEuler);
          hipsBone.quaternion.multiply(scratchQuat);
        }
        if (spineBone) {
          savedSpineQ = spineBone.quaternion.clone();
          scratchEuler.set(Math.sin(elapsed * 1.7) * 0.01, headYaw * 0.16, sway * 0.45, 'YXZ');
          scratchQuat.setFromEuler(scratchEuler);
          spineBone.quaternion.multiply(scratchQuat);
        }
        if (spine2Bone) {
          savedSpine2Q = spine2Bone.quaternion.clone();
          const breathe = Math.sin(elapsed * 1.7) * 0.022;
          scratchEuler.set(breathe + headPitch * 0.2, headYaw * 0.24, -sway * 0.55, 'YXZ');
          scratchQuat.setFromEuler(scratchEuler);
          spine2Bone.quaternion.multiply(scratchQuat);
        }
      }

      if (headBone && canLook) {
        savedHeadQ = headBone.quaternion.clone();
        const microNod = Math.sin(elapsed * 1.35) * 0.01;
        scratchEuler.set(headPitch * 0.8 + microNod, headYaw * 0.58, 0, 'YXZ');
        scratchQuat.setFromEuler(scratchEuler);
        headBone.quaternion.multiply(scratchQuat);
      }

      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (isRunningLoop || disposed || document.hidden) return;
      isRunningLoop = true;
      clock.getDelta();
      rafId = window.requestAnimationFrame(animate);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else if (activeRef.current && !disposed) {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const cancelActiveTurn = () => {
      if (activeTurnAbort) {
        activeTurnAbort.abort();
        activeTurnAbort = null;
      }
      voice.stopSpeaking();
      clearAutoTimers();
      isThinking = false;
      isSpeaking = false;
      setThinkingUI(false);
      setSpeakingUI(false);
      setCaptionText('');
    };

    const respondToTranscript = async (transcript: string) => {
      if (disposed || isExiting || !activeRef.current) return;

      cancelActiveTurn();
      // Keep the user's exact spoken transcript visible in the bubble until Jiya starts speaking!
      setHeardText(transcript);
      isThinking = true;
      setThinkingUI(true);

      const turnAbort = new AbortController();
      activeTurnAbort = turnAbort;

      let speechText: string;
      let audioUrl: string | undefined;
      let animation = 'Agree_Gesture';
      let section: string | undefined;
      let farewell = false;

      // Use instant pre-rendered Kokoro voice clips for known portfolio/greeting intents
      // so Jiya keeps her exact original voice at 0 ms on both localhost and Vercel.
      const localMatch = answerPortfolioQuery(transcript);
      const isSimpleLocalIntent =
        Boolean(localMatch.audioUrl) &&
        localMatch.audioUrl !== '/voice/fallback.ogg' &&
        transcript.split(/\s+/).length <= 12 &&
        !/\b(and also|explain|why|how does)\b/i.test(transcript);
      if (isSimpleLocalIntent) {
        speechText = localMatch.speech;
        audioUrl = localMatch.audioUrl;
        animation = localMatch.animation;
        section = localMatch.section;
        farewell = Boolean(localMatch.farewell);
      } else {
        // Dynamic/outside-portfolio and single-fact resume questions use Groq/Grok AI with a hard timeout.
        const timeoutId = window.setTimeout(() => turnAbort.abort(), 18000);
        try {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: transcript, history: chatHistory.slice(-6) }),
            signal: turnAbort.signal,
          });
          if (!res.ok) throw new Error('AI unavailable');
          const data = (await res.json()) as {
            reply?: string;
            section?: string;
            farewell?: boolean;
          };
          if (!data.reply) throw new Error('Empty reply');
          speechText = data.reply;
          section = data.section;
          farewell = Boolean(data.farewell);
          animation = farewell ? 'Custom_Wave' : 'Agree_Gesture';
        } catch {
          if (activeTurnAbort !== turnAbort) return;
          speechText = localMatch.speech;
          audioUrl = localMatch.audioUrl;
          animation = localMatch.animation;
          section = localMatch.section;
          farewell = Boolean(localMatch.farewell);
        } finally {
          window.clearTimeout(timeoutId);
        }
      }

      if (disposed || isExiting || !activeRef.current || activeTurnAbort !== turnAbort) {
        if (activeTurnAbort === turnAbort) {
          activeTurnAbort = null;
          isThinking = false;
          setThinkingUI(false);
        }
        return;
      }

      activeTurnAbort = null;
      chatHistory.push({ role: 'user', content: transcript });
      chatHistory.push({ role: 'assistant', content: speechText });
      if (chatHistory.length > 12) chatHistory.splice(0, chatHistory.length - 12);

      if (section && navRef.current) {
        navRef.current(section);
      }

      // Display the caption at the exact moment Jiya's voice starts playing.
      voice.speak(
        { en: speechText, audioUrl },
        {
          onStart: () => {
            if (disposed || isExiting) return;
            isThinking = false;
            setThinkingUI(false);
            setHeardText('');
            isSpeaking = true;
            setSpeakingUI(true);
            showCaption(speechText);
            playAnim(animation, 0.24);
          },
          onEnd: () => {
            if (disposed || isExiting) return;
            isThinking = false;
            setThinkingUI(false);
            isSpeaking = false;
            setSpeakingUI(false);
            if (farewell) {
              setCaptionText('');
              exitFnRef.current?.();
            } else if (micEnabledRef.current) {
              scheduleCaptionClear(2000);
              playAnim('Custom_Listen', 0.3);
            } else {
              scheduleCaptionClear(2600);
              playAnim('Custom_Idle', 0.32);
            }
          },
        },
      );
    };

    const beginListening = (isManualRetry = false) => {
      if (disposed || isExiting || !activeRef.current || !micEnabledRef.current) return;
      if (!isSpeaking && !isThinking) playAnim('Custom_Listen', 0.3);
      voice.startListening({
        onTranscript: (transcript) => {
          setHeardText(transcript);
          void respondToTranscript(transcript);
        },
        onListeningState: (listening) => {
          if (!listening) setHeardText('');
          if (disposed || isExiting || isSpeaking || isThinking || actionReturnTimer !== null || !activeRef.current) return;
          playAnim(listening ? 'Custom_Listen' : 'Custom_Idle', 0.3);
        },
        shouldKeepListening: () => micEnabledRef.current && !isExiting && activeRef.current && !disposed,
        isManualRetry,
        onUnavailable: (reason) => {
          if (disposed) return;
          micEnabledRef.current = false;
          setMicOn(false);
          setHeardText('');
          toast.error(reason || 'Microphone unavailable. Check browser mic permissions.');
          if (!isSpeaking && !isThinking && activeRef.current && !isExiting) {
            playAnim('Custom_Idle', 0.3);
          }
        },
        onInterim: (interim) => {
          if (!disposed) setHeardText(interim);
        },
        isSpeakingOrThinking: () => isSpeaking || isThinking,
        onBargeIn: () => {
          if (disposed || isExiting || !activeRef.current) return;
          cancelActiveTurn();
          playAnim('Custom_Listen', 0.16);
        },
      });
    };

    toggleMicFnRef.current = () => {
      if (disposed || isExiting || !activeRef.current) return;
      if (micEnabledRef.current) {
        micEnabledRef.current = false;
        setMicOn(false);
        setHeardText('');
        voice.stopListening();
        if (!isSpeaking && !isThinking) {
          playAnim('Custom_Idle', 0.3);
        }
      } else {
        micEnabledRef.current = true;
        setMicOn(true);
        cancelActiveTurn();
        beginListening(true);
      }
    };

    const startModelGreeting = () => {
      if (disposed || isExiting || !activeRef.current) return;
      headYaw = THREE.MathUtils.clamp(pointerTarget.x * 0.56, -0.56, 0.42);
      headPitch = THREE.MathUtils.clamp(pointerTarget.y * 0.3, -0.28, 0.24);
      isSpeaking = true;
      playAnim('Custom_Wake', 0.06);
      voice.speak(GREETING_SPEECH, {
        onStart: () => {
          if (!disposed && !isExiting) {
            isSpeaking = true;
            setSpeakingUI(true);
            showCaption(GREETING_SPEECH.en);
          }
        },
        onEnd: () => {
          if (disposed || isExiting || !activeRef.current) return;
          isSpeaking = false;
          setSpeakingUI(false);
          scheduleCaptionClear(2400);
          playAnim(micEnabledRef.current ? 'Custom_Listen' : 'Custom_Idle', 0.32);
        },
      });
    };

    const triggerWakeOpen = () => {
      if (disposed) return;
      cancelActiveTurn();
      restoreProceduralBones();
      isExiting = false;
      wakeStarted = false;
      setExiting(false);
      activeRef.current = true;
      micEnabledRef.current = false;
      setMicOn(false);
      // Disc always animates open FIRST (0 -> 1), then model rises in.
      discProgress = 0;
      holoProgress = 0;
      startLoop();
      // Defer Kokoro Web Worker warmup until after the greeting animation settles.
      if (preloadNeuralTimer !== null) window.clearTimeout(preloadNeuralTimer);
      preloadNeuralTimer = window.setTimeout(() => {
        preloadNeuralTimer = null;
        if (!disposed && activeRef.current && !isExiting) {
          voice.preloadNeuralVoice();
        }
      }, 3200);
    };

    openFnRef.current = () => {
      triggerWakeOpen();
    };

    exitFnRef.current = () => {
      if (isExiting || disposed) return;
      isExiting = true;
      micEnabledRef.current = false;
      setMicOn(false);
      setHeardText('');
      cancelActiveTurn();
      voice.stopListening();
      setExiting(true);
      setHovered(false);
      if (!modelReady && discProgress <= 0.001) {
        stopLoop();
        isExiting = false;
        activeRef.current = false;
        setExiting(false);
        setActive(false);
      } else {
        startLoop();
      }
    };

    cuteClickRef.current = performRandomLivelyAction;

    void getCharacterInstance().then(({ scene: clonedScene, animations }) => {
      if (disposed) return;
      modelRoot = clonedScene;

      modelRoot.traverse((obj) => {
        if (obj instanceof THREE.Bone) {
          const cleanName = obj.name.replace(/:/g, '');
          if (cleanName === 'mixamorigHips') hipsBone = obj;
          if (cleanName === 'mixamorigSpine') spineBone = obj;
          if (cleanName === 'mixamorigSpine2') spine2Bone = obj;
          if (cleanName === 'mixamorigHead') headBone = obj;
        }
        if (obj instanceof THREE.Mesh) {
          obj.frustumCulled = false;
          const holo = createHologramMaterial(obj.material, maxAniso);
          obj.material = holo.material;
          holoHandles.push(holo);
          if (holoHandles.length === 1) {
            scene.add(holo.baseGroup);
          }
        }
      });

      scene.add(modelRoot);
      mixer = new THREE.AnimationMixer(modelRoot);

      for (const clip of animations) {
        if (!ALLOWED_BUILTIN_ANIMS.has(clip.name)) continue;
        const action = mixer.clipAction(clip);
        action.setLoop(THREE.LoopRepeat, Infinity);
        actions.set(clip.name, action);
      }

      const customClips = buildPortfolioAIClips(modelRoot);
      for (const clip of customClips) {
        const action = mixer.clipAction(clip);
        if (clip.name === 'Custom_Wake') {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
        } else {
          action.setLoop(THREE.LoopRepeat, Infinity);
        }
        actions.set(clip.name, action);
      }

      for (const h of holoHandles) h.update(0, 1, 1);
      renderer.compile(scene, camera);
      for (const h of holoHandles) h.update(0, 0, 1);

      modelReady = true;
      // If user already clicked AI and the disc is ready, animate() triggers startModelGreeting().
    });

    return () => {
      disposed = true;
      stopLoop();
      restoreProceduralBones();
      openFnRef.current = null;
      exitFnRef.current = null;
      toggleMicFnRef.current = null;
      cuteClickRef.current = null;
      clearAutoTimers();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pointermove', onPointerMove);
      ro.disconnect();
      voice.dispose();
      if (voiceRef.current === voice) voiceRef.current = null;
      mixer?.stopAllAction();
      scene.remove(introDiscMesh);
      introDiscGeo.dispose();
      introDiscMat.dispose();
      for (const h of holoHandles) {
        scene.remove(h.baseGroup);
        h.dispose();
      }
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  const handleStartAI = useCallback(() => {
    setActive(true);
    openFnRef.current?.();
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => !prev);
  }, []);

  return (
    <div className="fixed bottom-4 right-4 z-[70] sm:bottom-5 sm:right-5">
      <div
        ref={stageRef}
        onMouseEnter={() => {
          if (active && !exiting) setHovered(true);
        }}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => {
          if (active && !exiting) setHovered(true);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setHovered(false);
          }
        }}
        className={`relative h-[164px] w-[116px] pt-[34px] sm:h-[184px] sm:w-[132px] sm:pt-[36px] ${
          active ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!active}
      >
        <AnimatePresence>
          {active && !exiting && (captionText || micOn || thinkingUI) && (
            <motion.div
              key="story-bubble"
              initial={{ opacity: 0, x: 8, scale: 0.92 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 8, scale: 0.92 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              style={{
                backgroundColor: '#faf6ee',
                backgroundImage:
                  'radial-gradient(rgba(24,24,27,0.045) 0.55px, transparent 0.55px), radial-gradient(rgba(130,104,70,0.055) 0.65px, transparent 0.65px), linear-gradient(155deg, #fffdf8 0%, #f5efe3 100%)',
                backgroundSize: '6px 6px, 10px 10px, 100% 100%',
                backgroundPosition: '0 0, 3px 4px, 0 0',
                boxShadow: '2.5px 3px 0 #141416',
              }}
              className="pointer-events-none absolute right-[85%] top-[34%] z-20 w-max min-w-[84px] max-w-[124px] rounded-[999px] border-2 border-[#141416] px-4 py-3 text-center text-[10px] font-medium leading-[1.24] text-[#141416] sm:max-w-[136px]"
              aria-live="polite"
            >
              {thinkingUI ? (
                heardText ? (
                  <p className="relative z-[1] flex items-center justify-center gap-1 font-mono text-[9.5px] font-semibold text-[#141416]">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[#0284c7]"
                    />
                    <span className="max-w-[98px] truncate">{heardText}</span>
                  </p>
                ) : (
                  <p className="relative z-[1] flex items-center justify-center gap-1 py-0.5" aria-label="Thinking">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#141416] [animation-delay:-0.2s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#141416] [animation-delay:-0.1s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#141416]" />
                  </p>
                )
              ) : speakingUI || (captionText && !heardText) ? (
                <p className="relative z-[1] font-sans tracking-[-0.01em]">{captionText}</p>
              ) : (
                <p className="relative z-[1] flex items-center justify-center gap-1 font-mono text-[9.5px] font-semibold text-[#141416]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[#0284c7]"
                  />
                  <span className="max-w-[96px] truncate">{heardText || 'Listening…'}</span>
                </p>
              )}
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                className="pointer-events-none absolute -right-[13px] top-1/2 -translate-y-1/2 overflow-visible"
              >
                {/* Solid ink shadow offset matching the bubble's hard comic shadow */}
                <path d="M1 3.5 L15.5 10.5 L1 15.5 Z" fill="#141416" />
                {/* Main cream-white comic paper tail */}
                <path d="M0 2 L14 8 L0 14 Z" fill="#f7f2e7" />
                {/* Ink outer edges only (open on left so it fuses seamlessly into the bubble) */}
                <path
                  d="M0 2 L14 8 L0 14"
                  fill="none"
                  stroke="#141416"
                  strokeWidth="2"
                  strokeLinejoin="miter"
                />
                {/* Cover the bubble's right border segment cleanly inside the tail base */}
                <rect x="-3" y="3.2" width="4.2" height="9.6" fill="#f7f2e7" />
              </svg>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {active && hovered && !exiting && (
            <motion.div
              initial={{ opacity: 0, y: 5, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 5, scale: 0.94 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="pointer-events-auto absolute top-0 right-0 z-10 flex w-max items-center justify-center gap-1"
            >
              <button
                type="button"
                onClick={() => exitFnRef.current?.()}
                className="liquid-glass-menu inline-flex translate-y-0.5 -rotate-[6deg] items-center gap-1 rounded-full px-2 py-1 font-mono text-[9px] font-medium whitespace-nowrap text-[#e6f7ff] transition-colors hover:border-[#6ce4ff]/70"
              >
                <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                Stop AI
              </button>
              <button
                type="button"
                onClick={() => toggleMicFnRef.current?.()}
                aria-pressed={micOn}
                className={`liquid-glass-menu inline-flex -translate-y-1 items-center gap-1 rounded-full px-2 py-1 font-mono text-[9px] font-medium whitespace-nowrap transition-colors hover:border-[#6ce4ff]/70 ${
                  micOn ? 'border-[#38e8ff]/80 text-[#7cf0ff]' : 'text-[#e6f7ff]'
                }`}
              >
                {micOn ? (
                  <Mic className="h-2.5 w-2.5" aria-hidden="true" />
                ) : (
                  <MicOff className="h-2.5 w-2.5" aria-hidden="true" />
                )}
                Mic
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-pressed={muted}
                className={`liquid-glass-menu inline-flex translate-y-0.5 rotate-[6deg] items-center gap-1 rounded-full px-2 py-1 font-mono text-[9px] font-medium whitespace-nowrap transition-colors hover:border-[#6ce4ff]/70 ${
                  muted ? 'border-[#d13822]/70 text-[#ff8b78]' : 'text-[#e6f7ff]'
                }`}
              >
                {muted ? (
                  <VolumeX className="h-2.5 w-2.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-2.5 w-2.5" aria-hidden="true" />
                )}
                Mute AI
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <canvas
          ref={canvasRef}
          onClick={() => cuteClickRef.current?.()}
          aria-label="Jiya 3D AI Assistant"
          className="block h-full w-full cursor-pointer"
        />
      </div>

      {!active && (
        <motion.button
          type="button"
          onClick={handleStartAI}
          initial={{ opacity: 0, scale: 0.9, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="liquid-glass absolute bottom-0 right-0 inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#f4f4f2] transition-colors hover:border-[#6ce4ff]/60 focus-visible:outline-2 focus-visible:outline-[#6ce4ff]"
        >
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#38e8ff]" />
          AI
        </motion.button>
      )}
    </div>
  );
}
