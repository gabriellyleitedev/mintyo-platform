// Luz branca bem discreta no topo das páginas (antes verde; o Lima ficou só para acentos)
export default function GlowTopo() {
  return (
    <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-22 bg-gradient-to-r from-transparent via-white/[0.06] to-transparent blur-[60px] -rotate-12" />
  );
}
