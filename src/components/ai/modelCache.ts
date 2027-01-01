import type * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

let cachedGltf: GLTF | null = null;
let loadPromise: Promise<GLTF> | null = null;
const progressListeners = new Set<(ratio: number) => void>();

/**
 * Starts downloading and parsing /character.glb in the background once
 * so clicking the AI button mounts Jiya nearly instantaneously.
 */
export function preloadCharacterModel(onProgress?: (ratio: number) => void): Promise<GLTF> {
  if (cachedGltf) {
    onProgress?.(1);
    return Promise.resolve(cachedGltf);
  }
  if (onProgress) progressListeners.add(onProgress);
  if (loadPromise) return loadPromise;

  const loader = new GLTFLoader();
  loadPromise = new Promise<GLTF>((resolve, reject) => {
    loader.load(
      '/character.glb',
      (gltf) => {
        cachedGltf = gltf;
        for (const cb of progressListeners) cb(1);
        progressListeners.clear();
        resolve(gltf);
      },
      (event) => {
        if (event.lengthComputable && event.total > 0) {
          const ratio = Math.min(0.99, event.loaded / event.total);
          for (const cb of progressListeners) cb(ratio);
        }
      },
      (err) => {
        loadPromise = null;
        progressListeners.clear();
        reject(err);
      },
    );
  });

  return loadPromise;
}

export async function getCharacterInstance(): Promise<{
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
}> {
  const gltf = await preloadCharacterModel();
  return {
    scene: cloneSkinned(gltf.scene),
    animations: gltf.animations,
  };
}
