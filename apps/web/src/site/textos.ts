
export const MENU = [
  { rotulo: 'Mintyo', ancora: '#inicio' },
  { rotulo: 'Segurança', ancora: '#seguranca' },
  { rotulo: 'Sobre', ancora: '#sobre' },
  { rotulo: 'Ajuda', ancora: '#ajuda' },
] as const;

export const BOTOES = {
  entrar: 'Entrar',
  sejaMintyo: 'Seja Mintyo',
  comeceAgora: 'Comece agora',
  verDemo: 'Ver demonstração',
  verDemoCurto: 'Ver demo',
  saibaMais: 'Saiba mais',
} as const;

export const ABERTURA = {
  tituloInicio: ['Cuidando do', 'seu dinheiro'],
  tituloFim: ['até o', 'centavo.'],
  texto: 'O financeiro da sua empresa: a Mintyo organiza, avisa e explica.',
  notificacoes: [
    { titulo: 'Chegou uma entrada', texto: '+R$ 12.500,00 no Pix · Studio Vila', quando: 'agora' },
    { titulo: 'A IA lançou 23 movimentações', texto: 'Tudo categorizado. Nada para você fazer.', quando: 'agora' },
    { titulo: 'A IA recuperou R$ 4.800,00', texto: 'Clínica Sorriso pagou depois da sua cobrança', quando: 'agora' },
    { titulo: 'Lucro do mês', texto: 'Margem de 34% · R$ 62,7 mil até agora', quando: 'agora' },
    { titulo: 'Conta vence em 3 dias', texto: 'Simples de novembro · R$ 8.940,00', quando: 'agora' },
  ],
} as const;

export const CRESCIMENTO = {
  etiqueta: 'Crescimento',
  titulo: ['A IA não só mostra o ', { destaque: 'número' }, '. Ela explica, sugere e ', { destaque: 'faz' }, '.'],
  subtitulo: 'Sem sistema para aprender, sem planilha para alimentar. A Mintyo entende por que o dinheiro entrou ou saiu, te diz o que fazer e já deixa feito.',
} as const;

export const SOLUCOES = {
  etiqueta: 'Soluções',
  tituloDestaque: 'Ela não deixa você',
  titulo: 'perder dinheiro.',
  subtitulo: 'A IA da Mintyo acompanha cada Pix, boleto e cartão do seu banco assim que ele é conectado. Cliente atrasado, conta que ficou mais cara, juros por atraso: ela te avisa, explica o porquê e já deixa a cobrança pronta para enviar.',
  notificacao: 'Chegou uma entrada.',
  notificacoes: [
    { titulo: 'Chegou uma entrada.', texto: '+R$ 12.500,00 no Pix · Cliente Studio Vila' },
    { titulo: 'Uma conta fixa ficou mais cara', texto: 'Transporte · 29% a mais · veja como reduzir' },
    { titulo: 'Um cliente atrasou o pagamento', texto: 'Studio Vila · R$ 12.500,00 · a cobrança já está pronta' },
    { titulo: 'Seu lucro caiu 8% em novembro', texto: 'O frete subiu 22%. Veja 2 sugestões para reverter' },
    { titulo: 'O Simples vence dia 20', texto: 'R$ 8.940,00 · a Mintyo te avisa 3 dias antes' },
  ],
} as const;

export const PRODUTO = {
  etiqueta: 'Assistente',
  titulo: 'Você pergunta.',
  tituloDestaque: 'A IA explica e resolve.',
  subtitulo: '“Por que sobrou menos este mês?” “Onde dá para economizar?” A IA da Mintyo responde com os seus números, explica o porquê e sugere o próximo passo. Você aprova, ela faz.',
  destaques: [
    { titulo: 'Explica os porquês', texto: 'Não só quanto entrou e saiu: por que o lucro caiu, de onde veio o gasto, o que mudou.' },
    { titulo: 'Sugere o que fazer', texto: 'Renegociar, cortar, cobrar, adiar: ela aponta o caminho com os números na mão.' },
    { titulo: 'E já deixa feito', texto: 'Marcar como pago, adiar vencimento, lançar e deixar a cobrança pronta no WhatsApp: você aprova, a IA executa.' },
  ],
} as const;

export const CENA_ASSISTENTE = {
  oi: 'Oi, Gabi. Como posso te ajudar?',
  pedido: 'Vai no fluxo e me mostra os próximos 60 dias',
  resposta: 'Olha, nos próximos 60 dias o caixa fica tranquilo. O dia mais apertado é 10 de dezembro, viu?',
  numeros: [
    { rotulo: 'Em 25 de janeiro', valor: 'R$ 248.300,00' },
    { rotulo: 'Dia mais apertado', valor: '10 de dezembro' },
    { rotulo: 'Próxima conta', valor: 'Folha · R$ 62.400' },
  ],
} as const;

