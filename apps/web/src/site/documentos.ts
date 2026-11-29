import { CONTATO } from '@/site/textos';

// Termos de uso e Política de privacidade. Descrevem o que o sistema faz hoje: mudou o sistema, muda aqui.

interface Documento {
  titulo: string;
  atualizado: string;
  resumo: string;
  secoes: { titulo: string; paragrafos?: string[]; itens?: string[] }[];
}

export type DocumentoId = 'termos' | 'privacidade';

const ATUALIZADO = '29 de novembro de 2026';

export const DOCUMENTOS: Record<DocumentoId, Documento> = {
  termos: {
    titulo: 'Termos de uso',
    atualizado: ATUALIZADO,
    resumo: 'A Mintyo ajuda pequenas empresas a organizar entradas, saídas e contas. Estes são os combinados para usar.',
    secoes: [
      { titulo: 'O que a Mintyo faz', paragrafos: ['A Mintyo cuida do financeiro da sua empresa: a nossa equipe e a IA organizam os lançamentos, conferem as movimentações, explicam os números e sugerem o que fazer.', 'Ações em seu nome, como enviar uma cobrança ou contestar um valor, só acontecem depois da sua aprovação. A Mintyo não acessa o seu banco, não faz pagamentos e não emite guias de imposto: quem paga e quem decide é você.', 'Os números e as sugestões ajudam no dia a dia, mas não substituem um contador. Confira valores e prazos nos canais oficiais antes de decidir.'] },
      { titulo: 'Sua conta', itens: ['Use um e-mail seu e dados verdadeiros.', 'Guarde a sua senha e não passe códigos de verificação para ninguém. A Mintyo nunca pede a sua senha.', 'A conta é pessoal. Avise a gente se notar um acesso estranho.', 'É preciso ter 18 anos ou mais.'] },
      { titulo: 'Plano e preço', paragrafos: ['A Mintyo funciona em duas partes: uma implantação, feita sob medida para a sua empresa, e uma mensalidade, pelo acompanhamento do dia a dia. O valor depende do tamanho e da complexidade da empresa e é combinado com você antes de começar.', 'Por enquanto a Mintyo está em fase de testes e nada é cobrado. Antes de qualquer cobrança, você recebe a proposta e decide se quer continuar.'] },
      { titulo: 'O que não vale', itens: ['Tentar entrar na conta de outra pessoa ou burlar a segurança.', 'Usar a Mintyo para atividade ilegal.', 'Sobrecarregar o serviço com acessos automáticos.'], paragrafos: ['Contas que fizerem isso podem ser bloqueadas.'] },
      { titulo: 'Disponibilidade', paragrafos: ['Por estar em testes, a Mintyo pode ficar fora do ar, mudar ou ser encerrada. Baixe uma cópia dos seus dados de vez em quando, em Configurações. Se o serviço for encerrado, avisaremos por e-mail para você baixar os dados antes.', 'Nada aqui tira os direitos que a lei garante a você.'] },
      { titulo: 'Sair', paragrafos: ['Você pode excluir a sua conta quando quiser, em Configurações > Apagar dados.'] },
      { titulo: 'Mudanças e contato', paragrafos: ['Se estes termos mudarem de forma importante, avisaremos por e-mail. Vale a lei brasileira.', `Dúvidas: ${CONTATO.email}`] },
    ],
  },
  privacidade: {
    titulo: 'Política de privacidade',
    atualizado: ATUALIZADO,
    resumo: 'Guardamos só o necessário para cuidar do financeiro da sua empresa, não vendemos dados e você pode apagar tudo. Seguimos a Lei Geral de Proteção de Dados (LGPD).',
    secoes: [
      { titulo: 'O que guardamos', itens: ['Cadastro: nome, sobrenome, e-mail, plano e a data em que você aceitou os termos.', 'Senha: só uma versão embaralhada (hash), que não dá para desfazer.', 'Os dados financeiros da empresa: lançamentos, contas a pagar e a receber, bancos (só o nome) e categorias, lançados por você, pela nossa equipe ou pela IA da Mintyo.', 'Segurança: códigos de e-mail, sessões e tentativas de login, guardados embaralhados.', 'No seu aparelho: lembretes, avisos, preferências e foto. Isso não vai para o nosso servidor.'], paragrafos: ['Não pedimos CPF, celular, senha do banco nem número de conta ou cartão.'] },
      { titulo: 'Para que usamos', itens: ['Prestar o serviço contratado: a nossa equipe e a IA organizam, conferem, analisam e acompanham o financeiro da sua empresa (execução do contrato).', 'Fazer a Mintyo funcionar para você, incluindo as respostas da assistente de IA (execução do contrato).', 'Proteger a conta contra invasão e abuso (legítimo interesse).', 'Contar visitas ao site de forma agregada, sem cookies de propaganda (legítimo interesse).'] },
      { titulo: 'Quem pode ver', paragrafos: ['Nenhum outro cliente vê os dados da sua empresa.', 'A equipe da Mintyo acessa os dados da sua empresa para prestar o serviço contratado: organizar, conferir e acompanhar o seu financeiro. O acesso é limitado ao necessário para esse trabalho, e todos que acessam têm dever de sigilo.', 'A IA da Mintyo só executa ações em seu nome (como enviar uma cobrança ou contestar um valor) depois da sua aprovação.', 'Fora isso, o acesso técnico ao banco de dados é usado apenas para manutenção, segurança ou quando você pede ajuda.', 'Não vendemos nem alugamos dados. Só entregamos a autoridades quando a lei obriga.'] },
      { titulo: 'Empresas que nos ajudam', itens: ['Vercel: hospeda o site e conta as visitas.', 'Render: roda o servidor.', 'Neon: guarda o banco de dados.', 'Google: envia os e-mails com código.', 'Google (Gemini): processa as perguntas feitas à assistente de IA, junto com os números da empresa necessários para responder.', 'ElevenLabs: transforma em voz as respostas da assistente.'], paragrafos: ['Os dados ficam em servidores nos Estados Unidos, com conexão criptografada.'] },
      { titulo: 'Por quanto tempo', itens: ['Conta e lançamentos: enquanto a conta existir.', 'Um lançamento excluído sai das telas na hora e do banco em cerca de 7 dias.', '"Apagar lançamentos", "Apagar tudo" e "Excluir minha conta" apagam do banco na hora.', 'Tentativas de login e códigos vencidos: cerca de 1 dia. Sessões: até 30 dias.'], paragrafos: ['Cópias de segurança automáticas dos provedores podem guardar dados apagados por um período curto, até serem substituídas.'] },
      { titulo: 'Cookies', paragrafos: ['Usamos um único cookie, necessário para manter você conectado. O navegador não deixa o código da página ler esse cookie.'] },
      { titulo: 'Seus direitos', paragrafos: ['Em Configurações você vê, corrige, baixa e apaga os seus dados sem pedir para ninguém. Para qualquer outro direito da LGPD, escreva para a gente. Você também pode procurar a ANPD (Autoridade Nacional de Proteção de Dados).', `Contato sobre privacidade: ${CONTATO.email}`] },
    ],
  },
};
