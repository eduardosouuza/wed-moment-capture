import { useEffect } from 'react';
import Lenis from '@studio-freight/lenis';

/**
 * Hook para configurar smooth scroll global com Lenis
 */
export function useSmoothScroll() {
    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        // Criar instância Lenis
        const lenis = new Lenis({
            duration: 1.2,
            easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            orientation: 'vertical',
            gestureOrientation: 'vertical',
            smoothWheel: true,
            wheelMultiplier: 1,
            touchMultiplier: 2,
            infinite: false,
        });

        // Função de animação
        let frame: number;
        function raf(time: number) {
            lenis.raf(time);
            frame = requestAnimationFrame(raf);
        }

        frame = requestAnimationFrame(raf);

        // Cleanup
        return () => {
            cancelAnimationFrame(frame);
            lenis.destroy();
        };
    }, []);
}
