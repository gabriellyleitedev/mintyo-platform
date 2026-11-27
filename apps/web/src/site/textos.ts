// Todos os textos do site num lugar só. Para trocar uma frase, mude aqui.
// As frases vieram do primeiro site da Treeyo (HTML), mantidas como estavam.

export const MENU = [
  { rotulo: 'Treeyo', ancora: '#treeyo' },
  { rotulo: 'Segurança', ancora: '#seguranca' },
  { rotulo: 'Planos', ancora: '#planos' },
  { rotulo: 'Ajuda', ancora: '#ajuda' },
] as const;

export const BOTOES = {
  entrar: 'Entrar',
  sejaTreeyo: 'Seja Treeyo',
  comeceAgora: 'Comece agora',
  verDemo: 'Ver demonstração',
  saibaMais: 'Saiba mais',
} as const;

export const ABERTURA = {
  // uma linha por item (no computador a frase fica em 2 linhas)
  titulo: ['Somos o solo fértil para o sucesso', 'do microempreendedor.'],
  tituloCelular: ['Somos o solo fértil', 'para o sucesso do', 'microempreendedor.'],
  // notificações da Treeyo que chegam ao lado do rapaz (em loop)
  notificacoes: [
    { titulo: 'Chegou uma entrada', texto: '+R$ 350,00 no Pix · Ana Souza', quando: 'agora' },
    { titulo: 'Conta paga', texto: 'Fornecedor · R$ 286,50 marcado como pago', quando: 'agora' },
    { titulo: 'Você está em dia', texto: 'Nenhuma conta atrasada este mês', quando: 'agora' },
    { titulo: 'Limite do MEI', texto: '74% usado · ainda cabem R$ 21,1 mil', quando: 'agora' },
    { titulo: 'DAS pago', texto: 'Novembro · R$ 75,90 · tudo certo com o MEI', quando: 'agora' },
  ],
} as const;

export const CRESCIMENTO = {
  etiqueta: 'Crescimento',
  // partes em destaque (verde) marcadas como { destaque }
  titulo: ['Simplifique a gestão do seu ', { destaque: 'MEI' }, ' com controle total e ', { destaque: 'alertas' }, ' automáticos'],
  subtitulo: 'Na Treeyo nossa missão é simplificar seu negócio, transformando dados em decisões inteligentes.',
} as const;

export const SOLUCOES = {
  etiqueta: 'Soluções',
  // \u00a0 = espaço que não quebra: "do que" nunca se separa (no celular: "Mais do que / notificações:")
  tituloDestaque: 'Mais do\u00a0que notificações:',
  titulo: 'inteligência que age por você',
  subtitulo: 'Ative os alertas e receba notificações automáticas sobre cada movimentação. Simples, seguro e instantâneo.',
  notificacao: 'Chegou uma entrada.',
  // notificações que vão chegando no celular, uma de cada vez (em loop)
  notificacoes: [
    { titulo: 'Chegou uma entrada.', texto: '+R$ 350,00 no Pix · Cliente Ana Souza' },
    { titulo: 'Seu DAS vence dia 20', texto: 'R$ 75,90 · Toque para ver o boleto' },
    { titulo: 'Você já usou 82% do limite do MEI', texto: 'Faltam R$ 14.580,00 para o teto do ano' },
    { titulo: 'A conta de luz vence amanhã', texto: 'R$ 189,40 · Marque como paga em um toque' },
    { titulo: 'Resumo da semana', texto: 'Entraram R$ 2.340,00 e saíram R$ 870,00' },
  ],
} as const;

export const PRODUTO = {
  etiqueta: 'Assistente',
  titulo: 'Você pede.',
  tituloDestaque: 'A Treeyo faz.',
  subtitulo: 'Fale com a assistente da Treeyo como fala com uma pessoa. Ela abre as telas, toca nos botões e responde com os seus números.',
  destaques: [
    { titulo: 'Conversa com você', texto: 'Por voz ou por texto, em português de gente.' },
    { titulo: 'Usa o sistema sozinha', texto: 'Abre o Fluxo, escolhe o período e mostra o que importa.' },
    { titulo: 'Lança com um toque seu', texto: 'Ela prepara o lançamento; você só confirma.' },
  ],
} as const;

// Cena da seção Produto: a assistente em estilo HUD (dados de exemplo).
export const CENA_ASSISTENTE = {
  oi: 'Oi, Gabi. Como posso te ajudar?',
  pedido: 'Vai no fluxo e me mostra os próximos 60 dias',
  resposta: 'Olha, nos próximos 60 dias o caixa fica tranquilo. O dia mais apertado é 10 de dezembro, viu?',
  // Números que surgem em volta do reator, como num HUD
  numeros: [
    { rotulo: 'Em 25 de janeiro', valor: 'R$ 44.818,80' },
    { rotulo: 'Dia mais apertado', valor: '10 de dezembro' },
    { rotulo: 'Próxima conta', valor: 'Aluguel · R$ 950' },
  ],
} as const;

