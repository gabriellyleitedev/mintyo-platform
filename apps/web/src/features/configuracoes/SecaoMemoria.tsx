import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BrainCircuit, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { buscarMemoria, esquecer, esquecerTudo, memoriaKey } from "@/api/assistente";
import { Linha, Secao, estiloBotaoPerigo } from "./pecas";

// O que a Mintyo sabe sobre você: os nomes e as anotações que ela guardou nas conversas. Tudo visível e apagável.
export function SecaoMemoria() {
    const queryClient = useQueryClient();
    const { data } = useQuery({ queryKey: memoriaKey, queryFn: buscarMemoria });
    const [confirmando, setConfirmando] = useState(false);
    // Status também muda (o nome dela some ao esquecer tudo)
    const atualizar = () => queryClient.invalidateQueries({ queryKey: ["assistente"] });

    const apagarUma = useMutation({
        mutationFn: esquecer,
        onSuccess: () => { void atualizar(); toast.success("Ela esqueceu"); },
        onError: (erro) => toast.error(erro.message),
    });
    const apagarTudo = useMutation({
        mutationFn: esquecerTudo,
        onSuccess: () => { void atualizar(); toast.success("Ela esqueceu tudo"); },
        onError: (erro) => toast.error(erro.message),
    });

    const anotacoes = data?.memories ?? [];
    const nomeDela = data?.assistantName || "Mintyo";

    return (
        <>
            <Secao id="memoria" icone={BrainCircuit} titulo="O que a Mintyo sabe sobre você" descricao="Ela guarda o que você conta nas conversas para lembrar na próxima. Nunca guarda documentos, cartões ou senhas.">
                <Linha rotulo="Ela te chama de" ajuda={'Para mudar, é só dizer: "me chama de ..."'}>
                    <span className="text-sm text-fg font-medium">{data?.name || "—"}</span>
                </Linha>
                <Linha rotulo="Você chama ela de" ajuda={'Para mudar, é só dizer: "vou te chamar de ..."'}>
                    <span className="text-sm text-fg font-medium">{nomeDela}</span>
                </Linha>
                <Linha rotulo="Anotações" ajuda={anotacoes.length ? `${anotacoes.length} ${anotacoes.length === 1 ? "coisa guardada" : "coisas guardadas"}` : "Ela ainda não guardou nada. Conte do seu negócio numa conversa."} empilhada>
                    {anotacoes.length > 0 && (
                        <ul className="flex flex-col gap-2">
                            {anotacoes.map((m) => (
                                <li key={m.id} className="flex items-center gap-3 rounded-xl bg-fg/[0.04] border border-line pl-3.5 pr-1.5 py-1.5">
                                    <span className="min-w-0 flex-1 text-sm text-fg">{m.content}</span>
                                    <button
                                        type="button"
                                        onClick={() => apagarUma.mutate(m.id)}
                                        disabled={apagarUma.isPending}
                                        aria-label={`Esquecer: ${m.content}`}
                                        className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-fg-muted hover:text-fg hover:bg-fg/[0.08] transition-colors disabled:opacity-40"
                                    >
                                        <X size={15} />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </Linha>
                <Linha rotulo="Esquecer tudo" ajuda="Apaga as anotações e o nome que você deu a ela. Como ela te chama continua.">
                    <button
                        type="button"
                        onClick={() => setConfirmando(true)}
                        disabled={!anotacoes.length && !data?.assistantName}
                        className={`${estiloBotaoPerigo} disabled:opacity-40 disabled:cursor-not-allowed`}
                    >
                        <Trash2 size={15} /> Esquecer tudo
                    </button>
                </Linha>
            </Secao>

            <ConfirmModal
                isOpen={confirmando}
                title="Esquecer tudo?"
                message={`A ${nomeDela} vai esquecer as ${anotacoes.length} anotações e voltar a se chamar Mintyo. Não dá para desfazer.`}
                confirmLabel="Esquecer tudo"
                onConfirm={() => { setConfirmando(false); apagarTudo.mutate(); }}
                onCancel={() => setConfirmando(false)}
            />
        </>
    );
}
