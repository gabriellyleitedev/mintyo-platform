import MarcaMintyo from './MarcaMintyo';

const VERDE = { tema: 'text-marca', escuro: 'text-[#8ccf1d]', claro: 'text-[#5f9e0f]' } as const;

export default function LogoMintyo({
  className = '',
  fundo = 'tema',
  animarPetala = false,
}: {
  className?: string;
  fundo?: keyof typeof VERDE;
  animarPetala?: boolean;
}) {
  const verde = VERDE[fundo];
  const letra = (ordem: number) =>
    animarPetala ? { className: 'logo-letra', style: { animationDelay: `${0.28 + ordem * 0.07}s` } } : {};
  return (
    <span
      role="img"
      aria-label="Mintyo"
      className={`inline-flex items-center gap-[0.025em] font-extrabold leading-none tracking-[-0.01em] whitespace-nowrap ${className}`}
      style={{ fontFamily: "'Sora', 'Inter', sans-serif" }}
    >
      <MarcaMintyo className={`h-[1.2em] w-[1.2em] shrink-0 ${verde} ${animarPetala ? 'logo-simbolo' : ''}`} />
      <span aria-hidden>
        <span {...letra(0)}>m</span>
        <span className={`relative inline-block ${animarPetala ? 'logo-letra' : ''}`} style={letra(1).style}>
          ı
          <svg
            viewBox="0 0 40 40"
            aria-hidden
            className={`absolute left-1/2 top-[-0.13em] h-[0.45em] w-[0.45em] -translate-x-[30%] ${verde} ${animarPetala ? 'petala-cai' : ''}`}
          >
            <path d="M4 36 C 4 16, 16 4, 36 4 C 36 24, 24 36, 4 36 Z" fill="currentColor" />
          </svg>
          {animarPetala && (
            <span
              aria-hidden
              className={`petala-puf absolute left-1/2 top-[-0.13em] h-[0.45em] w-[0.45em] -translate-x-[30%] rounded-full border-[0.04em] border-current ${verde}`}
            />
          )}
        </span>
        <span {...letra(2)}>n</span>
        <span {...letra(3)}>t</span>
        <span {...letra(4)}>y</span>
        <span className={`${verde} ${animarPetala ? 'logo-letra' : ''}`} style={letra(5).style}>o</span>
      </span>
    </span>
  );
}
