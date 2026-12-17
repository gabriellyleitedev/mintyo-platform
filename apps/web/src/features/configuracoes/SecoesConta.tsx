import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Crop, ImagePlus, Moon, Store, Sun, Trash2, UserRound } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import toast from "react-hot-toast";
import { buscarNegocio, negocioKey, salvarNegocio, type Negocio, type Porte, type Publico } from "@/api/negocio";
import { usePreferencias } from "@/context/PreferenciasContext";
import { useTheme, type Tema } from "@/context/ThemeContext";
import { boasVindas, type Saudacao } from "@/domain/preferencias";
import ConteudoAvatar from "@/components/ui/Avatar";
import { MENSAGENS_ERRO_IMAGEM, abrirFoto, carregarImagem } from "@/utils/imagem";
import EditorFoto from "./EditorFoto";
import { Linha, Secao, Segmentado, estiloBotao, estiloCampo } from "./pecas";

const OPCOES_SAUDACAO: { valor: Saudacao; rotulo: string }[] = [
    { valor: "a", rotulo: "Bem-vinda" },
    { valor: "o", rotulo: "Bem-vindo" },
    { valor: "neutro", rotulo: "Boas-vindas" },
];

export function SecaoPerfil() {
    const { preferencias: p, atualizarPreferencias } = usePreferencias();
    const galeriaRef = useRef<HTMLInputElement>(null);
    const cameraRef = useRef<HTMLInputElement>(null);
    const [carregando, setCarregando] = useState(false);
    // Foto aberta no editor (posicionar e aproximar antes de salvar)
    const [editando, setEditando] = useState<HTMLImageElement | null>(null);

    const escolherFoto = async (arquivo: File | undefined) => {
        if (!arquivo) return;
        setCarregando(true);
        const r = await abrirFoto(arquivo);
        setCarregando(false);
        if (galeriaRef.current) galeriaRef.current.value = "";
        if (cameraRef.current) cameraRef.current.value = "";
        if (!r.ok) { toast.error(MENSAGENS_ERRO_IMAGEM[r.erro]); return; }
        setEditando(r.img);
    };

    const ajustarAtual = async () => {
        if (!p.foto) return;
        try { setEditando(await carregarImagem(p.foto)); } catch { toast.error(MENSAGENS_ERRO_IMAGEM["nao-abriu"]); }
    };

    const salvarFoto = (foto: string) => {
        setEditando(null);
        if (!foto) { toast.error(MENSAGENS_ERRO_IMAGEM["nao-abriu"]); return; }
        atualizarPreferencias({ foto });
        toast.success("Foto atualizada");
    };

    const entradaArquivo = (ref: typeof galeriaRef, camera: boolean) => (
        <input
            ref={ref}
            type="file"
            accept="image/*"
            capture={camera ? "user" : undefined}
            className="hidden"
            onChange={(e) => void escolherFoto(e.target.files?.[0])}
        />
    );

    return (
        <Secao id="perfil" icone={UserRound} titulo="Perfil" descricao="Como o Mintyo te chama nas telas e avisos.">
            <div className="py-4 first:pt-0 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex items-center gap-4 min-w-0 flex-1">
                    <button
                        type="button"
                        onClick={() => galeriaRef.current?.click()}
                        aria-label={p.foto ? "Trocar foto de perfil" : "Colocar foto de perfil"}
                        className="group relative w-20 h-20 shrink-0 rounded-full p-[2.5px] bg-gradient-to-br from-[#a3e635] to-[#3f6b0a] cursor-pointer"
                    >
                        <span className="w-full h-full rounded-full bg-surface flex items-center justify-center text-marca text-xl font-semibold overflow-hidden">
                            <ConteudoAvatar />
                        </span>
                        <span className="absolute inset-[2.5px] rounded-full bg-black/45 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity">
                            <Camera size={20} />
                        </span>
                        <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#8ccf1d] text-brand-ink border-2 border-card flex items-center justify-center">
                            {carregando
                                ? <motion.span className="w-3 h-3 rounded-full border-2 border-black/20 border-t-black/70" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.6, ease: "linear" }} />
                                : <Camera size={13} />}
                        </span>
                    </button>
                    <div className="min-w-0">
                        <p className="text-base font-medium text-fg truncate">Olá, {p.apelido || p.nomeCompleto || "você"}!</p>
                        <p className="text-xs text-fg-subtle">{boasVindas(p.saudacao)} de volta · é assim que aparece</p>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => galeriaRef.current?.click()} className={estiloBotao}>
                        <ImagePlus size={15} /> {p.foto ? "Trocar foto" : "Escolher foto"}
                    </button>
                    <button type="button" onClick={() => cameraRef.current?.click()} className={`${estiloBotao} md:hidden`}>
                        <Camera size={15} /> Tirar foto
                    </button>
                    {p.foto && (
                        <button type="button" onClick={() => void ajustarAtual()} className={estiloBotao}>
                            <Crop size={15} /> Ajustar
                        </button>
                    )}
                    {p.foto && (
                        <button type="button" onClick={() => atualizarPreferencias({ foto: "" })} aria-label="Tirar a foto" className={`${estiloBotao} px-3`}>
                            <Trash2 size={15} />
                        </button>
                    )}
                </div>
                {entradaArquivo(galeriaRef, false)}
                {entradaArquivo(cameraRef, true)}
            </div>

            <AnimatePresence>
                {editando && <EditorFoto key={editando.src} img={editando} aoSalvar={salvarFoto} aoCancelar={() => setEditando(null)} />}
            </AnimatePresence>

            <Linha rotulo="Seu nome" htmlFor="cfg-nome" empilhada>
                <input
                    id="cfg-nome"
                    autoComplete="name"
                    className={estiloCampo}
                    placeholder="Nome e sobrenome"
                    value={p.nomeCompleto}
                    onChange={(e) => atualizarPreferencias({ nomeCompleto: e.target.value })}
                />
            </Linha>

            <Linha rotulo="Como quer ser chamado(a)?" ajuda="Aparece no “Olá” do começo." htmlFor="cfg-apelido" empilhada>
                <input
                    id="cfg-apelido"
                    autoComplete="nickname"
                    className={estiloCampo}
                    placeholder="Ex.: Gabi"
                    value={p.apelido}
                    onChange={(e) => atualizarPreferencias({ apelido: e.target.value })}
                />
            </Linha>

            <Linha rotulo="Como o Mintyo te cumprimenta" ajuda="Escolha a forma que combina com você.">
                <Segmentado id="saudacao" rotulo="Saudação" valor={p.saudacao} opcoes={OPCOES_SAUDACAO} aoMudar={(saudacao) => atualizarPreferencias({ saudacao })} />
            </Linha>
        </Secao>
    );
}

