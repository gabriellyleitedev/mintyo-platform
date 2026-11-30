import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { ModoVoz } from '@/features/assistente/AssistenteContext';

// Núcleo da Mintyo: esfera de espinhos que ondula devagar e se agita quando ela ouve, pensa ou fala

const ESPINHOS = 10000;

/** Quanto a superfície ondula e a velocidade, por modo do Assistente */
const ENERGIA: Record<ModoVoz, { amplitude: number; velocidade: number }> = {
  parado: { amplitude: 0.13, velocidade: 1 },
  acordando: { amplitude: 0.18, velocidade: 1.6 },
  cumprimentando: { amplitude: 0.22, velocidade: 1.8 },
  ouvindo: { amplitude: 0.17, velocidade: 1.4 },
  pensando: { amplitude: 0.2, velocidade: 2.6 },
  falando: { amplitude: 0.25, velocidade: 2 },
};

// Simplex noise 3D (Ashima Arts, licença MIT)
const RUIDO = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}`;

const VERTEX = /* glsl */ `
attribute vec3 aDir;
uniform float uTempo;
uniform float uAmplitude;
varying vec3 vNormal;
varying vec3 vVista;
varying float vProfundidade;
${RUIDO}

// Raio da superfície em cada direção: duas camadas de ruído andando em sentidos diferentes
float raio(vec3 d) {
  float onda = snoise(d * 0.95 + vec3(0.0, uTempo * 0.22, uTempo * 0.13)) * 0.85
             + snoise(d * 1.9 - vec3(uTempo * 0.17)) * 0.15;
  return 1.0 + onda * uAmplitude;
}

