import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { getGuide } from '@/data/guides';
import { GuideModel, type GuideMood } from './GuideModel';

/** Small stand-alone stage for a guide. Reusable in the booking site and the on-site tour assistant. */
export default function GuideViewer3D({ characterId, mood = 'greet', reduce = false, portrait = false }: { characterId: string; mood?: GuideMood; reduce?: boolean; portrait?: boolean }) {
  const guide = getGuide(characterId);
  // portrait: head and shoulders, for the round avatar; otherwise the whole figure
  const eye = portrait ? guide.height * 0.86 : 0.8;
  const look = portrait ? guide.height * 0.84 : 0.66;
  return (
    <Canvas shadows={!portrait} dpr={[1, 1.75]} camera={{ position: [0, eye, portrait ? 1.05 : 3.0], fov: portrait ? 28 : 32 }} onCreated={({ camera }) => camera.lookAt(0, look, 0)} gl={{ alpha: true }}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[2, 3, 3]} intensity={2.2} castShadow />
      <directionalLight position={[-2, 1.5, -2]} intensity={0.8} color="#F5B942" />
      <Suspense fallback={null}>
        <GuideModel guide={guide} mood={mood} reduce={reduce} />
      </Suspense>
      {!portrait && <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={3} blur={2.2} far={1.5} />}
    </Canvas>
  );
}
