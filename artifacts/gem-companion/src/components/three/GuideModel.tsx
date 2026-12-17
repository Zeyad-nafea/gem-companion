import { useEffect, useMemo, useRef } from 'react';
import { useGLTF, useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Guide } from '@/data/guides';

const BASE = import.meta.env.BASE_URL;
export const modelUrl = (g: Guide) => `${BASE}models/${g.model}`;

export type GuideMood = 'idle' | 'walk' | 'greet' | 'cheer';

/**
 * A guide's rigged 3D model. `mood` picks the animation: walk = walking loop,
 * greet = wave then idle, cheer = victory then idle. Every change cross-fades
 * from whatever is playing, so switching moods never snaps.
 */
export function GuideModel({ guide, mood = 'idle', reduce = false }: { guide: Guide; mood?: GuideMood; reduce?: boolean }) {
  const { scene, animations } = useGLTF(modelUrl(guide));
  const root = useRef<THREE.Group>(null);
  const model = useMemo(() => {
    const c = clone(scene);
    c.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    // cloned skins have empty bone matrices until the first render; fill them so the bounds are real
    c.updateMatrixWorld(true);
    c.traverse((o) => { const sk = (o as THREE.SkinnedMesh).skeleton; if (sk) sk.update(); });
    const box = new THREE.Box3().setFromObject(c);
    const s = guide.height / Math.max(0.0001, box.max.y - box.min.y);
    c.scale.setScalar(s);
    c.position.y = -box.min.y * s;
    return c;
  }, [scene, guide.height]);
  const { actions, mixer } = useAnimations(animations, root);
  const current = useRef<THREE.AnimationAction | null>(null);

  useEffect(() => {
    const find = (k: string) => Object.entries(actions).find(([n]) => n.toLowerCase().includes(k))?.[1] ?? null;
    const idle = find('idle');
    const walk = find('walk');
    const run = walk ? null : find('running');

    const play = (next: THREE.AnimationAction | null, fade: number, once = false, speed = 1) => {
      if (!next) return;
      const prev = current.current;
      if (next === prev && !once) return;
      next.reset();
      next.enabled = true;
      next.setEffectiveWeight(1);
      next.setEffectiveTimeScale(speed);
      next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
      next.clampWhenFinished = once;
      next.play();
      if (prev && prev !== next) next.crossFadeFrom(prev, fade, true);
      else next.fadeIn(fade);
      current.current = next;
    };

    let intro: THREE.AnimationAction | null = null;
    if (reduce || mood === 'idle') play(idle, 0.5);
    else if (mood === 'walk') play(walk ?? run ?? idle, 0.35, false, walk ? 1 : 0.5);
    else {
      intro = find(mood === 'greet' ? 'wave' : 'cheer');
      if (intro) play(intro, 0.45, true); else play(idle, 0.5);
    }
    if (!intro) return;
    const done = (e: { action: THREE.AnimationAction }) => { if (e.action === intro) play(idle, 0.7); };
    mixer.addEventListener('finished', done);
    return () => mixer.removeEventListener('finished', done);
  }, [actions, mixer, mood, reduce]);

  return <group ref={root}><primitive object={model} /></group>;
}

export const preloadGuides = (guides: Guide[]) => guides.forEach((g) => useGLTF.preload(modelUrl(g)));
