import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { DataParticles } from '../../components/DataParticles';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { Landscape } from '../../components/Landscape';
import { WebGLFallback } from '../../components/WebGLFallback';

export default function Terrain({ particles = false }: { particles?: boolean }) {
    const [supported] = useState(() => !!document.createElement('canvas').getContext('webgl2'));
    if (!supported) return <WebGLFallback />;
    return <div className="absolute inset-0 z-0 isolate">
        <ErrorBoundary fallback={<WebGLFallback />}>
            {particles
                ? <Canvas camera={{ position: [0, 12, 50], fov: 46 }}><DataParticles /></Canvas>
                : <Landscape />}
        </ErrorBoundary>
    </div>;
}
