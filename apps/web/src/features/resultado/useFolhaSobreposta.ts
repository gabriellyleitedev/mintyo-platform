import { useEffect, useRef, useState } from 'react';
import { useMotionValue, useTransform } from 'framer-motion';
import { areaDeRolagem } from './rolagem';

/** Folga entre o fim do conteúdo de cima e o pé da tela quando ele trava */
const FOLGA = 24;
/** Soltou a rolagem com a folha mais alta que isso: ela termina de subir sozinha */
const LIMITE_PARA_SUBIR = 0.35;
/** Cobriu mais que isso: o conteúdo de trás desfoca (uma vez, não a cada quadro) */
const LIMITE_PARA_DESFOCAR = 0.3;

/**
 * Folha que sobe por cima do conteúdo (como a lista da tela de Lançamentos):
 * o conteúdo de cima trava quando o fim dele chega ao pé da tela, a folha passa por cima,
 * e o de trás some atrás de um véu e desfoca. Soltou no meio, a folha se ajeita:
 * sobe até ficar logo abaixo da barra fixa ou desce de volta.
 *
 * Desempenho (medido no build de produção): encolher/esmaecer o bloco de trás a cada quadro
 * levava a ~27 ms por quadro; com o bloco parado, véu de uma cor só e desfoque ligado uma vez,
 * fica em ~17 ms (60 fps).
 */
export function useFolhaSobreposta() {
  const topoRef = useRef<HTMLDivElement>(null);
  const folhaRef = useRef<HTMLElement>(null);
  const [topoFixo, setTopoFixo] = useState(0);
  const [alturaFolha, setAlturaFolha] = useState(0);
  const [desfocado, setDesfocado] = useState(false);

  const cobertura = useMotionValue(0);
  /** Opacidade do véu por cima do conteúdo de trás */
  const veu = useTransform(cobertura, [0, 1], [0, 0.7]);

  useEffect(() => {
    const topo = topoRef.current;
    const folha = folhaRef.current;
    const area = areaDeRolagem(topo);
    if (!topo || !folha || !area) return;

    // Medidas que só mudam quando a tela muda de tamanho: guardadas, não refeitas a cada rolagem
    let alvo = 16;
    let altura = area.clientHeight;
    let folhaNoConteudo = 0;
    /** Onde fica o pé do conteúdo de cima quando ele está travado */
    let peDoTopo = 0;
    let desfocou = false;

    /** Onde a folha para: logo abaixo da barra fixa (abas e mês) */
    const destino = () => {
      const barra = area.querySelector('[data-barra-fixa]');
      const topoArea = area.getBoundingClientRect().top;
      return barra && getComputedStyle(barra).position === 'sticky' ? barra.getBoundingClientRect().bottom - topoArea + 12 : 16;
    };

    const medir = () => {
      alvo = destino();
      altura = area.clientHeight;
      // Posição da folha dentro do conteúdo rolável (não muda com a rolagem)
      folhaNoConteudo = folha.getBoundingClientRect().top - area.getBoundingClientRect().top + area.scrollTop;
      // Conteúdo maior que a tela: trava quando o pé dele chega ao pé da tela (topo negativo).
      // Conteúdo que cabe (tela alta, ex. iPad Pro em pé): trava logo abaixo da barra, sem descer.
      const topoTravado = Math.min(altura - topo.offsetHeight - FOLGA, alvo);
      peDoTopo = topoTravado + topo.offsetHeight;
      setTopoFixo(topoTravado);
      setAlturaFolha(altura - alvo - FOLGA);
    };

    /** 0 = folha ainda não encostou no conteúdo de cima, 1 = folha cobrindo tudo, no lugar dela */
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
    /** O conteúdo de cima trava no lugar */
    estiloTopo: { position: 'sticky' as const, top: topoFixo },
    /** Opacidade do véu (uma camada de cor só, barata de animar) */
    veu,
    /** Liga o desfoque do conteúdo de trás (muda só ao cruzar o limite) */
    desfocado,
    /** A folha ocupa a tela toda quando chega no lugar */
    alturaFolha,
  };
}
