import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/site/componentes/cn';
import { BOTOES } from '@/site/textos';
import { ROTAS_SITE } from '@/site/rotas';

export default function BotaoDemo({ className }: { className?: string }) {
  return (
    <Link to={ROTAS_SITE.demo} className={cn('group flex h-12 items-center gap-5 rounded-full bg-white pl-6 pr-1.5 text-[14px] font-medium text-[#04210c]', className)}>
      {BOTOES.verDemo}
      <span className="grid h-9 w-9 place-items-center rounded-full bg-[#8ccf1d] transition-transform duration-300 group-hover:rotate-45">
        <ArrowUpRight size={17} />
      </span>
    </Link>
  );
}