const PORTES = [
    { valor: "MEI", rotulo: "MEI" },
    { valor: "ME", rotulo: "ME" },
    { valor: "EPP", rotulo: "EPP" },
    { valor: "OTHER", rotulo: "Outro" },
] as const;

const PUBLICOS = [
    { valor: "PEOPLE", rotulo: "Pessoas" },
    { valor: "COMPANIES", rotulo: "Empresas" },
    { valor: "BOTH", rotulo: "Os dois" },
] as const;

const USOS = [
    { valor: "BUSINESS", rotulo: "Empresa" },
    { valor: "PERSONAL", rotulo: "Pessoal" },
] as const;

function SobreONegocio({ inicial, pessoal }: { inicial: Negocio; pessoal: boolean }) {
    const queryClient = useQueryClient();
    const [ramo, setRamo] = useState(inicial.businessType ?? "");
    const [cidade, setCidade] = useState(inicial.city ?? "");
    const [porte, setPorte] = useState<Porte | "">(inicial.businessSize ?? "");
    const [publico, setPublico] = useState<Publico | "">(inicial.audience ?? "");

    const salvar = useMutation({
        mutationFn: salvarNegocio,
        onSuccess: (dados) => { queryClient.setQueryData(negocioKey, dados); toast.success("Salvo"); },
        onError: (erro) => toast.error(erro.message),
    });
    const guardarTexto = (campo: "businessType" | "city", valor: string, antes: string | null) => {
        if (valor.trim() !== (antes ?? "")) salvar.mutate({ [campo]: valor });
    };
    const alternar = <T extends string>(atual: T | "", novo: T, campo: "businessSize" | "audience", mudar: (v: T | "") => void) => {
        const proximo = atual === novo ? "" : novo;
        mudar(proximo);
        salvar.mutate({ [campo]: proximo || null });
    };
    const apagarTudo = () => {
        setRamo(""); setCidade(""); setPorte(""); setPublico("");
        salvar.mutate({ businessType: "", city: "", businessSize: null, audience: null });
    };
    const temAlgo = Boolean(ramo || cidade || porte || publico);

    return (
        <>
            {!pessoal && (
            <Linha rotulo="Ramo" ajuda="Opcional. Ex.: padaria, clínica, loja de roupas." htmlFor="cfg-ramo" empilhada>
                <input id="cfg-ramo" maxLength={60} className={estiloCampo} placeholder="Ex.: Padaria" value={ramo} onChange={(e) => setRamo(e.target.value)} onBlur={() => guardarTexto("businessType", ramo, inicial.businessType)} />
            </Linha>
            )}
            <Linha rotulo="Cidade" ajuda="Opcional. Só o nome que você escrever, nunca a sua localização." htmlFor="cfg-cidade" empilhada>
                <input id="cfg-cidade" maxLength={60} className={estiloCampo} placeholder="Ex.: São Paulo" value={cidade} onChange={(e) => setCidade(e.target.value)} onBlur={() => guardarTexto("city", cidade, inicial.city)} />
            </Linha>
            {!pessoal && (
            <>
            <Linha rotulo="Porte" ajuda="Toque de novo para tirar.">
                <Segmentado id="porte" rotulo="Porte" valor={porte as Porte} opcoes={PORTES} aoMudar={(v) => alternar(porte, v, "businessSize", setPorte)} />
            </Linha>
            <Linha rotulo="Você vende para" ajuda="Toque de novo para tirar.">
                <Segmentado id="publico" rotulo="Você vende para" valor={publico as Publico} opcoes={PUBLICOS} aoMudar={(v) => alternar(publico, v, "audience", setPublico)} />
            </Linha>
            </>
            )}
            <p className="text-xs leading-relaxed text-fg-subtle">
                A Mintyo usa isso só para responder melhor. Ele vai junto com as suas perguntas para o serviço de IA que gera as respostas, e só o que você preencheu.
                {temAlgo && (
                    <button type="button" onClick={apagarTudo} className="ml-1 cursor-pointer underline underline-offset-2 hover:text-fg">
                        Apagar tudo
                    </button>
                )}
            </p>
        </>
    );
}

