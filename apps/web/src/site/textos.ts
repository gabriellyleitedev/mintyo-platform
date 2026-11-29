// Todos os textos do site num lugar só. Para trocar uma frase, mude aqui.
// Público: microempresas e, principalmente, pequenas empresas (ME e EPP) de serviços.
// Proposta: o cliente não aprende sistema nenhum. A IA da Mintyo explica os porquês, sugere, executa
// e não deixa a empresa perder dinheiro (e recupera o que escapou).

export const MENU = [
  { rotulo: 'Mintyo', ancora: '#treeyo' },
  { rotulo: 'Segurança', ancora: '#seguranca' },
  { rotulo: 'Planos', ancora: '#planos' },
  { rotulo: 'Ajuda', ancora: '#ajuda' },
] as const;

export const BOTOES = {
  entrar: 'Entrar',
  sejaTreeyo: 'Seja Mintyo',
  comeceAgora: 'Comece agora',
  verDemo: 'Ver demonstração',
  saibaMais: 'Saiba mais',
} as const;

export const ABERTURA = {
  // uma linha por item (no computador a frase fica em 2 linhas)
  titulo: ['Somos o solo fértil para a sua', 'empresa crescer.'],
  tituloCelular: ['Somos o solo fértil', 'para a sua empresa', 'crescer.'],
  // notificações da Mintyo que chegam ao lado da foto (em loop)
  notificacoes: [
    { titulo: 'Chegou uma entrada', texto: '+R$ 12.500,00 no Pix · Studio Vila', quando: 'agora' },
    { titulo: 'A IA lançou 23 movimentações', texto: 'Tudo categorizado. Nada para você fazer.', quando: 'agora' },
    { titulo: 'A IA recuperou R$ 1.240,00', texto: 'Cobrança em dobro do fornecedor estornada', quando: 'agora' },
    { titulo: 'Lucro do mês', texto: 'Margem de 34% · R$ 62,7 mil até agora', quando: 'agora' },
    { titulo: 'Imposto pago', texto: 'Simples de novembro · R$ 8.940,00 · tudo certo', quando: 'agora' },
  ],
} as const;

export const CRESCIMENTO = {
  etiqueta: 'Crescimento',
  // partes em destaque (verde) marcadas como { destaque }
  titulo: ['A IA não só mostra o ', { destaque: 'número' }, '. Ela explica, sugere e ', { destaque: 'faz' }, '.'],
  subtitulo: 'Sem sistema para aprender, sem planilha para alimentar. A Mintyo entende por que o dinheiro entrou ou saiu, te diz o que fazer e já deixa feito.',
} as const;

export const SOLUCOES = {
  etiqueta: 'Soluções',
  // \u00a0 = espaço que não quebra: "do que" nunca se separa (no celular: "Mais do que / notificações:")
  tituloDestaque: 'Ela não deixa você',
  titulo: 'perder dinheiro.',
  subtitulo: 'A IA da Mintyo confere cada Pix, boleto e cartão no minuto em que cai. Cobrança em dobro, juros por atraso, cliente que esqueceu de pagar: ela te avisa, explica o porquê e já corre atrás para recuperar.',
  notificacao: 'Chegou uma entrada.',
  // notificações que vão chegando no celular, uma de cada vez (em loop)
  notificacoes: [
    { titulo: 'Chegou uma entrada.', texto: '+R$ 12.500,00 no Pix · Cliente Studio Vila' },
    { titulo: 'Cobrança em dobro encontrada', texto: 'Fornecedor · R$ 1.240,00 · a IA já pediu o estorno' },
    { titulo: 'Um cliente atrasou o pagamento', texto: 'Studio Vila · R$ 12.500,00 · cobrança enviada' },
    { titulo: 'Seu lucro caiu 8% em novembro', texto: 'O frete subiu 22%. Veja 2 sugestões para reverter' },
    { titulo: 'O Simples vence dia 20', texto: 'R$ 8.940,00 · a guia já está separada para você' },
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
    { titulo: 'E já deixa feito', texto: 'Cobranças, lembretes e lançamentos: você aprova, a IA executa.' },
  ],
} as const;

