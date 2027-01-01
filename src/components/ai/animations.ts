import * as THREE from 'three';

export type CustomAnimId =
  | 'Custom_Idle'
  | 'Custom_Wake'
  | 'Custom_Wave'
  | 'Custom_Listen'
  | 'Custom_Shy'
  | 'Custom_Bounce';

type BoneEulerMap = Partial<Record<string, [number, number, number]>>;

interface KeyframeSpec {
  time: number;
  hipsOffset?: [number, number, number];
  rot: BoneEulerMap;
}

interface BoneRestInfo {
  name: string;
  localRestQ: THREE.Quaternion;
  worldRestQ: THREE.Quaternion;
  worldRestQInv: THREE.Quaternion;
  localRestPos: THREE.Vector3;
}

const eulerTmp = new THREE.Euler();
const worldDeltaQ = new THREE.Quaternion();
const localDeltaQ = new THREE.Quaternion();
const finalLocalQ = new THREE.Quaternion();

/**
 * Builds matched custom animations directly on the real Meshy Mixamo rig.
 * Handles GLTFLoader colon sanitization (mixamorig:RightArm -> mixamorigRightArm)
 * and conjugates intuitive character-space rotations (+X left, +Y up, +Z front)
 * into each bone's native local rest frame.
 */
export function buildPortfolioAIClips(root: THREE.Object3D): THREE.AnimationClip[] {
  root.updateMatrixWorld(true);

  const norm = (s: string): string => s.replace(/:/g, '');
  const restMap = new Map<string, BoneRestInfo>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Bone) {
      const worldRestQ = new THREE.Quaternion();
      obj.getWorldQuaternion(worldRestQ);
      const info: BoneRestInfo = {
        name: obj.name,
        localRestQ: obj.quaternion.clone(),
        worldRestQ: worldRestQ.clone(),
        worldRestQInv: worldRestQ.clone().invert(),
        localRestPos: obj.position.clone(),
      };
      restMap.set(obj.name, info);
      restMap.set(norm(obj.name), info);
    }
  });

  const getBone = (name: string): BoneRestInfo | undefined =>
    restMap.get(name) ?? restMap.get(norm(name));

  const makeClip = (
    name: CustomAnimId,
    duration: number,
    frames: KeyframeSpec[],
  ): THREE.AnimationClip => {
    const tracks: THREE.KeyframeTrack[] = [];
    const activeBones = new Set<string>();
    for (const f of frames) {
      Object.keys(f.rot).forEach((b) => {
        if (getBone(b)) activeBones.add(b);
      });
    }

    const times = frames.map((f) => f.time);
    const hips = getBone('mixamorig:Hips');
    if (hips && frames.some((f) => f.hipsOffset)) {
      const posValues: number[] = [];
      for (const f of frames) {
        const [dx, dy, dz] = f.hipsOffset ?? [0, 0, 0];
        posValues.push(
          hips.localRestPos.x + dx,
          hips.localRestPos.y + dy,
          hips.localRestPos.z + dz,
        );
      }
      tracks.push(
        new THREE.VectorKeyframeTrack(`${hips.name}.position`, times, posValues, THREE.InterpolateSmooth),
      );
    }

    for (const key of activeBones) {
      const info = getBone(key)!;
      const qValues: number[] = [];
      for (const f of frames) {
        const [rx, ry, rz] = f.rot[key] ?? [0, 0, 0];
        eulerTmp.set(rx, ry, rz, 'YXZ');
        worldDeltaQ.setFromEuler(eulerTmp);
        localDeltaQ.copy(info.worldRestQInv).multiply(worldDeltaQ).multiply(info.worldRestQ);
        finalLocalQ.copy(info.localRestQ).multiply(localDeltaQ);
        qValues.push(finalLocalQ.x, finalLocalQ.y, finalLocalQ.z, finalLocalQ.w);
      }
      tracks.push(
        new THREE.QuaternionKeyframeTrack(
          `${info.name}.quaternion`,
          times,
          qValues,
          THREE.InterpolateLinear,
        ),
      );
    }

    return new THREE.AnimationClip(name, duration, tracks);
  };

  // Gentle slow left-and-right body sway idle so Jiya always feels cute and alive without erratic moves.
  const idle = makeClip('Custom_Idle', 3.6, [
    {
      time: 0,
      hipsOffset: [-0.022, 0, 0],
      rot: {
        'mixamorig:Hips': [0, 0.045, 0.058],
        'mixamorig:Spine': [0.015, -0.03, -0.035],
        'mixamorig:Spine2': [0.015, -0.02, -0.03],
        'mixamorig:Head': [0.012, 0.035, 0.07],
        'mixamorig:RightArm': [-0.08, 0, 0.36],
        'mixamorig:RightForeArm': [-0.2, 0, 0.06],
        'mixamorig:LeftArm': [-0.1, 0, -0.44],
        'mixamorig:LeftForeArm': [-0.22, 0, -0.06],
      },
    },
    {
      time: 1.8,
      hipsOffset: [0.022, 0.014, 0],
      rot: {
        'mixamorig:Hips': [0, -0.045, -0.058],
        'mixamorig:Spine': [-0.015, 0.03, 0.035],
        'mixamorig:Spine2': [-0.018, 0.02, 0.03],
        'mixamorig:Head': [-0.015, -0.035, -0.07],
        'mixamorig:RightArm': [-0.1, 0, 0.44],
        'mixamorig:RightForeArm': [-0.22, 0, 0.06],
        'mixamorig:LeftArm': [-0.08, 0, -0.36],
        'mixamorig:LeftForeArm': [-0.2, 0, -0.06],
      },
    },
    {
      time: 3.6,
      hipsOffset: [-0.022, 0, 0],
      rot: {
        'mixamorig:Hips': [0, 0.045, 0.058],
        'mixamorig:Spine': [0.015, -0.03, -0.035],
        'mixamorig:Spine2': [0.015, -0.02, -0.03],
        'mixamorig:Head': [0.012, 0.035, 0.07],
        'mixamorig:RightArm': [-0.08, 0, 0.36],
        'mixamorig:RightForeArm': [-0.2, 0, 0.06],
        'mixamorig:LeftArm': [-0.1, 0, -0.44],
        'mixamorig:LeftForeArm': [-0.22, 0, -0.06],
      },
    },
  ]);

  // Wake-up & greeting: gently lifts from cozy bowed rest straight into a cheerful wave!
  const wake = makeClip('Custom_Wake', 3.4, [
    {
      time: 0,
      hipsOffset: [0, -0.08, 0],
      rot: {
        'mixamorig:Hips': [0.1, 0, 0],
        'mixamorig:Spine': [0.16, 0, 0],
        'mixamorig:Spine2': [0.12, 0, 0],
        'mixamorig:Head': [0.22, -0.06, 0.08],
        'mixamorig:RightArm': [-0.22, 0.12, 0.42],
        'mixamorig:RightForeArm': [-0.62, 0.15, 0.15],
        'mixamorig:LeftArm': [-0.22, -0.12, -0.42],
        'mixamorig:LeftForeArm': [-0.62, -0.15, -0.15],
        'mixamorig:RightUpLeg': [-0.14, 0, 0],
        'mixamorig:RightLeg': [0.26, 0, 0],
        'mixamorig:LeftUpLeg': [-0.14, 0, 0],
        'mixamorig:LeftLeg': [0.26, 0, 0],
      },
    },
    {
      time: 0.72,
      hipsOffset: [0, 0.02, 0],
      rot: {
        'mixamorig:Hips': [-0.02, 0, -0.02],
        'mixamorig:Spine': [-0.04, 0, 0.02],
        'mixamorig:Spine2': [-0.05, 0, 0.02],
        'mixamorig:Head': [-0.06, 0.02, 0.07],
        'mixamorig:RightArm': [-0.36, 0, -1.05],
        'mixamorig:RightForeArm': [-0.38, 0, -0.22],
        'mixamorig:LeftArm': [-0.12, 0, -0.36],
        'mixamorig:LeftForeArm': [-0.3, 0, 0.06],
      },
    },
    {
      time: 1.25,
      hipsOffset: [-0.008, 0.01, 0],
      rot: {
        'mixamorig:Hips': [0, -0.04, -0.03],
        'mixamorig:Spine': [0, 0.03, 0.022],
        'mixamorig:Spine2': [-0.02, 0.025, 0.032],
        'mixamorig:Head': [-0.03, 0.03, 0.09],
        'mixamorig:RightArm': [-0.46, 0, -1.25],
        'mixamorig:RightForeArm': [-0.48, 0, -0.44],
        'mixamorig:RightHand': [0, 0, -0.2],
        'mixamorig:LeftArm': [-0.1, 0, -0.34],
        'mixamorig:LeftForeArm': [-0.28, 0, 0.08],
      },
    },
    {
      time: 1.75,
      hipsOffset: [0.008, 0.016, 0],
      rot: {
        'mixamorig:Hips': [0, -0.025, -0.018],
        'mixamorig:Spine': [-0.015, 0.025, 0.015],
        'mixamorig:Spine2': [-0.03, 0.02, 0.025],
        'mixamorig:Head': [-0.045, 0.025, 0.065],
        'mixamorig:RightArm': [-0.52, 0, -1.36],
        'mixamorig:RightForeArm': [-0.42, 0, 0.28],
        'mixamorig:RightHand': [0, 0, 0.22],
        'mixamorig:LeftArm': [-0.08, 0, -0.38],
        'mixamorig:LeftForeArm': [-0.32, 0, 0.08],
      },
    },
    {
      time: 2.25,
      hipsOffset: [-0.008, 0.01, 0],
      rot: {
        'mixamorig:Hips': [0, -0.04, -0.03],
        'mixamorig:Spine': [0, 0.03, 0.022],
        'mixamorig:Spine2': [-0.02, 0.025, 0.032],
        'mixamorig:Head': [-0.03, 0.03, 0.09],
        'mixamorig:RightArm': [-0.46, 0, -1.24],
        'mixamorig:RightForeArm': [-0.48, 0, -0.44],
        'mixamorig:RightHand': [0, 0, -0.2],
        'mixamorig:LeftArm': [-0.1, 0, -0.34],
        'mixamorig:LeftForeArm': [-0.28, 0, 0.08],
      },
    },
    {
      time: 2.75,
      hipsOffset: [0.008, 0.016, 0],
      rot: {
        'mixamorig:Hips': [0, -0.025, -0.018],
        'mixamorig:Spine': [-0.015, 0.025, 0.015],
        'mixamorig:Spine2': [-0.03, 0.02, 0.025],
        'mixamorig:Head': [-0.045, 0.025, 0.065],
        'mixamorig:RightArm': [-0.52, 0, -1.36],
        'mixamorig:RightForeArm': [-0.42, 0, 0.28],
        'mixamorig:RightHand': [0, 0, 0.22],
        'mixamorig:LeftArm': [-0.08, 0, -0.38],
        'mixamorig:LeftForeArm': [-0.32, 0, 0.08],
      },
    },
    {
      time: 3.4,
      hipsOffset: [0, 0, 0],
      rot: {
        'mixamorig:Hips': [0, 0.02, 0.015],
        'mixamorig:Spine': [0.015, -0.015, -0.012],
        'mixamorig:Spine2': [0.012, 0, -0.01],
        'mixamorig:Head': [0.015, 0.02, 0.028],
        'mixamorig:RightArm': [-0.08, 0, 0.42],
        'mixamorig:RightForeArm': [-0.18, 0, 0.05],
        'mixamorig:LeftArm': [-0.08, 0, -0.42],
        'mixamorig:LeftForeArm': [-0.18, 0, -0.05],
      },
    },
  ]);

  const wave = makeClip('Custom_Wave', 2.0, [
    {
      time: 0,
      hipsOffset: [-0.008, 0, 0],
      rot: {
        'mixamorig:Hips': [0, -0.04, -0.03],
        'mixamorig:Spine': [0, 0.03, 0.025],
        'mixamorig:Spine2': [-0.02, 0.03, 0.035],
        'mixamorig:Head': [-0.03, 0.03, 0.09],
        'mixamorig:RightArm': [-0.46, 0, -1.25],
        'mixamorig:RightForeArm': [-0.48, 0, -0.46],
        'mixamorig:RightHand': [0, 0, -0.22],
        'mixamorig:LeftArm': [-0.1, 0, -0.32],
        'mixamorig:LeftForeArm': [-0.28, 0, 0.08],
      },
    },
    {
      time: 0.5,
      hipsOffset: [0.008, 0.015, 0],
      rot: {
        'mixamorig:Hips': [0, -0.025, -0.018],
        'mixamorig:Spine': [-0.015, 0.025, 0.015],
        'mixamorig:Spine2': [-0.03, 0.02, 0.025],
        'mixamorig:Head': [-0.05, 0.025, 0.065],
        'mixamorig:RightArm': [-0.52, 0, -1.36],
        'mixamorig:RightForeArm': [-0.42, 0, 0.28],
        'mixamorig:RightHand': [0, 0, 0.22],
        'mixamorig:LeftArm': [-0.08, 0, -0.36],
        'mixamorig:LeftForeArm': [-0.32, 0, 0.08],
      },
    },
    {
      time: 1.0,
      hipsOffset: [-0.008, 0, 0],
      rot: {
        'mixamorig:Hips': [0, -0.04, -0.03],
        'mixamorig:Spine': [0, 0.03, 0.025],
        'mixamorig:Spine2': [-0.02, 0.03, 0.035],
        'mixamorig:Head': [-0.03, 0.03, 0.095],
        'mixamorig:RightArm': [-0.46, 0, -1.24],
        'mixamorig:RightForeArm': [-0.48, 0, -0.48],
        'mixamorig:RightHand': [0, 0, -0.22],
        'mixamorig:LeftArm': [-0.1, 0, -0.32],
        'mixamorig:LeftForeArm': [-0.28, 0, 0.08],
      },
    },
    {
      time: 1.5,
      hipsOffset: [0.008, 0.015, 0],
      rot: {
        'mixamorig:Hips': [0, -0.025, -0.018],
        'mixamorig:Spine': [-0.015, 0.025, 0.015],
        'mixamorig:Spine2': [-0.03, 0.02, 0.025],
        'mixamorig:Head': [-0.05, 0.025, 0.065],
        'mixamorig:RightArm': [-0.52, 0, -1.36],
        'mixamorig:RightForeArm': [-0.42, 0, 0.28],
        'mixamorig:RightHand': [0, 0, 0.22],
        'mixamorig:LeftArm': [-0.08, 0, -0.36],
        'mixamorig:LeftForeArm': [-0.32, 0, 0.08],
      },
    },
    {
      time: 2.0,
      hipsOffset: [-0.008, 0, 0],
      rot: {
        'mixamorig:Hips': [0, -0.04, -0.03],
        'mixamorig:Spine': [0, 0.03, 0.025],
        'mixamorig:Spine2': [-0.02, 0.03, 0.035],
        'mixamorig:Head': [-0.03, 0.03, 0.09],
        'mixamorig:RightArm': [-0.46, 0, -1.25],
        'mixamorig:RightForeArm': [-0.48, 0, -0.46],
        'mixamorig:RightHand': [0, 0, -0.22],
        'mixamorig:LeftArm': [-0.1, 0, -0.32],
        'mixamorig:LeftForeArm': [-0.28, 0, 0.08],
      },
    },
  ]);

  // Attentive, curious listening posture: gentle lean forward + head tilt + calm hands
  const listen = makeClip('Custom_Listen', 3.4, [
    {
      time: 0,
      hipsOffset: [0, -0.006, 0.015],
      rot: {
        'mixamorig:Hips': [0.025, 0.02, 0.018],
        'mixamorig:Spine': [0.045, -0.02, -0.015],
        'mixamorig:Spine2': [0.04, 0, -0.015],
        'mixamorig:Head': [0.03, 0.035, 0.115],
        'mixamorig:RightArm': [-0.28, 0.14, 0.42],
        'mixamorig:RightForeArm': [-0.68, 0.18, 0.18],
        'mixamorig:LeftArm': [-0.28, -0.14, -0.42],
        'mixamorig:LeftForeArm': [-0.68, -0.18, -0.18],
      },
    },
    {
      time: 1.7,
      hipsOffset: [0.006, 0.006, 0.018],
      rot: {
        'mixamorig:Hips': [0.02, -0.02, -0.015],
        'mixamorig:Spine': [0.035, 0.018, 0.012],
        'mixamorig:Spine2': [0.032, 0, 0.012],
        'mixamorig:Head': [0.015, -0.03, -0.09],
        'mixamorig:RightArm': [-0.32, 0.16, 0.4],
        'mixamorig:RightForeArm': [-0.74, 0.2, 0.2],
        'mixamorig:LeftArm': [-0.32, -0.16, -0.4],
        'mixamorig:LeftForeArm': [-0.74, -0.2, -0.2],
      },
    },
    {
      time: 3.4,
      hipsOffset: [0, -0.006, 0.015],
      rot: {
        'mixamorig:Hips': [0.025, 0.02, 0.018],
        'mixamorig:Spine': [0.045, -0.02, -0.015],
        'mixamorig:Spine2': [0.04, 0, -0.015],
        'mixamorig:Head': [0.03, 0.035, 0.115],
        'mixamorig:RightArm': [-0.28, 0.14, 0.42],
        'mixamorig:RightForeArm': [-0.68, 0.18, 0.18],
        'mixamorig:LeftArm': [-0.28, -0.14, -0.42],
        'mixamorig:LeftForeArm': [-0.68, -0.18, -0.18],
      },
    },
  ]);

  const shy = makeClip('Custom_Shy', 3.6, [
    {
      time: 0,
      hipsOffset: [0, -0.015, 0],
      rot: {
        'mixamorig:Hips': [0.03, 0.12, -0.04],
        'mixamorig:Spine': [0.07, -0.05, 0.03],
        'mixamorig:Spine2': [0.06, -0.04, 0.04],
        'mixamorig:Head': [0.09, -0.08, 0.17],
        'mixamorig:RightArm': [-0.58, 0.22, 0.56],
        'mixamorig:RightForeArm': [-1.1, 0.24, 0.34],
        'mixamorig:LeftArm': [-0.58, -0.22, -0.56],
        'mixamorig:LeftForeArm': [-1.1, -0.24, -0.34],
        'mixamorig:RightUpLeg': [-0.06, -0.1, 0.05],
        'mixamorig:RightLeg': [0.1, 0, 0],
        'mixamorig:LeftUpLeg': [-0.04, 0.1, -0.05],
        'mixamorig:LeftLeg': [0.08, 0, 0],
      },
    },
    {
      time: 1.8,
      hipsOffset: [-0.012, 0, 0],
      rot: {
        'mixamorig:Hips': [0.025, 0.07, -0.06],
        'mixamorig:Spine': [0.055, -0.03, 0.045],
        'mixamorig:Spine2': [0.05, -0.03, 0.055],
        'mixamorig:Head': [0.06, -0.05, 0.21],
        'mixamorig:RightArm': [-0.64, 0.24, 0.52],
        'mixamorig:RightForeArm': [-1.18, 0.28, 0.38],
        'mixamorig:LeftArm': [-0.64, -0.24, -0.52],
        'mixamorig:LeftForeArm': [-1.18, -0.28, -0.38],
        'mixamorig:RightUpLeg': [-0.06, -0.1, 0.05],
        'mixamorig:RightLeg': [0.1, 0, 0],
        'mixamorig:LeftUpLeg': [-0.04, 0.1, -0.05],
        'mixamorig:LeftLeg': [0.08, 0, 0],
      },
    },
    {
      time: 3.6,
      hipsOffset: [0, -0.015, 0],
      rot: {
        'mixamorig:Hips': [0.03, 0.12, -0.04],
        'mixamorig:Spine': [0.07, -0.05, 0.03],
        'mixamorig:Spine2': [0.06, -0.04, 0.04],
        'mixamorig:Head': [0.09, -0.08, 0.17],
        'mixamorig:RightArm': [-0.58, 0.22, 0.56],
        'mixamorig:RightForeArm': [-1.1, 0.24, 0.34],
        'mixamorig:LeftArm': [-0.58, -0.22, -0.56],
        'mixamorig:LeftForeArm': [-1.1, -0.24, -0.34],
        'mixamorig:RightUpLeg': [-0.06, -0.1, 0.05],
        'mixamorig:RightLeg': [0.1, 0, 0],
        'mixamorig:LeftUpLeg': [-0.04, 0.1, -0.05],
        'mixamorig:LeftLeg': [0.08, 0, 0],
      },
    },
  ]);

  const bounce = makeClip('Custom_Bounce', 1.6, [
    {
      time: 0,
      hipsOffset: [0, -0.032, 0],
      rot: {
        'mixamorig:Hips': [0.03, 0, -0.022],
        'mixamorig:Spine': [0.02, 0, 0.015],
        'mixamorig:Spine2': [-0.03, 0, 0.02],
        'mixamorig:Head': [-0.04, -0.04, 0.06],
        'mixamorig:RightArm': [-0.46, 0, -1.16],
        'mixamorig:RightForeArm': [-0.36, 0, -0.18],
        'mixamorig:LeftArm': [-0.46, 0, 1.16],
        'mixamorig:LeftForeArm': [-0.36, 0, 0.18],
        'mixamorig:RightUpLeg': [-0.2, 0, 0],
        'mixamorig:RightLeg': [0.35, 0, 0],
        'mixamorig:LeftUpLeg': [-0.2, 0, 0],
        'mixamorig:LeftLeg': [0.35, 0, 0],
      },
    },
    {
      time: 0.4,
      hipsOffset: [0, 0.085, 0],
      rot: {
        'mixamorig:Hips': [-0.02, 0.04, 0.032],
        'mixamorig:Spine': [-0.025, 0, -0.025],
        'mixamorig:Spine2': [-0.045, 0, -0.025],
        'mixamorig:Head': [-0.06, 0.04, -0.07],
        'mixamorig:RightArm': [-0.52, 0, -1.46],
        'mixamorig:RightForeArm': [-0.28, 0, -0.1],
        'mixamorig:LeftArm': [-0.52, 0, 1.46],
        'mixamorig:LeftForeArm': [-0.28, 0, 0.1],
        'mixamorig:RightUpLeg': [0.04, 0, -0.03],
        'mixamorig:RightLeg': [0.06, 0, 0],
        'mixamorig:LeftUpLeg': [0.04, 0, 0.03],
        'mixamorig:LeftLeg': [0.06, 0, 0],
      },
    },
    {
      time: 0.8,
      hipsOffset: [0, -0.032, 0],
      rot: {
        'mixamorig:Hips': [0.03, 0, 0.022],
        'mixamorig:Spine': [0.02, 0, -0.015],
        'mixamorig:Spine2': [-0.03, 0, -0.02],
        'mixamorig:Head': [-0.04, 0.04, -0.06],
        'mixamorig:RightArm': [-0.46, 0, -1.16],
        'mixamorig:RightForeArm': [-0.36, 0, -0.18],
        'mixamorig:LeftArm': [-0.46, 0, 1.16],
        'mixamorig:LeftForeArm': [-0.36, 0, 0.18],
        'mixamorig:RightUpLeg': [-0.2, 0, 0],
        'mixamorig:RightLeg': [0.35, 0, 0],
        'mixamorig:LeftUpLeg': [-0.2, 0, 0],
        'mixamorig:LeftLeg': [0.35, 0, 0],
      },
    },
    {
      time: 1.2,
      hipsOffset: [0, 0.085, 0],
      rot: {
        'mixamorig:Hips': [-0.02, -0.04, -0.032],
        'mixamorig:Spine': [-0.025, 0, 0.025],
        'mixamorig:Spine2': [-0.045, 0, 0.025],
        'mixamorig:Head': [-0.06, -0.04, 0.07],
        'mixamorig:RightArm': [-0.52, 0, -1.46],
        'mixamorig:RightForeArm': [-0.28, 0, -0.1],
        'mixamorig:LeftArm': [-0.52, 0, 1.46],
        'mixamorig:LeftForeArm': [-0.28, 0, 0.1],
        'mixamorig:RightUpLeg': [0.04, 0, -0.03],
        'mixamorig:RightLeg': [0.06, 0, 0],
        'mixamorig:LeftUpLeg': [0.04, 0, 0.03],
        'mixamorig:LeftLeg': [0.06, 0, 0],
      },
    },
    {
      time: 1.6,
      hipsOffset: [0, -0.032, 0],
      rot: {
        'mixamorig:Hips': [0.03, 0, -0.022],
        'mixamorig:Spine': [0.02, 0, 0.015],
        'mixamorig:Spine2': [-0.03, 0, 0.02],
        'mixamorig:Head': [-0.04, -0.04, 0.06],
        'mixamorig:RightArm': [-0.46, 0, -1.16],
        'mixamorig:RightForeArm': [-0.36, 0, -0.18],
        'mixamorig:LeftArm': [-0.46, 0, 1.16],
        'mixamorig:LeftForeArm': [-0.36, 0, 0.18],
        'mixamorig:RightUpLeg': [-0.2, 0, 0],
        'mixamorig:RightLeg': [0.35, 0, 0],
        'mixamorig:LeftUpLeg': [-0.2, 0, 0],
        'mixamorig:LeftLeg': [0.35, 0, 0],
      },
    },
  ]);

  return [idle, wake, wave, listen, shy, bounce];
}
