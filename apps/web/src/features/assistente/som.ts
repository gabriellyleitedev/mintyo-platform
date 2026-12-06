
let contexto: AudioContext | null = null;

function tocar(notas: number[]) {
  try {
    contexto ??= new AudioContext();
    const agora = contexto.currentTime;
    notas.forEach((freq, i) => {
      const osc = contexto!.createOscillator();
      const volume = contexto!.createGain();
      const inicio = agora + i * 0.09;
      osc.type = 'sine';
      osc.frequency.value = freq;
      volume.gain.setValueAtTime(0, inicio);
      volume.gain.linearRampToValueAtTime(0.18, inicio + 0.015);
      volume.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.28);
      osc.connect(volume).connect(contexto!.destination);
      osc.start(inicio);
      osc.stop(inicio + 0.3);
    });
  } catch {
    // sem áudio, segue em silêncio
  }
}

export const somLigar = () => tocar([660, 990]);
export const somDesligar = () => tocar([880, 587]);
