import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls, RoundedBox, Sparkles, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { GUIDES, TOMBS, getGuide, type TombId } from '@/data/guides';
import { GuideModel, modelUrl, type GuideMood } from './GuideModel';
import { carvedPanelTexture, sealTexture } from './textures';

type Props = { answered: number; tomb: TombId | null; characterId: string | null; reduce: boolean };

const MODELS = import.meta.env.BASE_URL + 'models/';
const { clamp, lerp, damp } = THREE.MathUtils;

/*
 * The team's standing sarcophagus. Both GLBs are 1.905 tall, centred, facing +z.
 * Body: 0.74 x 1.905 x 0.43, open front, stepped pedestal ~0.16 tall.
 * Lid:  0.64 x 1.905 x 0.27, flat back at z = -0.131, face toward +z.
 */
const TS = 1.05; // body scale, so the coffin stands ~2.0 tall next to 1.05-1.2 tall guides
const LS = TS * 0.92; // lid scale, sized to the opening above the pedestal
const DAIS = 0.14; // stone platform the tomb stands on
const BODY_Z = -0.25;
const PED = 0.16 * TS; // pedestal height inside the body
const BODY_FRONT = BODY_Z + 0.214 * TS;
const LID_W = 0.641 * LS;
const LID_BACK = BODY_FRONT - 0.03; // the lid sits just over the opening
const HINGE_X = LID_W / 2; // hinge on the viewer's right edge
const GUIDE_END_Z = 0.8;

// timeline after the last answer (seconds)
const T = { unlatch: 0, swing: 0.9, swingEnd: 3.2, appear: 1.5, walk: 2.9, walkEnd: 5.6 };
/** Guide height inside the tomb scene: life-size next to the ~2.0 tall coffin. */
const GUIDE_H: Record<string, number> = { tutankhamun: 1.55, nefertari: 1.62 };

