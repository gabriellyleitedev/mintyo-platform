import { useId } from 'react';

// Símbolo do Mintyo: a moeda com a folha de galhos vazada no meio (a folha é transparente de verdade,
// então funciona em qualquer fundo). A cor vem de `currentColor`.
export default function MarcaMintyo({ className }: { className?: string }) {
  const mascara = `mintyo-folha-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 120 120" aria-hidden className={className}>
      <defs>
        <mask id={mascara}>
          <rect width="120" height="120" fill="#fff" />
          <path d="M60 22 C 86 38, 88 74, 60 98 C 32 74, 34 38, 60 22 Z" fill="#000" />
          <path d="M60 42 L60 88 M60 64 L71 54 M60 77 L49 67" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        </mask>
      </defs>
      <circle cx="60" cy="60" r="54" fill="currentColor" mask={`url(#${mascara})`} />
    </svg>
  );
}
