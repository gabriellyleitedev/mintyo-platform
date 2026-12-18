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
import AberturaMarca from '@/site/componentes/AberturaMarca';
import { ABERTURA_SITE } from '@/site/componentes/sessaoAbertura';

export default function Inicio() {
  useRolagemSuave();
  useEffect(() => {
    document.documentElement.classList.add('rolagem-visivel');
    return () => document.documentElement.classList.remove('rolagem-visivel');
  }, []);
  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-svh bg-[#0b0e0c] text-white">
      <AberturaMarca chave={ABERTURA_SITE} />
      <Cabecalho />
      <VoltarAoTopo />
      <main>
        <Abertura />
        <Crescimento />
        <Solucoes />
        <Cortina fundo={<Produto />}>
          <Recursos />
          <Seguranca />
          <Planos />
          <Ajuda />
          <Rodape />
        </Cortina>
      </main>
    </div>
    </MotionConfig>
  );
}