const ease = (x: number) => { const t = clamp(x, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const span = (t: number, a: number, b: number) => (t - a) / (b - a);

function Body() {
  const { scene } = useGLTF(MODELS + 'tomb-stand-body.glb');
  const obj = useMemo(() => { const c = scene.clone(); c.traverse((o) => { o.castShadow = true; o.receiveShadow = true; }); return c; }, [scene]);
  return <primitive object={obj} scale={TS} position={[0, 0.9525 * TS, 0]} />;
}
function Lid() {
  const { scene } = useGLTF(MODELS + 'tomb-stand-lid.glb');
  const obj = useMemo(() => { const c = scene.clone(); c.traverse((o) => { o.castShadow = true; o.receiveShadow = true; }); return c; }, [scene]);
  // relative to the hinge: shift left by half the width, forward so the flat back meets the opening
  return <primitive object={obj} scale={LS} position={[-LID_W / 2 + 0.0025 * LS, 0.9525 * LS, 0.131 * LS]} />;
}

/** Walks the guide out of the open coffin, onto the dais, then hands over to the wave. */
function WalkingGuide({ revealAt, children, onMood, scale }: {
  revealAt: React.MutableRefObject<number | null>; children: React.ReactNode; onMood: (m: GuideMood) => void; scale: number;
}) {
  const g = useRef<THREE.Group>(null);
  const mood = useRef<GuideMood>('idle');
  const setMood = (m: GuideMood) => { if (mood.current !== m) { mood.current = m; onMood(m); } };
  useFrame((state) => {
    const el = g.current;
    if (!el) return;
    const started = revealAt.current;
    if (started == null) { el.visible = false; setMood('idle'); return; }
    // the reveal is the payoff of the quiz, so it always plays; reduced motion only calms the ambient effects
    const t = state.clock.elapsedTime - started;
    el.visible = t >= T.appear;
    const w = span(t, T.walk, T.walkEnd);
    // even walking pace with soft start and stop, so the feet never skate
    const p = clamp(w, 0, 1);
    const move = p < 0.15 ? (p * p) / 0.3 : p > 0.85 ? 1 - ((1 - p) * (1 - p)) / 0.3 : (p - 0.075) / 0.85;
    el.position.z = lerp(BODY_Z + 0.02, GUIDE_END_Z, clamp(move, 0, 1));
    // step down off the pedestal partway through
    el.position.y = DAIS + PED * (1 - easeOut(span(move, 0.18, 0.38)));
    // a light sway while walking
    el.rotation.y = w > 0 && w < 1 ? Math.sin(t * 5.9) * 0.025 : 0;
    setMood(t < T.walk - 0.15 ? 'idle' : t < T.walkEnd - 0.1 ? 'walk' : 'greet');
  });
  return <group ref={g} position={[0, DAIS + PED, BODY_Z]} visible={false} scale={scale}>{children}</group>;
}

function Fallback() {
  return (
    <group>
      <mesh position={[0, 1, 0]} castShadow><boxGeometry args={[0.76, 1.95, 0.42]} /><meshStandardMaterial color="#B8862E" metalness={0.6} roughness={0.35} /></mesh>
    </group>
  );
}

function Scene({ answered, tomb, characterId, reduce }: Props) {
  // every model loads before the scene shows, so the reveal timeline never runs ahead of a download
  useGLTF([MODELS + 'tomb-stand-body.glb', MODELS + 'tomb-stand-lid.glb', ...GUIDES.map(modelUrl)]);
  const t = TOMBS[tomb ?? 'gold'];
  const lit = tomb != null && answered >= 1;
  const revealed = answered >= 5;
  const glow = useMemo(() => new THREE.Color(lit ? t.glow : '#B98A52'), [lit, t.glow]);
  const guide = getGuide(characterId);
  const [mood, setMood] = useState<GuideMood>('idle');

  const hinge = useRef<THREE.Group>(null);
  const innerLight = useRef<THREE.PointLight>(null);
  const spill = useRef<THREE.SpotLight>(null);
  const seamMat = useRef<THREE.MeshBasicMaterial>(null);
  const rays = useRef<THREE.Mesh>(null);
  const sealMats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const revealAt = useRef<number | null>(null);
  const spillTarget = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0, 0, 1.4); return o; }, []);

  const wall = useMemo(() => { const tex = carvedPanelTexture(1024, 512, 3); tex.repeat.set(3, 1.5); return tex; }, []);
  const seals = useMemo(() => [0, 1, 2, 3, 4].map((i) => sealTexture(i)), []);
  useEffect(() => { if (!revealed) setMood('idle'); }, [revealed]);

  useFrame((state, dt) => {
    const now = state.clock.elapsedTime;
    if (revealed && revealAt.current == null) revealAt.current = now;
    if (!revealed) revealAt.current = null;
    const k = reduce ? 1000 : 1;
    const rt = revealAt.current == null ? -1 : now - revealAt.current;

    if (hinge.current) {
      const h = hinge.current;
      if (rt >= 0) {
        // unlatch: a small push forward with a decaying tremble, then a slow door swing
        const push = easeOut(span(rt, T.unlatch, T.swing)) * 0.035;
        const tremble = rt < T.swing && !reduce ? Math.sin(rt * 60) * 0.006 * (1 - rt / T.swing) : 0;
        h.position.z = LID_BACK + push;
        h.rotation.y = ease(span(rt, T.swing, T.swingEnd)) * 1.85 + tremble;
      } else {
        // ajar on the 4th answer, with a slow breathing gap; closed otherwise
        const ajar = answered === 4 && !reduce ? 0.07 + Math.sin(now * 1.6) * 0.015 : answered === 4 ? 0.07 : 0;
        h.rotation.y = damp(h.rotation.y, ajar, 3 * k, dt);
        h.position.z = damp(h.position.z, LID_BACK + (answered === 4 ? 0.01 : 0), 3 * k, dt);
      }
    }
    const open = rt >= 0 ? easeOut(span(rt, 0.3, 1.4)) : 0;
    if (innerLight.current) {
      const target = rt >= 0 ? 3 + open * 3 : answered === 4 ? 2.2 : answered >= 3 ? 0.6 : 0;
      innerLight.current.intensity = damp(innerLight.current.intensity, target, 3 * k, dt);
    }
    if (spill.current) spill.current.intensity = damp(spill.current.intensity, open * 14, 3 * k, dt);
    if (seamMat.current) {
      const target = answered >= 3 && !revealed ? 0.55 + Math.sin(now * 2.4) * 0.25 : 0;
      seamMat.current.opacity = damp(seamMat.current.opacity, target, 3 * k, dt);
    }
    sealMats.current.forEach((m, i) => {
      if (!m) return;
      const on = answered > i;
      m.emissiveIntensity = damp(m.emissiveIntensity, on ? 2.6 + (reduce ? 0 : Math.sin(now * 2 + i) * 0.3) : 0.04, 4 * k, dt);
    });
    if (rays.current) {
      const mat = rays.current.material as THREE.MeshBasicMaterial;
      mat.opacity = damp(mat.opacity, open * 0.07, 2 * k, dt);
      if (!reduce) rays.current.rotation.y += dt * 0.12;
    }
  });

  return (
    <>
      <color attach="background" args={[lit ? t.deep : '#1E1208']} />
      <fog attach="fog" args={[lit ? t.deep : '#1E1208', 7, 14]} />
      <ambientLight intensity={0.35} />
      <hemisphereLight args={['#ffe2b0', '#2a1608', 0.5]} />
      <spotLight position={[2.4, 5, 4]} angle={0.5} penumbra={0.8} intensity={70} color="#ffd9a0" castShadow shadow-mapSize={[1024, 1024]} />
      <pointLight position={[-2.6, 2.2, 1.6]} intensity={6} color={glow} distance={8} />

      {/* chamber */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#3b2717" roughness={0.95} />
      </mesh>
      <mesh position={[0, 3, -1.6]}>
        <planeGeometry args={[14, 6]} />
        <meshStandardMaterial map={wall} color="#7a5a3a" roughness={1} />
      </mesh>

      {/* dais with the five seals on its front edge */}
      <RoundedBox args={[2.3, DAIS, 1.9]} radius={0.03} position={[0, DAIS / 2, 0.3]} castShadow receiveShadow>
        <meshStandardMaterial color="#4a3320" roughness={0.9} />
      </RoundedBox>
      {seals.map((tex, i) => (
        <mesh key={i} position={[(i - 2) * 0.32, DAIS / 2, 1.25 + 0.003]}>
          <circleGeometry args={[0.055, 32]} />
          <meshStandardMaterial ref={(m) => { sealMats.current[i] = m; }} color="#2a1a0c" emissive={glow} emissiveMap={tex} emissiveIntensity={0.04} roughness={0.4} metalness={0.5} />
        </mesh>
      ))}

      {/* standing coffin */}
      <group position={[0, DAIS, BODY_Z]}>
        <Suspense fallback={<Fallback />}><Body /></Suspense>
        <pointLight ref={innerLight} position={[0, 1.1, 0.1]} color={glow} intensity={0} distance={4} decay={1.6} />
      </group>
      <spotLight ref={spill} position={[0, 1.6, BODY_Z]} target={spillTarget} angle={0.55} penumbra={0.9} intensity={0} color={glow} distance={6} />
      <primitive object={spillTarget} />

      {/* lid, hinged on its right edge so it swings open like a door */}
      <group ref={hinge} position={[HINGE_X, DAIS + PED, LID_BACK]}>
        <Suspense fallback={null}><Lid /></Suspense>
      </group>

      {/* glowing seam down the lid's opening edge */}
      <mesh position={[-LID_W / 2 + 0.01, DAIS + PED + 0.85 * LS * 1.0, LID_BACK + 0.02]}>
        <boxGeometry args={[0.018, 1.45, 0.018]} />
        <meshBasicMaterial ref={seamMat} color={glow} transparent opacity={0} toneMapped={false} />
      </mesh>

      {/* light rays on reveal */}
      <mesh ref={rays} position={[0, 2.6, BODY_Z]}>
        <cylinderGeometry args={[1.3, 0.5, 2.6, 24, 1, true]} />
        <meshBasicMaterial color={glow} transparent opacity={0} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>

      {answered >= 3 && !reduce && <Sparkles count={45} scale={[2.4, 2.6, 1.6]} position={[0, 1.4, 0.2]} size={3} speed={0.3} color={glow} opacity={0.8} />}

      <Suspense fallback={null}>
        <WalkingGuide revealAt={revealAt} onMood={setMood} scale={(GUIDE_H[guide.id] ?? 1.55) / guide.height}>
          <GuideModel key={guide.id} guide={guide} mood={revealed ? mood : 'idle'} />
        </WalkingGuide>
      </Suspense>

      <ContactShadows position={[0, DAIS + 0.005, 0.3]} opacity={0.5} scale={4} blur={2.4} far={2.5} />
      <OrbitControls enablePan={false} enableZoom={false} target={[0, 1.15, 0]}
        minAzimuthAngle={-0.6} maxAzimuthAngle={0.6} minPolarAngle={1.0} maxPolarAngle={1.5} rotateSpeed={0.5} />
    </>
  );
}

useGLTF.preload(MODELS + 'tomb-stand-body.glb');
useGLTF.preload(MODELS + 'tomb-stand-lid.glb');
GUIDES.forEach((g) => useGLTF.preload(modelUrl(g)));

export default function MysteryTomb3D(props: Props) {
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 1.55, 5.4], fov: 38 }} gl={{ antialias: true }}
      onCreated={({ camera }) => camera.lookAt(0, 1.15, 0)}>
      <Suspense fallback={null}><Scene {...props} /></Suspense>
    </Canvas>
  );
}
