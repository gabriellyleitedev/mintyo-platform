import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import * as auth from '@/api/auth';
import { definirSessao, observarSessao, renovarSessao } from '@/api/client';
import type { UsuarioSessao } from '@/api/types';
import { apagarDadosDoUsuario, assumirDono } from '@/utils/storage';

type Estado = 'desconhecido' | 'verificando' | 'dentro' | 'fora';

interface AuthContextValue {
  estado: Estado;
  usuario: UsuarioSessao | null;
  /** Recupera a sessão pelo cookie, uma vez por carregamento da página */
  verificar: () => void;
  entrar: (email: string, senha: string) => Promise<void>;
  confirmarEmail: (email: string, codigo: string) => Promise<void>;
  sair: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [estado, setEstado] = useState<Estado>('desconhecido');
  const [usuario, setUsuario] = useState<UsuarioSessao | null>(null);
  const verificado = useRef(false);

  // Sem sessão, ou com outra pessoa, nada do usuário anterior fica na tela nem no navegador.
  useEffect(() => {
    observarSessao((sessao) => {
      if (!sessao || assumirDono(sessao.user.id)) {
        queryClient.clear();
        if (!sessao) apagarDadosDoUsuario();
      }
      setUsuario(sessao?.user ?? null);
      setEstado(sessao ? 'dentro' : 'fora');
    });
  }, [queryClient]);

  const verificar = useCallback(() => {
    if (verificado.current) return;
    verificado.current = true;
    setEstado('verificando');
    void renovarSessao();
  }, []);

  const entrar = useCallback(async (email: string, senha: string) => {
    verificado.current = true;
    definirSessao(await auth.entrar(email, senha));
  }, []);

  const confirmarEmail = useCallback(async (email: string, codigo: string) => {
    verificado.current = true;
    definirSessao(await auth.confirmarEmail(email, codigo));
  }, []);

  const sair = useCallback(async () => {
    await auth.sair().catch(() => undefined);
    definirSessao(null);
  }, []);

  const value = useMemo(
    () => ({ estado, usuario, verificar, entrar, confirmarEmail, sair }),
    [estado, usuario, verificar, entrar, confirmarEmail, sair],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = (): AuthContextValue => {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return contexto;
};
