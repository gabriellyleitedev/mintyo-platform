import { useState } from "react";
import { UserX } from "lucide-react";
import toast from "react-hot-toast";
import { excluirConta } from "@/api/auth";
import { ApiError } from "@/api/client";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { useAuth } from "@/context/AuthContext";
import { Linha, estiloBotaoPerigo, estiloCampo } from "./pecas";

// Excluir a conta de vez. A API pede a senha de novo: uma sessão aberta sozinha não basta.
export default function ExcluirConta() {
    const { demo, sair } = useAuth();
    const [aberto, setAberto] = useState(false);
    const [senha, setSenha] = useState("");
    const [erro, setErro] = useState("");
    const [enviando, setEnviando] = useState(false);

    if (demo) return null;

    const fechar = () => { if (enviando) return; setAberto(false); setSenha(""); setErro(""); };

    const confirmar = async () => {
        if (enviando) return;
        if (!senha) return setErro("Digite a sua senha");
        setEnviando(true);
        setErro("");
        try {
            await excluirConta(senha);
        } catch (falha) {
            setErro(falha instanceof ApiError ? falha.message : "Algo deu errado. Tente de novo.");
            setSenha("");
            setEnviando(false);
            return;
        }
        toast.success("Conta excluída");
        // A conta não existe mais: só limpa o cookie e o que ficou neste aparelho
        await sair();
    };

    return (
        <>
            <Linha rotulo="Excluir minha conta" ajuda="Apaga a conta e todos os lançamentos de vez. Baixe uma cópia antes, se quiser guardar.">
                <button type="button" onClick={() => setAberto(true)} className={estiloBotaoPerigo}><UserX size={15} /> Excluir conta</button>
            </Linha>
            <ConfirmModal
                isOpen={aberto}
                title="Excluir a conta de vez?"
                message="A conta e todos os lançamentos serão apagados. Não dá para desfazer."
                confirmLabel={enviando ? "Excluindo..." : "Excluir conta"}
                onConfirm={() => void confirmar()}
                onCancel={fechar}
            >
                <input
                    type="password"
                    autoComplete="current-password"
                    aria-label="Sua senha"
                    placeholder="Sua senha"
                    maxLength={128}
                    value={senha}
                    disabled={enviando}
                    onChange={(e) => { setSenha(e.target.value); setErro(""); }}
                    onKeyDown={(e) => { if (e.key === "Enter") void confirmar(); }}
                    className={`${estiloCampo} mt-4`}
                />
                <p role="alert" className="mt-2 min-h-5 text-[13px] text-red-400">{erro}</p>
            </ConfirmModal>
        </>
    );
}
