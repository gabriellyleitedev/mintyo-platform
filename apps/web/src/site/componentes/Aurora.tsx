import { useEffect, useRef } from 'react';
import { cn } from '@/site/componentes/cn';

const VERTEX = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTempo;
uniform vec2 uMouse;

float sorte(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sorte(i), sorte(i + vec2(1, 0)), f.x), mix(sorte(i + vec2(0, 1)), sorte(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspecto = uRes.x / uRes.y;
  vec2 p = vec2((uv.x - 0.5) * aspecto, uv.y - 0.5);
  vec2 m = vec2((uMouse.x - 0.5) * aspecto, 0.5 - uMouse.y);
  float perto = exp(-dot(p - m, p - m) * 9.0);
  float t = uTempo * 0.22;

  vec3 fundo = vec3(0.043, 0.055, 0.047);
  vec3 musgo = vec3(0.11, 0.26, 0.03);
  vec3 lima = vec3(0.55, 0.81, 0.11);
  vec3 claro = vec3(0.86, 1.0, 0.56);
  vec3 cor = fundo;

  for (int i = 0; i < 4; i++) {
    float n = float(i) * 1.7;
    float x = p.x * (0.9 + n * 0.11) + n * 2.7;
    float torcer = ruido(vec2(x * 1.3 - t, n + t * 0.7)) - 0.5;
    float y = -0.27 + 0.05 * sin(n * 1.9)
      + 0.15 * sin(x * 1.7 + t * (1.0 + n * 0.17) + torcer * 2.6)
      + torcer * 0.22
      + 0.2 * p.x * p.x * 0.5;
    y += (m.y - y) * perto * 0.55;
    float d = p.y - y;
    float fio = 0.0016 / (abs(d) + 0.0022);
    float veu = exp(-abs(d) * 13.0) * (d < 0.0 ? 1.0 : 0.45);
    float pulso = 0.55 + 0.45 * sin(x * 2.3 - t * 5.0 + n * 2.1);
    vec3 tom = mix(musgo, lima, 0.5 + 0.5 * sin(n * 1.3 + x));
    cor += tom * veu * 0.13 * pulso;
    cor += mix(lima, claro, pulso * pulso) * fio * pulso * (0.55 + 0.8 * perto);
  }

  vec2 borda = min(uv, 1.0 - uv) * vec2(aspecto, 1.0);
  float onda = ruido(vec2(atan(p.y, p.x) * 3.0, uTempo * 1.6));
  float aura = exp(-min(borda.x, borda.y) * (36.0 - 14.0 * onda));
  cor += mix(lima, claro, onda) * aura * (0.26 + 0.08 * sin(uTempo * 1.4));

  cor += lima * perto * 0.05;
  cor *= 1.0 - 0.5 * smoothstep(0.05, 0.5, p.y) * smoothstep(0.9, 0.0, abs(p.x));
  cor += (sorte(gl_FragCoord.xy + fract(uTempo)) - 0.5) * 0.025;
  gl_FragColor = vec4(cor, 1.0);
}
`;

export default function Aurora({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext('webgl', { antialias: false });
    if (!canvas || !gl) return;

    const programa = gl.createProgram();
    const shaders = [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].map(([tipo, codigo]) => {
      const shader = gl.createShader(tipo as number)!;
      gl.shaderSource(shader, codigo as string);
      gl.compileShader(shader);
      gl.attachShader(programa, shader);
      return shader;
    });
    gl.linkProgram(programa);
    if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) {
      console.warn('[Aurora]', gl.getProgramInfoLog(programa), shaders.map((s) => gl.getShaderInfoLog(s)));
      return;
    }
    gl.useProgram(programa);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const posicao = gl.getAttribLocation(programa, 'a_pos');
    gl.enableVertexAttribArray(posicao);
    gl.vertexAttribPointer(posicao, 2, gl.FLOAT, false, 0, 0);

    const u = (nome: string) => gl.getUniformLocation(programa, nome);
    const uniformes = { res: u('uRes'), tempo: u('uTempo'), mouse: u('uMouse') };
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const alvo = { x: 0.5, y: 1.4 };
    const mouse = { x: 0.5, y: 1.4 };

    const redimensionar = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    const desenhar = (tempo: number) => {
      mouse.x += (alvo.x - mouse.x) * 0.07;
      mouse.y += (alvo.y - mouse.y) * 0.07;
      gl.uniform2f(uniformes.res, canvas.width, canvas.height);
      gl.uniform1f(uniformes.tempo, tempo);
      gl.uniform2f(uniformes.mouse, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    let quadro = 0;
    const loop = (agora: number) => {
      desenhar(agora / 1000);
      quadro = requestAnimationFrame(loop);
    };
    const aoMover = (e: PointerEvent) => {
      const caixa = canvas.getBoundingClientRect();
      alvo.x = (e.clientX - caixa.left) / caixa.width;
      alvo.y = (e.clientY - caixa.top) / caixa.height;
    };

    redimensionar();
    const tamanho = new ResizeObserver(() => {
      redimensionar();
      if (semMovimento) desenhar(4);
    });
    tamanho.observe(canvas);
    const tela = new IntersectionObserver(([entrada]) => {
      cancelAnimationFrame(quadro);
      if (entrada.isIntersecting && !semMovimento) quadro = requestAnimationFrame(loop);
    });
    tela.observe(canvas);
    window.addEventListener('pointermove', aoMover, { passive: true });

    return () => {
      cancelAnimationFrame(quadro);
      tamanho.disconnect();
      tela.disconnect();
      window.removeEventListener('pointermove', aoMover);
      gl.deleteBuffer(buffer);
      shaders.forEach((s) => gl.deleteShader(s));
      gl.deleteProgram(programa);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={cn('block h-full w-full', className)} />;
}
