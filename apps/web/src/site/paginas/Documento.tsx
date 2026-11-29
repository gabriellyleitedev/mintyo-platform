import LogoMintyo from '@/site/componentes/LogoMintyo';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { DOCUMENTOS, type DocumentoId } from '@/site/documentos';
import { ROTAS_SITE } from '@/site/rotas';

// Páginas /termos e /privacidade.
export default function Documento({ id }: { id: DocumentoId }) {
  const doc = DOCUMENTOS[id];

  useEffect(() => {
    document.title = `${doc.titulo} · Mintyo`;
    window.scrollTo(0, 0);
  }, [doc]);

  return (
    <div className="min-h-svh bg-[#0b0e0c] text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link to={ROTAS_SITE.inicio} aria-label="Mintyo, voltar ao site"><LogoMintyo fundo="escuro" className="text-[24px] text-white" /></Link>
          <nav aria-label="Documentos" className="flex gap-5 text-[14px]">
            <Link to={ROTAS_SITE.termos} aria-current={id === 'termos' ? 'page' : undefined} className={id === 'termos' ? 'text-white' : 'text-white/60 hover:text-white'}>Termos</Link>
            <Link to={ROTAS_SITE.privacidade} aria-current={id === 'privacidade' ? 'page' : undefined} className={id === 'privacidade' ? 'text-white' : 'text-white/60 hover:text-white'}>Privacidade</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-20 pt-10">
        <h1 className="text-[34px] font-medium leading-tight tracking-[-0.03em] md:text-[44px]">{doc.titulo}</h1>
        <p className="mt-2 text-[14px] text-white/50">Atualizado em {doc.atualizado}</p>
        <p className="mt-6 text-[17px] leading-relaxed text-white/80">{doc.resumo}</p>
        {doc.secoes.map((secao) => (
          <section key={secao.titulo} className="mt-9">
            <h2 className="text-[20px] font-semibold tracking-[-0.01em]">{secao.titulo}</h2>
            {secao.paragrafos?.map((p) => <p key={p} className="mt-3 text-[16px] leading-relaxed text-white/70">{p}</p>)}
            {secao.itens && (
              <ul className="mt-3 list-disc space-y-2 pl-5 text-[16px] leading-relaxed text-white/70 marker:text-[#8ccf1d]">
                {secao.itens.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
          </section>
        ))}
      </main>
    </div>
  );
}
