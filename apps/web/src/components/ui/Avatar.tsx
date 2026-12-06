import { usePreferencias } from "@/context/PreferenciasContext";

export default function ConteudoAvatar() {
    const { preferencias, iniciais } = usePreferencias();
    if (preferencias.foto) {
        return <img src={preferencias.foto} alt="" className="w-full h-full rounded-full object-cover" draggable={false} />;
    }
    return <>{iniciais}</>;
}
