
const ARQUIVO = '/site/notificacao.mp3';
const VOLUME = 0.7;

let audio: HTMLAudioElement | null = null;
let pronto = false;
const esperando = new Set<() => void>();

const EVENTOS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;

function tentarLiberar() {
  if (pronto || !audio) return;
  const el = audio;
  el.muted = true;
  el.play()
    .then(() => {
      el.pause();
      el.currentTime = 0;
      el.muted = false;
      if (pronto) return;
      pronto = true;
      EVENTOS.forEach((e) => window.removeEventListener(e, tentarLiberar));
      esperando.forEach((f) => f());
      esperando.clear();
    })
    .catch(() => { el.muted = false; /* ainda bloqueado: espera o próximo gesto */ });
}

if (typeof window !== 'undefined') {
  audio = new Audio(ARQUIVO);
  audio.preload = 'auto';
  audio.volume = VOLUME;
  EVENTOS.forEach((e) => window.addEventListener(e, tentarLiberar, { passive: true }));
}

export function aoLiberarSom(f: () => void) {
  if (pronto) { f(); return () => {}; }
  esperando.add(f);
  return () => { esperando.delete(f); };
}

export function tocarPlim() {
  if (!pronto || !audio || document.hidden) return;
  audio.currentTime = 0;
  void audio.play().catch(() => { /* bloqueado de novo: ignora */ });
}