export const RECURSOS = {
  etiqueta: 'Controle',
  titulo: 'Tudo o que um financeiro faz,',
  tituloDestaque: 'sem você contratar um.',
  subtitulo: 'Contas a pagar, contas a receber, lucro do mês e impostos: a Mintyo cuida de cada parte, e você só olha o resultado.',
  itens: [
    {
      titulo: 'Cada real no lugar certo',
      texto: 'Pix, cartão e boleto lançados e categorizados pela IA. O mês inteiro da empresa, sem abrir uma planilha.',
    },
    {
      titulo: 'Lucro de verdade, todo dia',
      texto: 'Quanto entrou, quanto custou, quanto sobrou e por quê, sem esperar o fechamento do contador.',
    },
    {
      titulo: 'Nenhuma conta esquecida',
      texto: 'Folha, fornecedores e o Simples organizados por vencimento, com aviso antes do prazo. Multa por esquecimento, nunca mais.',
    },
  ],
  mes: {
    entradas: 184200, saidas: 121500, lancamentos: 312,
    formas: [
      { nome: 'Pix', valor: 96400 },
      { nome: 'Cartão', valor: 51300 },
      { nome: 'Boleto', valor: 36500 },
    ],
  },
  resultado: {
    titulo: 'Resultado do mês',
    margem: 34,
    legenda: 'de margem de lucro em novembro',
    dados: [
      { rotulo: 'Faturado', valor: 'R$ 184 mil' },
      { rotulo: 'Custos', valor: 'R$ 122 mil' },
      { rotulo: 'Lucro', valor: 'R$ 63 mil' },
    ],
  },
  contas: {
    aPagar: 38760.4,
    proximas: [
      { nome: 'Simples Nacional', quando: 'dia 20', valor: 9860.4 },
      { nome: 'Fornecedores', quando: 'dia 23', valor: 16400 },
      { nome: 'Folha', quando: 'dia 26', valor: 12500 },
    ],
  },
} as const;

export const SEGURANCA = {
  etiqueta: 'Segurança',
  titulo: 'Seus números,',
  tituloDestaque: 'só seus.',
  subtitulo: 'A gente cuida do financeiro da sua empresa, e você sabe exatamente quem vê o quê e o que cada um pode fazer.',
  itens: [
    { titulo: 'Sua empresa no seu canto', texto: 'Cada empresa fica num espaço separado. Nenhum outro cliente vê os seus números.' },
    { titulo: 'A IA só age com o seu ok', texto: 'Marcar como pago, adiar vencimento e preparar cobrança só acontecem depois da sua aprovação. Nada de surpresa.' },
    { titulo: 'A Mintyo não mexe no seu dinheiro', texto: 'Não pedimos a senha do banco nem fazemos pagamentos. A gente organiza e prepara; quem paga é você.' },
    { titulo: 'Seus dados, suas regras', texto: 'Baixe uma cópia ou exclua a sua conta de vez quando quiser, como manda a LGPD.' },
  ],
  cartao: {
    titulo: 'Quem vê os seus números',
    linhas: [
      { quem: 'Você', detalhe: 'Dono da empresa', ve: true, estado: 'Vê tudo' },
      { quem: 'Assistente Mint', detalhe: 'A IA que cuida do seu financeiro', ve: true, estado: 'Só com o seu ok' },
      { quem: 'Outras empresas', detalhe: 'Cada uma no seu canto', ve: false, estado: 'Não vê' },
      { quem: 'Seu banco', detalhe: 'Não pedimos a senha', ve: false, estado: 'Sem acesso' },
    ],
    rodape: 'A sua senha fica embaralhada: ninguém consegue ler.',
  },
} as const;

export const SOBRE = {
  etiqueta: 'Sobre o projeto',
  titulo: 'Um produto de verdade, feito como portfólio.',
  subtitulo: 'A Mintyo é um financeiro com assistente de IA para pequenas empresas e para a vida pessoal. Nada é vendido aqui.',
  itens: [
    { titulo: 'O que faz', texto: 'Organiza entradas e saídas, mostra o lucro do mês e o caixa dos próximos dias, e conversa por texto ou voz pela assistente Mint.' },
    { titulo: 'Como foi feito', texto: 'React e TypeScript no site, NestJS, Prisma e PostgreSQL na API, com testes automatizados que rodam a cada envio de código.' },
    { titulo: 'Cuidado com os dados', texto: 'Cada pessoa só vê o que é seu, a sessão fica em cookie protegido e a assistente só mexe em valores com a sua confirmação.' },
  ],
  codigo: 'Ver o código',
  repositorio: 'https://github.com/gabriellyleitedev/mintyo-platform',
} as const;