vec3 perpendicular(vec3 v) {
  return normalize(cross(v, abs(v.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
}

void main() {
  vec3 d = normalize(aDir);
  vec3 t1 = perpendicular(d);
  vec3 t2 = cross(d, t1);
  vec3 centro = d * raio(d);

  // Normal da superfície ondulada (diferença finita): o espinho segue a curva, como no tecido
  vec3 dA = normalize(d + t1 * 0.03);
  vec3 dB = normalize(d + t2 * 0.03);
  vec3 n = normalize(cross(dA * raio(dA) - centro, dB * raio(dB) - centro));
  if (dot(n, d) < 0.0) n = -n;
  // Meio caminho entre o raio e a curva: os espinhos ficam alinhados, como no tecido
  n = normalize(mix(d, n, 0.55));

  vec3 b1 = perpendicular(n);
  mat3 base = mat3(b1, n, cross(b1, n));
  vec4 mv = modelViewMatrix * vec4(centro + base * position, 1.0);

  vNormal = normalize(normalMatrix * (base * normal));
  vVista = -mv.xyz;
  vProfundidade = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uCor;
uniform vec3 uLuz;
uniform float uBase;
uniform float uDifusa;
uniform float uPreenche;
uniform float uBrilho;
uniform float uBorda;
uniform float uSome;
varying vec3 vNormal;
varying vec3 vVista;
varying float vProfundidade;

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vVista);
  vec3 l = normalize(uLuz);
  float difusa = max(dot(n, l), 0.0);
  // Luz de preenchimento do outro lado: o lado da sombra não apaga
  float preenche = max(dot(n, normalize(vec3(0.7, -0.35, 0.6))), 0.0);
  float brilho = pow(max(dot(reflect(-l, n), v), 0.0), 24.0);
  float borda = pow(1.0 - max(dot(n, v), 0.0), 2.5);
  // As costas da esfera somem no fundo da página (transparente: serve para o tema claro e o escuro)
  float fundo = smoothstep(3.2, 4.4, vProfundidade);
  vec3 cor = uCor * (uBase + difusa * uDifusa + preenche * uPreenche) + vec3(brilho * uBrilho) + uCor * borda * uBorda;
  gl_FragColor = vec4(cor, 1.0 - fundo * uSome);
}`;

/** Prata no escuro (como a referência), com mais luz para brilhar sobre o preto; grafite no claro */
const TEMAS = {
  escuro: { cor: [0.92, 0.95, 0.93], base: 0.05, difusa: 0.85, preenche: 0.1, brilho: 0.75, borda: 0.38, some: 0.88 },
  claro: { cor: [0.2, 0.23, 0.21], base: 0.35, difusa: 0.68, preenche: 0, brilho: 0.18, borda: 0.14, some: 0.92 },
} as const;
export type TemaNucleo = keyof typeof TEMAS;

/** Pontos espalhados por igual na esfera (espiral de Fibonacci) */
function direcoes(total: number): Float32Array {
  const lista = new Float32Array(total * 3);
  const angulo = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < total; i++) {
    const y = 1 - (i / (total - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    lista.set([Math.cos(angulo * i) * r, y, Math.sin(angulo * i) * r], i * 3);
  }
  return lista;
}

export default function NucleoMintyo({ modo, tema = 'escuro' }: { modo: ModoVoz; tema?: TemaNucleo }) {
  const caixaRef = useRef<HTMLDivElement>(null);
  const modoRef = useRef(modo);
  useEffect(() => {
    modoRef.current = modo;
  }, [modo]);

  useEffect(() => {
    const caixa = caixaRef.current;
    if (!caixa) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return; // Sem WebGL: o palco fica só com o texto
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    caixa.appendChild(renderer.domElement);

    const cena = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    camera.position.z = 4.3;

    const espinho = new THREE.ConeGeometry(0.0095, 0.06, 4, 1);
    espinho.translate(0, 0.03, 0);
    const geometria = new THREE.InstancedBufferGeometry();
    geometria.index = espinho.index;
    geometria.setAttribute('position', espinho.getAttribute('position'));
    geometria.setAttribute('normal', espinho.getAttribute('normal'));
    geometria.setAttribute('aDir', new THREE.InstancedBufferAttribute(direcoes(ESPINHOS), 3));
    geometria.instanceCount = ESPINHOS;

    const uniforms = {
      uTempo: { value: 0 },
      uAmplitude: { value: ENERGIA.parado.amplitude },
      uCor: { value: new THREE.Color(...TEMAS[tema].cor) },
      uBase: { value: TEMAS[tema].base },
      uDifusa: { value: TEMAS[tema].difusa },
      uPreenche: { value: TEMAS[tema].preenche },
      uBrilho: { value: TEMAS[tema].brilho },
      uBorda: { value: TEMAS[tema].borda },
      uSome: { value: TEMAS[tema].some },
      uLuz: { value: new THREE.Vector3(-0.7, 0.85, 0.75) },
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true });
    const esfera = new THREE.Mesh(geometria, material);
    esfera.frustumCulled = false;
    esfera.rotation.x = 0.35;
    cena.add(esfera);

    const ajustar = () => {
      const lado = Math.max(caixa.clientWidth, 1);
      const altura = Math.max(caixa.clientHeight, 1);
      renderer.setSize(lado, altura, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      camera.aspect = lado / altura;
      camera.updateProjectionMatrix();
    };
    ajustar();
    const observaTamanho = new ResizeObserver(ajustar);
    observaTamanho.observe(caixa);

    const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let quadro = 0;
    let visivel = true;
    let antes = performance.now();
    let tempo = 0;
    let velocidade = 1;

    const desenhar = (agora: number) => {
      const dt = Math.min((agora - antes) / 1000, 0.05);
      antes = agora;
      const alvo = ENERGIA[modoRef.current];
      // Muda de energia aos poucos, sem tranco
      uniforms.uAmplitude.value += (alvo.amplitude - uniforms.uAmplitude.value) * Math.min(dt * 2.5, 1);
      velocidade += (alvo.velocidade - velocidade) * Math.min(dt * 2.5, 1);
      tempo += dt * velocidade;
      uniforms.uTempo.value = tempo;
      esfera.rotation.y += dt * 0.09 * velocidade;
      renderer.render(cena, camera);
      if (visivel && !parado) quadro = requestAnimationFrame(desenhar);
    };

    // Fora da tela, para de desenhar (bateria do celular)
    const observaTela = new IntersectionObserver(([entrada]) => {
      visivel = entrada.isIntersecting;
      cancelAnimationFrame(quadro);
      if (visivel && !parado) {
        antes = performance.now();
        quadro = requestAnimationFrame(desenhar);
      }
    });
    observaTela.observe(caixa);
    desenhar(antes);

    return () => {
      cancelAnimationFrame(quadro);
      observaTela.disconnect();
      observaTamanho.disconnect();
      espinho.dispose();
      geometria.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [tema]);

  return <div ref={caixaRef} aria-hidden="true" className="absolute inset-0" />;
}
