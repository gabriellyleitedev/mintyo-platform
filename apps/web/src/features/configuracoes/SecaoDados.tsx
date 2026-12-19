import { useEffect, useRef, useState } from "react";
import { desligarNotificacao, ligarNotificacao, notificacaoLigada, temNotificacao } from "@/api/push";
import { useAuth } from "@/context/AuthContext";
import { BellOff, Database, Download, FileSpreadsheet, ShieldAlert, Trash2, Upload } from "lucide-react";
import toast from "react-hot-toast";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { useLancamentos } from "@/context/LancamentosContext";
import { useNotifications } from "@/context/NotificationContext";
import { usePreferencias } from "@/context/PreferenciasContext";
import { dataLocalISO } from "@/domain/datas";
import { lancamentosDaCopia, lancamentosParaCsv, lerBackup, montarBackup } from "@/domain/dados";
import { MODULOS_NOTIFICACAO } from "@/types/notificacao";
import { apagarDadosLocais, baixarArquivo, gravarDadosLocais, lerDadosLocais } from "@/utils/dadosLocais";
import { STORAGE_KEYS } from "@/utils/storage";
import { toastComDesfazer } from "@/features/lancamentos/desfazer";
import BotaoInstalar from "@/components/ui/BotaoInstalar";
import ExcluirConta from "./ExcluirConta";
import { Interruptor, Linha, Secao, estiloBotao, estiloBotaoPerigo } from "./pecas";

type Confirmacao = "restaurar" | "apagar-lancamentos" | "apagar-tudo";

function AvisosNoAparelho() {
    const { demo } = useAuth();
    const [ligado, setLigado] = useState(false);
    const suporta = temNotificacao();

    useEffect(() => { void notificacaoLigada().then(setLigado); }, []);

    const mudar = async (ligar: boolean) => {
        try {
            if (!ligar) { await desligarNotificacao(); setLigado(false); return; }
            const resultado = await ligarNotificacao();
            setLigado(resultado === "ligada");
            if (resultado === "negada") toast.error("O navegador bloqueou. Libere as notificações nas configurações do site.");
            if (resultado === "indisponivel") toast.error("As notificações ainda não estão configuradas no servidor.");
        } catch {
            toast.error("Não consegui ligar as notificações. Tente de novo.");
        }
    };

    const ajuda = demo
        ? "Disponível na sua própria conta."
        : suporta
            ? "Entradas, compras e contas, mesmo com a Mintyo fechada."
            : "Neste aparelho, adicione a Mintyo à tela de início para poder ligar.";

    return (
        <Linha rotulo="Notificações neste aparelho" ajuda={ajuda}>
            {!demo && suporta && <Interruptor ligado={ligado} aoMudar={(v) => void mudar(v)} rotulo="Notificações neste aparelho" />}
        </Linha>
    );
}

export function SecaoNotificacoes() {
    const { notificacoes, limparNotificacoes } = useNotifications();
    const total = MODULOS_NOTIFICACAO.reduce((soma, m) => soma + (notificacoes[m]?.length ?? 0), 0);

    return (
        <Secao id="notificacoes" icone={BellOff} titulo="Avisos" descricao="Os avisos no celular ou computador e os guardados no sino.">
            <AvisosNoAparelho />
            <Linha rotulo="Mintyo como app" ajuda="Ícone na tela de início ou na barra de tarefas.">
                <BotaoInstalar className={estiloBotao} />
            </Linha>
            <Linha rotulo="Limpar todos os avisos" ajuda={total > 0 ? `Você tem ${total} ${total === 1 ? "aviso guardado" : "avisos guardados"}.` : "Nenhum aviso guardado agora."}>
                <button
                    type="button"
                    disabled={total === 0}
                    onClick={() => { MODULOS_NOTIFICACAO.forEach(limparNotificacoes); toast.success("Avisos limpos"); }}
                    className={estiloBotao}
                >
                    <Trash2 size={15} /> Limpar avisos
                </button>
            </Linha>
        </Secao>
    );
}