export const PLANOS = {
  etiqueta: 'Planos',
  titulo: 'Um pacote sob medida.',
  tituloSegundaLinha: 'Depois, a gente cuida de tudo.',
  subtitulo: 'A Mintyo monta o financeiro do jeito da sua empresa e a IA cuida do dia a dia. Você só acompanha.',
  colunas: ['Planilha', 'Sistema por assinatura', 'Mintyo'],
  colunasCurtas: ['Planilha', 'Sistema', 'Mintyo'],
  linhas: [
    { nome: 'Entradas e saídas organizadas', valores: [true, true, true] },
    { nome: 'Lucro do mês (DRE)', valores: [false, true, true] },
    { nome: 'Configurado para a sua empresa', valores: [false, false, true] },
    { nome: 'A IA faz o trabalho por você', valores: [false, false, true] },
    { nome: 'IA que explica, sugere e executa', valores: [false, false, true] },
    { nome: 'Recuperação de dinheiro perdido', valores: [false, false, true] },
  ],
  preco: 'Valores em breve · nada é cobrado agora',
  botao: 'Quero a',
  destaque: 'Tudo incluso',
  itens: [
    {
      id: 'TREE', slug: 'mintyo', nome: 'Mintyo', resumo: 'O financeiro da sua empresa, cuidado de ponta a ponta.',
      recursos: [
        'Configuração para a sua empresa',
        'Lançamentos feitos pela IA',
        'Lucro do mês (DRE) e planejamento do caixa',
        'Alertas e cobranças prontas para enviar',
        'Recuperação de dinheiro perdido',
        'Assistente com IA por voz',
        'Planilha do mês para o contador',
      ],
      destaque: true,
    },
  ],
} as const;

export const AJUDA = {
  etiqueta: 'Ajuda',
  titulo: 'Ficou alguma dúvida?',
  subtitulo: 'As perguntas que mais recebemos, respondidas sem complicação.',
  demo: {
    titulo: 'Prefere ver funcionando?',
    texto: 'Abra a demonstração com uma empresa de exemplo, sem criar conta.',
  },
  perguntas: [
    {
      pergunta: 'Preciso aprender a usar um sistema?',
      resposta: 'Não. A ideia é justamente essa: a IA da Mintyo cuida de organizar tudo. Você só acompanha os resultados e pergunta o que quiser, por voz ou por texto.',
    },
    {
      pergunta: 'A Mintyo está à venda?',
      resposta: 'Não. É um projeto de portfólio: nada é vendido nem cobrado. A demonstração mostra o sistema inteiro com dados de exemplo.',
    },
    {
      pergunta: 'Como a Mintyo recupera dinheiro?',
      resposta: 'A IA acompanha as suas movimentações e contas. Quando acha um cliente atrasado, uma conta que ficou mais cara, juros ou tarifas perdidas, ela te avisa, explica o que aconteceu e, com a sua aprovação, cobra pelo WhatsApp ou dá baixa na conta.',
    },
    {
      pergunta: 'Para que tipo de empresa a Mintyo é?',
      resposta: 'Para microempresas e pequenas empresas (ME e EPP), principalmente de serviços, que querem sair da planilha e ter o financeiro cuidado sem precisar parar para isso.',
    },
    {
      pergunta: 'A Mintyo paga os meus impostos?',
      resposta: 'Não. Ela te avisa antes do vencimento do Simples e das outras contas que você lançou, para você não esquecer. O pagamento continua com você, no app do seu banco.',
    },
    {
      pergunta: 'Ela substitui o meu contador?',
      resposta: 'Não. O contador cuida da parte fiscal; a Mintyo cuida do dia a dia do dinheiro. Com tudo organizado, o fechamento com o contador fica até mais fácil.',
    },
    {
      pergunta: 'Preciso ligar minha conta do banco?',
      resposta: 'Você escolhe: pode importar o extrato do banco ou conectar a conta. Em nenhum dos casos a Mintyo pede a sua senha ou mexe no seu dinheiro.',
    },
    {
      pergunta: 'Funciona no celular?',
      resposta: 'Sim. Funciona no navegador do celular, do tablet e do computador, sem precisar instalar nada.',
    },
    {
      pergunta: 'Posso apagar os meus dados?',
      resposta: 'Pode, quando quiser. Em Configurações você baixa uma cópia de tudo, apaga os lançamentos ou exclui a conta de vez.',
    },
  ],
} as const;