// Cena da seção Produto: a assistente em estilo HUD (dados de exemplo).
export const CENA_ASSISTENTE = {
  oi: 'Oi, Gabi. Como posso te ajudar?',
  pedido: 'Vai no fluxo e me mostra os próximos 60 dias',
  resposta: 'Olha, nos próximos 60 dias o caixa fica tranquilo. O dia mais apertado é 10 de dezembro, viu?',
  // Números que surgem em volta do reator, como num HUD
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
  // dados dos cartões (exemplo)
  mes: {
    entradas: 184200, saidas: 121500, lancamentos: 312,
    formas: [
      { nome: 'Pix', valor: 96400 },
      { nome: 'Cartão', valor: 51300 },
      { nome: 'Boleto', valor: 36500 },
    ],
  },
  // cartão do resultado do mês (DRE): margem de lucro e o resumo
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
    // dias de novembro com vencimento (e se já foi pago)
    vencimentos: [
      { dia: 5, pago: true }, { dia: 10, pago: true }, { dia: 16, pago: false }, { dia: 18, pago: false },
      { dia: 20, pago: false }, { dia: 23, pago: false }, { dia: 26, pago: false },
    ],
    hoje: 20,
  },
} as const;

// Seção Segurança
export const SEGURANCA = {
  etiqueta: 'Segurança',
  titulo: 'Seus números,',
  tituloDestaque: 'só seus.',
  subtitulo: 'A gente cuida do financeiro da sua empresa, e você sabe exatamente quem vê o quê e o que cada um pode fazer.',
  itens: [
    { titulo: 'Sua empresa no seu canto', texto: 'Cada empresa fica num espaço separado. Nenhum outro cliente vê os seus números.' },
    { titulo: 'A IA só age com o seu ok', texto: 'Cobranças, contestações e pagamentos agendados só acontecem depois da sua aprovação. Nada de surpresa.' },
    { titulo: 'A Mintyo não mexe no seu dinheiro', texto: 'Não pedimos a senha do banco nem fazemos pagamentos. A gente organiza e prepara; quem paga é você.' },
    { titulo: 'Seus dados, suas regras', texto: 'Baixe uma cópia ou exclua a sua conta de vez quando quiser, como manda a LGPD.' },
  ],
  // cartão "Quem vê os seus números" (responde a dúvida real de quem tem empresa)
  cartao: {
    titulo: 'Quem vê os seus números',
    linhas: [
      { quem: 'Você', detalhe: 'Dono da empresa', ve: true, estado: 'Vê tudo' },
      { quem: 'Equipe Mintyo', detalhe: 'Cuida do seu financeiro, sob sigilo', ve: true, estado: 'Só o necessário' },
      { quem: 'Outras empresas', detalhe: 'Cada uma no seu canto', ve: false, estado: 'Não vê' },
      { quem: 'Seu banco', detalhe: 'Não pedimos a senha', ve: false, estado: 'Sem acesso' },
    ],
    rodape: 'Quem cuida dos seus números acessa só o necessário. E a sua senha fica embaralhada: ninguém consegue ler.',
  },
} as const;

// Seção Planos: comparação com as alternativas e os 3 planos (valores ainda não definidos)
export const PLANOS = {
  etiqueta: 'Planos',
  titulo: 'Um pacote sob medida.',
  tituloSegundaLinha: 'Depois, a gente cuida de tudo.',
  subtitulo: 'Primeiro, a implantação: a gente organiza a casa e monta o financeiro do jeito da sua empresa. Depois, a mensalidade: a IA e a nossa equipe cuidam do dia a dia. Você só acompanha.',
  colunas: ['Planilha', 'Sistema por assinatura', 'Mintyo'],
  // no celular a tabela é estreita: nomes curtos
  colunasCurtas: ['Planilha', 'Sistema', 'Mintyo'],
  // [planilha, assinatura, treeyo]: true = tem, false = não tem
  linhas: [
    { nome: 'Entradas e saídas organizadas', valores: [true, true, true] },
    { nome: 'Lucro do mês (DRE)', valores: [false, true, true] },
    { nome: 'Montado sob medida para a sua empresa', valores: [false, false, true] },
    { nome: 'Alguém faz o trabalho por você', valores: [false, false, true] },
    { nome: 'IA que explica, sugere e executa', valores: [false, false, true] },
    { nome: 'Recuperação de dinheiro perdido', valores: [false, false, true] },
  ],
  preco: 'Implantação + mensalidade, de acordo com o tamanho da sua empresa · valores em breve',
  botao: 'Quero a',
  destaque: 'Tudo incluso',
  // Um plano só (o modelo é sob medida). No banco ele continua sendo o TREE, o plano completo.
  itens: [
    {
      id: 'TREE', slug: 'mintyo', nome: 'Mintyo', resumo: 'O financeiro da sua empresa, cuidado de ponta a ponta.',
      recursos: [
        'Implantação sob medida para a sua empresa',
        'Lançamentos feitos pela IA',
        'Lucro do mês (DRE) e planejamento do caixa',
        'Alertas e cobranças automáticas',
        'Recuperação de dinheiro perdido',
        'Assistente com IA por voz',
        'Revisão mensal com a nossa equipe',
      ],
      destaque: true,
    },
  ],
} as const;