export function SecaoDados() {
    const { lancamentos, substituirLancamentos, apagarTodos, restaurarVarios } = useLancamentos();
    const { preferencias } = usePreferencias();
    const arquivoRef = useRef<HTMLInputElement>(null);
    // A ação continua guardada depois de fechar, para o texto não sumir na animação de saída
    const [acao, setAcao] = useState<Confirmacao>("apagar-tudo");
    const [aberto, setAberto] = useState(false);
    const pedir = (a: Confirmacao) => { setAcao(a); setAberto(true); };
    const [restaurando, setRestaurando] = useState<Record<string, unknown> | null>(null);

    const hoje = dataLocalISO();
    const nomeArquivo = (preferencias.nomeNegocio || "mintyo").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mintyo";

    const baixarCopia = () => {
        const dados = { ...lerDadosLocais(), [STORAGE_KEYS.lancamentos]: lancamentos };
        baixarArquivo(`${nomeArquivo}-copia-${hoje}.json`, JSON.stringify(montarBackup(dados), null, 2), "application/json");
        toast.success("Cópia baixada. Guarde num lugar seguro.");
    };

    const baixarPlanilha = () => {
        if (lancamentos.length === 0) { toast.error("Ainda não há lançamentos para exportar"); return; }
        baixarArquivo(`${nomeArquivo}-lancamentos-${hoje}.csv`, lancamentosParaCsv(lancamentos), "text/csv;charset=utf-8");
        toast.success("Planilha baixada. Abre no Excel ou Google Planilhas.");
    };

    const escolherArquivo = async (arquivo: File | undefined) => {
        if (!arquivo) return;
        const backup = lerBackup(await arquivo.text());
        if (arquivoRef.current) arquivoRef.current.value = "";
        if (!backup) { toast.error("Esse arquivo não é uma cópia do Mintyo"); return; }
        setRestaurando(backup.dados);
        pedir("restaurar");
    };

    const trocarERecarregar = async (lista: Parameters<typeof substituirLancamentos>[0], depois: () => void) => {
        const aviso = toast.loading("Salvando...");
        const ok = await substituirLancamentos(lista);
        toast.dismiss(aviso);
        if (!ok) return;
        depois();
        window.location.reload();
    };

    const confirmarAcao = () => {
        setAberto(false);
        if (acao === "restaurar" && restaurando) {
            const copia = restaurando;
            void trocarERecarregar(lancamentosDaCopia(copia[STORAGE_KEYS.lancamentos]), () => gravarDadosLocais(copia));
        } else if (acao === "apagar-lancamentos") {
            void apagarTodos(false).then((ids) => {
                if (ids) toastComDesfazer(`${ids.length} ${ids.length === 1 ? "lançamento apagado" : "lançamentos apagados"}`, () => restaurarVarios(ids));
            });
        } else if (acao === "apagar-tudo") {
            void apagarTodos(true).then((ids) => {
                if (!ids) return;
                apagarDadosLocais();
                window.location.reload();
            });
        }
    };

    const textos: Record<Confirmacao, { titulo: string; mensagem: string; botao: string }> = {
        "restaurar": {
            titulo: "Usar esta cópia?",
            mensagem: "Os lançamentos, lembretes e preferências de agora serão trocados pelos da cópia. O que for mais novo que ela, inclusive o importado do banco, será apagado. Se quiser guardar os de agora, baixe uma cópia antes.",
            botao: "Usar cópia",
        },
        "apagar-lancamentos": {
            titulo: "Apagar todos os lançamentos?",
            mensagem: `Os ${lancamentos.length} lançamentos somem de todas as telas. Seu nome e preferências continuam. Dá para desfazer logo em seguida.`,
            botao: "Apagar lançamentos",
        },
        "apagar-tudo": {
            titulo: "Apagar tudo e começar do zero?",
            mensagem: "Os lançamentos da sua conta e os lembretes, avisos e preferências deste aparelho serão apagados. Não dá para desfazer, a não ser que você tenha uma cópia.",
            botao: "Apagar tudo",
        },
    };

    return (
        <>
            <Secao id="dados" icone={Database} titulo="Seus dados" descricao="Os lançamentos ficam salvos na sua conta. Lembretes e preferências ficam neste aparelho: faça uma cópia de vez em quando.">
                <Linha rotulo="Cópia de segurança" ajuda="Um arquivo com tudo o que você registrou. Serve para trocar de celular ou computador.">
                    <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={baixarCopia} className={estiloBotao}><Download size={15} /> Baixar cópia</button>
                        <button type="button" onClick={() => arquivoRef.current?.click()} className={estiloBotao}><Upload size={15} /> Usar uma cópia</button>
                        <input
                            ref={arquivoRef}
                            type="file"
                            accept="application/json,.json"
                            className="hidden"
                            onChange={(e) => void escolherArquivo(e.target.files?.[0])}
                        />
                    </div>
                </Linha>

                <Linha rotulo="Planilha dos lançamentos" ajuda="Para abrir no Excel ou mandar para o contador.">
                    <button type="button" onClick={baixarPlanilha} className={estiloBotao}><FileSpreadsheet size={15} /> Baixar planilha</button>
                </Linha>
            </Secao>

            <Secao id="apagar" icone={ShieldAlert} titulo="Apagar dados" descricao="Cuidado: o que sai daqui é apagado de verdade." perigo>
                <Linha rotulo="Apagar todos os lançamentos" ajuda="Mantém seu nome e preferências.">
                    <button type="button" disabled={lancamentos.length === 0} onClick={() => pedir("apagar-lancamentos")} className={`${estiloBotaoPerigo} disabled:opacity-40 disabled:cursor-not-allowed`}>
                        <Trash2 size={15} /> Apagar lançamentos
                    </button>
                </Linha>
                <Linha rotulo="Começar do zero" ajuda="Apaga os lançamentos da conta e o que está neste aparelho. A conta continua.">
                    <button type="button" onClick={() => pedir("apagar-tudo")} className={estiloBotaoPerigo}>
                        <Trash2 size={15} /> Apagar tudo
                    </button>
                </Linha>
                <ExcluirConta />
            </Secao>

            <ConfirmModal
                isOpen={aberto}
                title={textos[acao].titulo}
                message={textos[acao].mensagem}
                confirmLabel={textos[acao].botao}
                onConfirm={confirmarAcao}
                onCancel={() => { setAberto(false); setRestaurando(null); }}
            />
        </>
    );
}
