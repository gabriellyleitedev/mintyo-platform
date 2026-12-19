import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { desligarNotificacao } from '@/api/push';
import { useQueryClient } from '@tanstack/react-query';
import * as auth from '@/api/auth';
import { definirSessao, observarSessao, renovarSessao } from '@/api/client';
import type { Sessao, UsuarioSessao } from '@/api/types';
import { esquecerTour } from '@/features/tour/passos';
import { SESSAO_DEMO, demoAtiva, demoMarcada, desligarDemo, ligarDemo } from '@/demo/demo';
import { apagarDadosDoUsuario, assumirDono } from '@/utils/storage';
import { ABERTURA_PAINEL, esquecerAbertura } from '@/site/componentes/sessaoAbertura';

type Estado = 'desconhecido' | 'verificando' | 'dentro' | 'fora' | 'erro';

interface AuthContextValue {
  estado: Estado;
  usuario: UsuarioSessao | null;
  /** Recupera a sessão pelo cookie, uma vez por carregamento da página; depois de um erro, tenta de novo */
  verificar: () => void;
  entrar: (email: string, senha: string) => Promise<void>;
  confirmarEmail: (email: string, codigo: string, senha: string) => Promise<void>;
  sair: () => Promise<void>;
  demo: boolean;
  iniciarDemo: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [estado, setEstado] = useState<Estado>('desconhecido');
  const [usuario, setUsuario] = useState<UsuarioSessao | null>(null);
  const verificado = useRef(false);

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

  const assumirSessao = useCallback((sessao: Sessao) => {
    verificado.current = true;
    if (demoAtiva()) {
      esquecerTour(SESSAO_DEMO.user.id);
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
    esquecerAbertura(ABERTURA_PAINEL);
    if (demoAtiva()) {
      desligarDemo();
      window.location.assign('/');
      return;
    }
    await desligarNotificacao().catch(() => undefined);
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