// Canais de contato do bloco "Fale com a gente" (seção Ajuda).
export const CONTATO: { whatsapp: string; email: string } = {
  whatsapp: '',
  email: 'treeyo.app@gmail.com',
};

// Seção Ajuda: perguntas frequentes, em linguagem simples
export const AJUDA = {
  etiqueta: 'Ajuda',
  titulo: 'Ficou alguma dúvida?',
  subtitulo: 'As perguntas que mais recebemos, respondidas sem complicação.',
  perguntas: [
    {
      pergunta: 'Preciso aprender a usar um sistema?',
      resposta: 'Não. A ideia é justamente essa: a IA da Mintyo e a nossa equipe cuidam de organizar tudo. Você só acompanha os resultados e pergunta o que quiser, por voz ou por texto.',
    },
    {
      pergunta: 'Quanto custa?',
      resposta: 'São duas partes: uma implantação única, em que a gente monta tudo sob medida para a sua empresa, e uma mensalidade, em que a IA e a nossa equipe cuidam do dia a dia. O valor depende do tamanho da empresa. Os valores de lançamento saem em breve e nada é cobrado agora.',
    },
    {
      pergunta: 'Como a Mintyo recupera dinheiro?',
      resposta: 'A IA confere cada movimentação. Quando acha uma cobrança em dobro, uma tarifa indevida, juros por atraso ou um cliente que esqueceu de pagar, ela te avisa, explica o que aconteceu e, com a sua aprovação, já cobra, contesta ou agenda o que for preciso.',
    },
    {
      pergunta: 'Para que tipo de empresa a Mintyo é?',
      resposta: 'Para microempresas e pequenas empresas (ME e EPP), principalmente de serviços, que querem sair da planilha e ter o financeiro cuidado sem precisar parar para isso.',
    },
    {
      pergunta: 'A Mintyo paga os meus impostos?',
      resposta: 'Não. Ela te avisa antes do vencimento do Simples e das outras contas para você não esquecer. O pagamento continua com você, no app do seu banco.',
    },
    {
      pergunta: 'Ela substitui o meu contador?',
      resposta: 'Não. O contador cuida da parte fiscal; a Mintyo cuida do dia a dia do dinheiro. Com tudo organizado, o fechamento com o contador fica até mais fácil.',
    },
    {
      pergunta: 'Preciso ligar minha conta do banco?',
      resposta: 'Não. A Mintyo não pede a senha do seu banco e não mexe no seu dinheiro. Ela só organiza o que você anota.',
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
  contato: {
    titulo: 'Não achou a sua resposta?',
    texto: 'Fale com a gente. Uma pessoa de verdade responde.',
    botao: 'Fale com a gente',
  },
} as const;

// Rodapé
export const RODAPE = {
  descricao: 'A Mintyo cuida do financeiro da sua empresa com IA: explica os números, sugere o próximo passo e não deixa você perder dinheiro.',
  colunas: [
    { titulo: 'Produto', links: [
      { rotulo: 'Visão Geral', href: '#produto' },
      { rotulo: 'Alertas', href: '#solucoes' },
      { rotulo: 'Controle', href: '#recursos' },
      { rotulo: 'Planos', href: '#planos' },
    ] },
    // só links que levam a algum lugar
    { titulo: 'Ajuda', links: [
      { rotulo: 'Perguntas frequentes', href: '#ajuda' },
      { rotulo: 'Fale conosco', href: '#contato' },
      { rotulo: 'Segurança', href: '#seguranca' },
    ] },
    { titulo: 'Documentos', links: [
      { rotulo: 'Termos de uso', href: '/termos' },
      { rotulo: 'Privacidade', href: '/privacidade' },
    ] },
  ],
  letreiro: 'Mintyo',
} as const;

// Telas de acesso (/entrar e /criar-conta)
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
      // aparece uma por vez, a primeira que falta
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
