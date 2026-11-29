import MarcaMintyo from './MarcaMintyo';

// Verde da marca conforme o fundo: Lima no escuro; Lima mais fechado no claro, para não sumir no branco.
const VERDE = { tema: 'text-marca', escuro: 'text-[#8ccf1d]', claro: 'text-[#5f9e0f]' } as const;

/**
 * Logo completa do Mintyo: o símbolo + o nome, com a folhinha no pingo do "i" e o "o" na cor da marca.
 * O tamanho vem do font-size (ex.: `text-[26px]`) e as letras seguem a cor do texto, então no app ela
 * acompanha o tema sozinha. `fundo` fixa o verde quando o fundo não muda com o tema (site, rodapé).
 */
export default function LogoMintyo({
  className = '',
  fundo = 'tema',
}: {
  className?: string;
  fundo?: keyof typeof VERDE;
}) {
  const verde = VERDE[fundo];
  return (
    <span
      role="img"
      aria-label="Mintyo"
      className={`inline-flex items-center gap-[0.025em] font-extrabold leading-none tracking-[-0.03em] whitespace-nowrap ${className}`}
      style={{ fontFamily: "'Sora', 'Inter', sans-serif" }}
    >
      <MarcaMintyo className={`h-[1.2em] w-[1.2em] shrink-0 ${verde}`} />
      <span aria-hidden>
        m
        <span className="relative inline-block">
          ı
          <svg
            viewBox="0 0 40 40"
            aria-hidden
            className={`absolute left-1/2 top-[-0.05em] h-[0.45em] w-[0.45em] -translate-x-[30%] ${verde}`}
          >
            <path d="M4 36 C 4 16, 16 4, 36 4 C 36 24, 24 36, 4 36 Z" fill="currentColor" />
          </svg>
        </span>
        nty<span className={verde}>o</span>
      </span>
    </span>
  );
}