export function SecaoNegocio() {
    const queryClient = useQueryClient();
    const { preferencias: p, atualizarPreferencias } = usePreferencias();
    const { data: negocio } = useQuery({ queryKey: negocioKey, queryFn: buscarNegocio });
    const trocarUso = useMutation({
        mutationFn: salvarNegocio,
        onSuccess: (dados) => { queryClient.setQueryData(negocioKey, dados); toast.success("Salvo"); },
        onError: (erro) => toast.error(erro.message),
    });
    const pessoal = negocio?.usage === "PERSONAL";

    return (
        <Secao id="negocio" icone={Store} titulo={pessoal ? "Seu uso" : "Sua empresa"} descricao={pessoal ? "A Mintyo cuida do seu dinheiro pessoal, e a Mint fala disso com você." : "Como a sua empresa aparece no Mintyo e o que ela pode contar à Mint."}>
            {negocio && (
                <Linha rotulo="Usar a Mintyo para" ajuda="A Mint ajusta a conversa: empresa fala de vendas e caixa; pessoal, de gastos, fatura e sobra do mês.">
                    <Segmentado id="uso" rotulo="Usar a Mintyo para" valor={negocio.usage} opcoes={USOS} aoMudar={(v) => v !== negocio.usage && trocarUso.mutate({ usage: v })} />
                </Linha>
            )}
            {!pessoal && (
            <Linha rotulo="Nome da empresa" ajuda="Opcional. Aparece embaixo do seu nome no menu." htmlFor="cfg-negocio" empilhada>
                <input
                    id="cfg-negocio"
                    autoComplete="organization"
                    className={estiloCampo}
                    placeholder="Ex.: Studio Vila"
                    value={p.nomeNegocio}
                    onChange={(e) => atualizarPreferencias({ nomeNegocio: e.target.value })}
                />
            </Linha>
            )}
            {negocio && <SobreONegocio inicial={negocio} pessoal={pessoal} />}
        </Secao>
    );
}