export const RODAPE = {
  descricao: 'A Mintyo cuida do financeiro da sua empresa com IA: explica os números, sugere o próximo passo e não deixa você perder dinheiro.',
  colunas: [
    { titulo: 'Produto', links: [
      { rotulo: 'Visão Geral', href: '#produto' },
      { rotulo: 'Alertas', href: '#solucoes' },
      { rotulo: 'Controle', href: '#recursos' },
      { rotulo: 'Sobre o projeto', href: '#sobre' },
    ] },
    { titulo: 'Ajuda', links: [
      { rotulo: 'Perguntas frequentes', href: '#ajuda' },
      
      { rotulo: 'Segurança', href: '#seguranca' },
    ] },
    { titulo: 'Documentos', links: [
      { rotulo: 'Termos de uso', href: '/termos' },
      { rotulo: 'Privacidade', href: '/privacidade' },
    ] },
  ],
  letreiro: 'Mintyo',
} as const;

export const ACESSO = {
  abas: { entrar: 'Entrar', criarConta: 'Criar conta' },
  servidorLigando: 'Ligando o servidor, só um instante…',
  demo: 'Só quer conhecer?',
  mostrarSenha: 'Mostrar senha',
  esconderSenha: 'Esconder senha',

  entrar: {
    titulo: 'Bem-vindo de volta',
    subtitulo: 'Entre para ver como está a sua empresa hoje.',
    email: 'E-mail',
    senha: 'Senha',
    botao: 'Entrar',
    erroEmail: 'Confira o e-mail digitado',
    erroSenha: 'Digite a sua senha',
    destravado: 'Login destravado. Digite a senha de novo.',
    confirmar: {
      titulo: 'Confirme seu e-mail',
      subtitulo: 'Falta só isso para entrar. Enviamos um código de 6 números para',
      botao: 'Confirmar e entrar',
    },
    destravar: {
      titulo: 'Login bloqueado',
      subtitulo: 'Depois de 3 senhas erradas, o login fica bloqueado por 15 minutos. Se a conta existir, enviamos um código para',
      botao: 'Destravar',
    },
  },

  esqueci: {
    link: 'Esqueci a senha',
    trocada: 'Senha trocada. Entre com a nova senha.',
    email: { titulo: 'Esqueceu a senha?', subtitulo: 'Digite o seu e-mail. Se a conta existir, enviamos um código.' },
    senha: { titulo: 'Crie a nova senha', subtitulo: 'No próximo passo você digita o código do e-mail.' },
    codigo: { titulo: 'Confirme que é você', subtitulo: 'Se a conta existir, enviamos um código de 6 números para', botao: 'Trocar a senha' },
  },

  codigo: {
    rotulo: 'Código de verificação',
    reenviar: 'Reenviar código',
    reenviarEm: (s: number) => `Reenviar em ${s}s`,
    reenviado: 'Pedido feito. Veja também o spam.',
    dicaSpam: 'Não chegou em um minuto? Olhe a pasta de spam e marque "Não é spam".',
    erro: 'Digite os 6 números do código',
  },

  criarConta: {
    titulo: 'Seja Mintyo',
    voltar: 'Voltar',
    continuar: 'Continuar',

    plano: {
      titulo: 'Escolha seu plano',
      subtitulo: 'Nada é cobrado agora.',
      erro: 'Escolha um plano para continuar',
      escolhido: 'Plano',
    },

    dados: {
      titulo: 'Crie sua conta',
      subtitulo: 'Leva menos de um minuto. Nada é cobrado agora.',
      nome: 'Nome',
      sobrenome: 'Sobrenome',
      email: 'E-mail',
      erros: {
        nome: 'Digite o seu nome',
        sobrenome: 'Digite o seu sobrenome',
        email: 'Confira o e-mail digitado',
      },
    },

    senha: {
      titulo: 'Crie sua senha',
      subtitulo: 'Só você terá acesso a ela.',
      senha: 'Senha',
      confirmar: 'Repita a senha',
      dica: 'Use 8 ou mais caracteres, com letras, números e símbolos',
      forca: ['', 'Senha fraca', 'Senha razoável', 'Senha boa', 'Senha forte'],
      regras: {
        tamanho: 'Use 8 caracteres ou mais',
        maiuscula: 'Falta uma letra maiúscula',
        minuscula: 'Falta uma letra minúscula',
        numero: 'Falta um número',
        simbolo: 'Falta um símbolo (! @ # …)',
        pessoal: 'Evite seu nome, e-mail ou senhas comuns',
      },
      termos: ['Li e aceito os ', 'Termos de uso', ' e a ', 'Política de privacidade', '.'],
      erros: {
        confirmar: 'As senhas não são iguais',
        termos: 'Aceite os termos para continuar',
      },
    },

    codigo: {
      titulo: 'Confirme seu e-mail',
      subtitulo: 'Se já tem conta confirmada, volte e use Entrar. Se for nova, enviamos um código de 6 números para',
      botao: 'Criar minha conta',
    },
  },
} as const;
