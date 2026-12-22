import type { ReactNode } from 'react';
import toast from 'react-hot-toast';
import { demoAtiva } from '@/demo/demo';

interface Props {
  mensagem: () => string;
  aoCobrar: () => void;
  className?: string;
  children: ReactNode;
}

/** Abre o WhatsApp com a mensagem pronta; na demonstração, só mostra a mensagem */
export default function LinkCobrar({ mensagem, aoCobrar, className, children }: Props) {
  return (
    <a
      href={`https://wa.me/?text=${encodeURIComponent(mensagem())}`}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={(e) => {
        if (demoAtiva()) {
          e.preventDefault();
          toast(`Na demonstração nada é enviado. A mensagem seria:\n\n“${mensagem()}”`, { duration: 9000, style: { whiteSpace: 'pre-line' } });
        }
        aoCobrar();
      }}
    >
      {children}
    </a>
  );
}
