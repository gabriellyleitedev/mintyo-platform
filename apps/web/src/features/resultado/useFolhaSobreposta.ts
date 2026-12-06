import { useEffect, useRef, useState } from 'react';
import { useMotionValue, useTransform } from 'framer-motion';
import { areaDeRolagem } from './rolagem';

const FOLGA = 24;
const LIMITE_PARA_SUBIR = 0.35;
const LIMITE_PARA_DESFOCAR = 0.3;

export function useFolhaSobreposta() {
  const topoRef = useRef<HTMLDivElement>(null);
  const folhaRef = useRef<HTMLElement>(null);
  const [topoFixo, setTopoFixo] = useState(0);
  const [alturaFolha, setAlturaFolha] = useState(0);
  const [desfocado, setDesfocado] = useState(false);

  const cobertura = useMotionValue(0);
  const veu = useTransform(cobertura, [0, 1], [0, 0.7]);

  useEffect(() => {
    const topo = topoRef.current;
    const folha = folhaRef.current;
    const area = areaDeRolagem(topo);
    if (!topo || !folha || !area) return;

    let alvo = 16;
    let altura = area.clientHeight;
    let folhaNoConteudo = 0;
    let peDoTopo = 0;
    let desfocou = false;

    const destino = () => {
      const barra = area.querySelector('[data-barra-fixa]');
      const topoArea = area.getBoundingClientRect().top;
      return barra && getComputedStyle(barra).position === 'sticky' ? barra.getBoundingClientRect().bottom - topoArea + 12 : 16;
    };

    const medir = () => {
      alvo = destino();
      altura = area.clientHeight;
      folhaNoConteudo = folha.getBoundingClientRect().top - area.getBoundingClientRect().top + area.scrollTop;
      const topoTravado = Math.min(altura - topo.offsetHeight - FOLGA, alvo);
      peDoTopo = topoTravado + topo.offsetHeight;
      setTopoFixo(topoTravado);
      setAlturaFolha(altura - alvo - FOLGA);
    };

    const calcular = () => {
      const topoFolha = folhaNoConteudo - area.scrollTop;
      const inicio = Math.min(peDoTopo, altura);
      const c = inicio - alvo > 0 ? Math.min(Math.max((inicio - topoFolha) / (inicio - alvo), 0), 1) : 0;
      cobertura.set(c);
      const deveDesfocar = c > LIMITE_PARA_DESFOCAR;
      if (deveDesfocar !== desfocou) {
        desfocou = deveDesfocar;
        setDesfocado(deveDesfocar);
      }
      return { c, topoFolha };
    };

    let espera: ReturnType<typeof setTimeout> | undefined;
    const aoRolar = () => {
      calcular();
      clearTimeout(espera);
      espera = setTimeout(() => {
        const { c, topoFolha } = calcular();
        if (c <= 0.02 || c >= 0.98) return;
        const delta = c >= LIMITE_PARA_SUBIR ? topoFolha - alvo : topoFolha - Math.min(peDoTopo, altura);
        area.scrollTo({ top: area.scrollTop + delta, behavior: 'smooth' });
      }, 160);
    };

    medir();
    calcular();
    area.addEventListener('scroll', aoRolar, { passive: true });
    const observador = new ResizeObserver(() => { medir(); calcular(); });
    observador.observe(area);
    observador.observe(topo);
    return () => {
      clearTimeout(espera);
      area.removeEventListener('scroll', aoRolar);
      observador.disconnect();
    };
  }, [cobertura]);

  return {
    topoRef,
    folhaRef,
    estiloTopo: { position: 'sticky' as const, top: topoFixo },
    veu,
    desfocado,
    alturaFolha,
  };
}
