import { useLayoutEffect, useRef, useState } from "react";

// Faixa que a dock do celular cobre no fim da tela (mesmo pb-28 do Layout)
const RESERVA_DOCK_MOBILE = 112;

// Topo "sticky" que trava só depois de aparecer inteiro.
export function useTopoTravado<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    const [top, setTop] = useState(0);

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;

        // Painel que rola: o primeiro ancestral com overflow-y auto/scroll
        let painel: HTMLElement | null = el.parentElement;
        while (painel && !/(auto|scroll)/.test(getComputedStyle(painel).overflowY)) painel = painel.parentElement;
        const alvo = painel ?? document.documentElement;

        const medir = () => {
            const reserva = window.matchMedia("(min-width: 48rem)").matches ? 0 : RESERVA_DOCK_MOBILE;
            setTop(Math.min(0, alvo.clientHeight - el.offsetHeight - reserva));
        };

        medir();
        const observador = new ResizeObserver(medir);
        observador.observe(el);
        observador.observe(alvo);
        return () => observador.disconnect();
    }, []);

    return { ref, top };
}