export const RECURSOS = {
  etiqueta: 'Controle',
  titulo: 'Clareza e controle em',
  tituloDestaque: 'cada parte do seu MEI',
  subtitulo: 'Uma visão organizada do seu dinheiro: do que entrou hoje ao limite do ano e às contas que vencem amanhã.',
  itens: [
    {
      titulo: 'Tudo o que entra e sai',
      texto: 'Cada Pix, cartão e boleto no lugar certo. Veja o mês inteiro do seu negócio sem abrir uma planilha.',
    },
    {
      titulo: 'Limite do MEI em tempo real',
      texto: 'Saiba quanto já faturou no ano e quanto ainda cabe, muito antes de virar problema.',
    },
    {
      titulo: 'Contas e DAS em dia',
      texto: 'Vencimentos organizados e alertas antes do prazo. Nada de multa por esquecimento.',
    },
  ],
  // dados dos cartões (exemplo)
  mes: {
    entradas: 8420, saidas: 3180, lancamentos: 46,
    formas: [
      { nome: 'Pix', valor: 5240 },
      { nome: 'Cartão', valor: 2110 },
      { nome: 'Boleto', valor: 1070 },
    ],
  },
  limite: { usado: 74, faturado: '59,9 mil', falta: '21,1 mil', media: '5,4 mil' },
  contas: {
    aPagar: 2270.4,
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
  subtitulo: 'O dinheiro do seu MEI é assunto seu. A Treeyo foi feita para guardar cada dado com cuidado.',
  itens: [
    { titulo: 'Sua conta é só sua', texto: 'Cada conta é separada da outra. Nenhum outro usuário acessa os seus lançamentos.' },
    { titulo: 'Nem nós vemos a sua senha', texto: 'Guardamos só uma versão embaralhada dela, que não dá para desfazer.' },
    { titulo: 'A Treeyo não mexe no seu dinheiro', texto: 'Não pedimos a senha do banco nem fazemos pagamentos. A gente organiza, você decide.' },
    { titulo: 'Seus dados, suas regras', texto: 'Baixe uma cópia ou exclua a sua conta de vez quando quiser, como manda a LGPD.' },
  ],
  // cartão "Quem vê os seus números" (responde a dúvida real do MEI)
  cartao: {
    titulo: 'Quem vê os seus números',
    linhas: [
      { quem: 'Você', detalhe: 'Dono da conta', ve: true, estado: 'Vê tudo' },
      { quem: 'Equipe Treeyo', detalhe: 'Só para manutenção', ve: false, estado: 'Restrito' },
      { quem: 'Outras contas', detalhe: 'Cada MEI no seu canto', ve: false, estado: 'Não vê' },
      { quem: 'Seu banco', detalhe: 'Não pedimos a senha', ve: false, estado: 'Sem acesso' },
    ],
    rodape: 'Sua senha fica embaralhada. Ninguém consegue ler, nem a Treeyo.',
  },
} as const;

// Seção Planos: comparação com as alternativas e os 3 planos (valores ainda não definidos)
export const PLANOS = {
  etiqueta: 'Planos',
  titulo: 'Feita para o MEI de hoje.',
  tituloSegundaLinha: 'Escolha como crescer.',
  subtitulo: 'Comece do tamanho do seu negócio. São três planos, e cada um traz tudo do anterior.',
  colunas: ['Planilha', 'Apps por assinatura', 'Treeyo Árvore'],
  // no celular a tabela é estreita: nomes curtos
  colunasCurtas: ['Planilha', 'Apps', 'Treeyo'],
  // [planilha, assinatura, treeyo]: true = tem, false = não tem
  linhas: [
    { nome: 'Entradas e saídas organizadas', valores: [true, true, true] },
    { nome: 'Limite do MEI em tempo real', valores: [false, true, true] },
    { nome: 'Alertas automáticos', valores: [false, true, true] },
    { nome: 'Fila Inteligente', valores: [false, false, true] },
    { nome: 'Lembrete do DAS', valores: [false, false, true] },
  ],
  preco: 'Valor de lançamento em breve',
  botao: 'Escolher',
  destaque: 'Recomendado',
  itens: [
    { id: 'SEED', slug: 'semente', nome: 'Semente', resumo: 'Para organizar o dinheiro', recursos: ['Entradas e saídas organizadas', 'Painel do MEI'], destaque: false },
    { id: 'SPROUT', slug: 'broto', nome: 'Broto', resumo: 'Para não perder prazos', recursos: ['Tudo do Semente', 'Limite do MEI em tempo real', 'Alertas automáticos', 'Lembrete do DAS'], destaque: true },
    { id: 'TREE', slug: 'arvore', nome: 'Árvore', resumo: 'Para decidir com tudo à mão', recursos: ['Tudo do Broto', 'Fila Inteligente'], destaque: false },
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
      pergunta: 'Preciso entender de finanças para usar?',
      resposta: 'Não. Você anota o que entrou e o que saiu, em poucos segundos, e a Treeyo faz as contas por você. Ela mostra quanto sobrou, o que vence e quando prestar atenção.',
    },
    {
      pergunta: 'Quanto custa?',
      resposta: 'Os valores de lançamento saem em breve. Você escolhe entre Semente, Broto e Árvore ao criar a conta e nada é cobrado agora.',
    },
    {
      pergunta: 'A Treeyo paga o meu DAS?',
      resposta: 'Não. Ela te avisa antes do vencimento para você não esquecer. O pagamento continua com você, no app do seu banco ou no site do governo.',
    },
    {
      pergunta: 'O que é o limite do MEI?',
      resposta: 'É o máximo que o MEI pode faturar no ano: hoje, R$ 81 mil. Quem passa pode ter que mudar de categoria e pagar mais imposto. A Treeyo mostra quanto você já faturou e quanto ainda cabe, para você não ser pego de surpresa.',
    },
    {
      pergunta: 'Preciso ligar minha conta do banco?',
      resposta: 'Não. A Treeyo não pede a senha do seu banco e não mexe no seu dinheiro. Ela só organiza o que você anota.',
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
  descricao: 'A Treeyo transforma as entradas, saídas e contas do seu MEI em decisões claras, tudo num lugar só.',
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
  letreiro: 'Treeyo',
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
    subtitulo: 'Entre para ver como está o seu MEI hoje.',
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
    titulo: 'Seja Treeyo',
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
