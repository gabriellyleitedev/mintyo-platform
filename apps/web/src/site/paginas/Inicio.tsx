import { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import Cabecalho from '@/site/secoes/Cabecalho';
import Abertura from '@/site/secoes/Abertura';
import Crescimento from '@/site/secoes/Crescimento';
import Solucoes from '@/site/secoes/Solucoes';
import Produto from '@/site/secoes/Produto';
import Recursos from '@/site/secoes/Recursos';
import Cortina from '@/site/componentes/Cortina';
import { useRolagemSuave } from '@/site/componentes/useRolagemSuave';
import VoltarAoTopo from '@/site/componentes/VoltarAoTopo';
import Seguranca from '@/site/secoes/Seguranca';
import Planos from '@/site/secoes/Planos';
import Ajuda from '@/site/secoes/Ajuda';
import Rodape from '@/site/secoes/Rodape';

// Página inicial do site (rota "/"). Sempre escura, independente do tema do painel.
// Fundo quase preto esverdeado (mesma família do fundo do painel).
export default function Inicio() {
  // links do menu e do rodapé deslizam até a seção (sem pular de uma vez)
  useRolagemSuave();
  // A LP é longa: mostra uma barra de rolagem fina (o resto do site continua sem)
  useEffect(() => {
    document.documentElement.classList.add('rolagem-visivel');
    return () => document.documentElement.classList.remove('rolagem-visivel');
  }, []);
  // reducedMotion="user": quem pede "reduzir movimento" no sistema não vê os
  // deslocamentos das animações de entrada
  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-svh bg-[#070a08] text-white">
      <Cabecalho />
      <VoltarAoTopo />
      <main>
        <Abertura />
        <Crescimento />
        <Solucoes />
        {/* Recursos sobe por cima do Produto como uma cortina */}
        <Cortina fundo={<Produto />}>
          <Recursos />
          <Seguranca />
          <Planos />
          <Ajuda />
          <Rodape />
        </Cortina>
        {/* Próximas seções: a definir (as versões de Segurança, Benefícios,
            Planos, Ajuda e Rodapé foram descartadas) */}
      </main>
    </div>
    </MotionConfig>
  );
}