const TEMAS: { tema: Tema; rotulo: string; icone: typeof Sun; fundo: string; barra: string; cartao: string }[] = [
    { tema: "light", rotulo: "Claro", icone: Sun, fundo: "bg-[#f4f6f4]", barra: "bg-[#8ccf1d]", cartao: "bg-white border-black/10" },
    { tema: "dark", rotulo: "Escuro", icone: Moon, fundo: "bg-[#0b0d0c]", barra: "bg-[#8ccf1d]", cartao: "bg-[#1a1d1b] border-white/10" },
];

export function SecaoAparencia() {
    const { tema, setTema } = useTheme();

    return (
        <Secao id="aparencia" icone={Sun} titulo="Aparência" descricao="Escolha como o Mintyo fica na tela.">
            <div role="radiogroup" aria-label="Tema" className="grid grid-cols-2 gap-3">
                {TEMAS.map(({ tema: t, rotulo, icone: Icone, fundo, barra, cartao }) => {
                    const ativo = tema === t;
                    return (
                        <button
                            key={t}
                            type="button"
                            role="radio"
                            aria-checked={ativo}
                            onClick={() => setTema(t)}
                            className={`group text-left rounded-2xl border-2 p-2 transition-colors cursor-pointer ${ativo ? "border-[#8ccf1d]" : "border-line hover:border-fg/20"}`}
                        >
                            <div aria-hidden="true" className={`h-24 rounded-xl ${fundo} p-2.5 flex gap-2 overflow-hidden`}>
                                <div className={`w-6 rounded-md border ${cartao}`} />
                                <div className="flex-1 flex flex-col gap-1.5">
                                    <div className={`h-2 w-1/2 rounded-full ${barra} opacity-80`} />
                                    <div className={`flex-1 rounded-md border ${cartao}`} />
                                    <div className="flex gap-1.5 h-4">
                                        <div className={`flex-1 rounded-md border ${cartao}`} />
                                        <div className={`flex-1 rounded-md border ${cartao}`} />
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 px-1 pt-2.5 pb-0.5">
                                <Icone size={15} className={ativo ? "text-marca" : "text-fg-muted"} />
                                <span className="text-sm font-medium text-fg">{rotulo}</span>
                                <span className={`ml-auto w-4 h-4 rounded-full border-2 flex items-center justify-center ${ativo ? "border-[#8ccf1d]" : "border-fg/25"}`}>
                                    {ativo && <span className="w-2 h-2 rounded-full bg-[#8ccf1d]" />}
                                </span>
                            </div>
                        </button>
                    );
                })}
            </div>
        </Secao>
    );
}
