import { useEffect, useState } from 'react';

export function useMidia(consulta: string): boolean {
  const [bate, setBate] = useState(() => window.matchMedia(consulta).matches);
  useEffect(() => {
    const media = window.matchMedia(consulta);
    const aoMudar = (e: MediaQueryListEvent) => setBate(e.matches);
    media.addEventListener('change', aoMudar);
    return () => media.removeEventListener('change', aoMudar);
  }, [consulta]);
  return bate;
}

export const useCelular = (): boolean => useMidia('(max-width: 767px)');

export const useMenosMovimento = (): boolean => useMidia('(prefers-reduced-motion: reduce)');

export const useToque = (): boolean => useMidia('(max-width: 767px), (pointer: coarse)');
