'use client';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, useGLTF, Environment, Center } from '@react-three/drei';
import { Suspense } from 'react';
import * as THREE from 'three';

// Helper component to load a single GLB layer
function ModelLayer({ url, opacity = 1, color = null }) {
  const { scene } = useGLTF(url);
  
  // Apply transparency and colors dynamically
  scene.traverse((child) => {
    if (child.isMesh) {
      child.material.transparent = true;
      child.material.opacity = opacity;
      child.material.side = THREE.DoubleSide; // Renders inside and outside
      if (color) child.material.color.set(color);
    }
  });

  return <primitive object={scene} />;
}

export default function MedicalViewer({ models }) {
  return (
    <div style={{ width: '100%', height: '500px', backgroundColor: '#0a0a0a', borderRadius: '12px', overflow: 'hidden' }}>
      <Canvas camera={{ position: [0, 0, 200], fov: 45 }}>
        
        <ambientLight intensity={0.7} />
        <directionalLight position={[10, 20, 10]} intensity={1.5} />
        <Environment preset="city" />

        <Suspense fallback={null}>
          {/* <Center> automatically calculates the bounding box and centers the 3D meshes */}
          <Center>
            {/* 1. Transparent Brain Shell */}
            {models.brain && <ModelLayer url={models.brain} opacity={0.15} color="#e0dcd3" />}
            
            {/* 2. Necrotic Core (Red) */}
            {models.necrotic_core && <ModelLayer url={models.necrotic_core} opacity={1.0} color="#FF4444" />}
            
            {/* 3. Edema (Green) */}
            {models.edema && <ModelLayer url={models.edema} opacity={0.5} color="#00FF88" />}
            
            {/* 4. Enhancing Tumor (Blue) */}
            {models.enhancing_tumor && <ModelLayer url={models.enhancing_tumor} opacity={1.0} color="#4488FF" />}
          </Center>
        </Suspense>

        <OrbitControls enablePan={true} enableZoom={true} enableRotate={true} autoRotate={true} autoRotateSpeed={0.5} />
      </Canvas>
    </div>
  );
}