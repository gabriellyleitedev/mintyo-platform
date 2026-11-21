import { usePreferencias } from "@/context/PreferenciasContext";

// Miolo do avatar: a foto de perfil, ou as iniciais quando não há foto.
export default function ConteudoAvatar() {
    const { preferencias, iniciais } = usePreferencias();
    if (preferencias.foto) {
        return <img src={preferencias.foto} alt="" className="w-full h-full rounded-full object-cover" draggable={false} />;
    }
    return <>{iniciais}</>;
}
