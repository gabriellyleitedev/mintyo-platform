import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import * as auth from '@/api/auth';
import { definirSessao, observarSessao, renovarSessao } from '@/api/client';
import type { Sessao, UsuarioSessao } from '@/api/types';
import { SESSAO_DEMO, demoAtiva, demoMarcada, desligarDemo, ligarDemo } from '@/demo/demo';
import { apagarDadosDoUsuario, assumirDono } from '@/utils/storage';

type Estado = 'desconhecido' | 'verificando' | 'dentro' | 'fora' | 'erro';

interface AuthContextValue {
  estado: Estado;
  usuario: UsuarioSessao | null;
  /** Recupera a sessão pelo cookie, uma vez por carregamento da página; depois de um erro, tenta de novo */
  verificar: () => void;
  entrar: (email: string, senha: string) => Promise<void>;
  confirmarEmail: (email: string, codigo: string, senha: string) => Promise<void>;
  sair: () => Promise<void>;
  /** Painel com dados de exemplo, sem conta e sem API */
  demo: boolean;
  iniciarDemo: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [estado, setEstado] = useState<Estado>('desconhecido');
  const [usuario, setUsuario] = useState<UsuarioSessao | null>(null);
  const verificado = useRef(false);

  // Sem sessão, ou com outra pessoa, nada do usuário anterior fica na tela nem no navegador.
  // Antes dos efeitos das telas: a demonstração avisa a sessão na hora, sem esperar a rede
  useLayoutEffect(() => {
    observarSessao((sessao) => {
      if (!sessao || assumirDono(sessao.user.id)) {
        queryClient.clear();
        if (!sessao) apagarDadosDoUsuario();
      }
      setUsuario(sessao?.user ?? null);
      setEstado(sessao ? 'dentro' : 'fora');
    });
  }, [queryClient]);

  const iniciarDemo = useCallback(() => {
    verificado.current = true;
    ligarDemo();
    definirSessao(SESSAO_DEMO);
  }, []);

  // Login de verdade encerra a demonstração, sem deixar nada dela na tela
  const assumirSessao = useCallback((sessao: Sessao) => {
    verificado.current = true;
    if (demoAtiva()) {
      desligarDemo();
      queryClient.clear();
    }
    definirSessao(sessao);
  }, [queryClient]);

  const verificar = useCallback(() => {
    if (verificado.current) return;
    if (demoMarcada()) return iniciarDemo();
    verificado.current = true;
    setEstado('verificando');
    // Erro passageiro não desloga; se a pessoa entrou enquanto isso, vale o login
    renovarSessao().catch(() => {
      verificado.current = false;
      setEstado((atual) => (atual === 'verificando' ? 'erro' : atual));
    });
  }, [iniciarDemo]);

  const entrar = useCallback(async (email: string, senha: string) => {
    assumirSessao(await auth.entrar(email, senha));
  }, [assumirSessao]);

  const confirmarEmail = useCallback(async (email: string, codigo: string, senha: string) => {
    assumirSessao(await auth.confirmarEmail(email, codigo, senha));
  }, [assumirSessao]);

  const sair = useCallback(async () => {
    if (demoAtiva()) {
      // Recarrega no site: some tudo da demonstração e o login de verdade, se houver, fica como estava
      desligarDemo();
      window.location.assign('/');
      return;
    }
    await auth.sair().catch(() => undefined);
    definirSessao(null);
  }, []);

  const value = useMemo(
    () => ({ estado, usuario, verificar, entrar, confirmarEmail, sair, demo: usuario?.id === SESSAO_DEMO.user.id, iniciarDemo }),
    [estado, usuario, verificar, entrar, confirmarEmail, sair, iniciarDemo],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = (): AuthContextValue => {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return contexto;
};
