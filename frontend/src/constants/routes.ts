export const ROUTES = {
  home: '/',
  comoFunciona: '/como-funciona',
  recadastramento: '/recadastramento',
  /** Busca pública (sem login) de dizimistas por nome ou nº do carnê — mostra só nome + carnê. */
  consultar: '/consultar',
  /** Lista pública (sem login) de aniversariantes do mês — mostra nome, carnê e dia/mês, nunca o ano de nascimento. */
  aniversariantes: '/aniversariantes',
  /**
   * Área do dizimista (login + painel) habilitada, mas sem nenhum botão/link visível apontando
   * pra cá em páginas públicas — só é alcançada por quem já tem o link direto. Ver PublicHeader,
   * HomePage etc.
   */
  entrar: '/entrar',
  dizimista: {
    root: '/dizimista',
    cadastro: '/dizimista/cadastro',
    /** Pagamento via Pix real (Mercado Pago) — desativado por enquanto, rota não registrada em App.tsx. */
    pagamento: '/dizimista/pagamento',
    devolucoes: '/dizimista/devolucoes',
    /** Mock de demonstração (QR/código/timer fictícios) — não gera cobrança real. */
    fazerDevolucao: '/dizimista/fazer-devolucao',
  },

  pastoral: {
    entrar: '/pastoral/entrar',
    root: '/pastoral',
    dizimistas: '/pastoral/dizimistas',
    dizimistaDetalhe: (numeroCarne: string) => `/pastoral/dizimistas/${numeroCarne}`,
    // Fora do prefixo "/pastoral/dizimistas/" de propósito — esse prefixo já é liberado pra
    // Coordenadora (ver `podeAcessarRotaPastoral`), e cadastrar dizimista novo não deve ser.
    cadastrarDizimista: '/pastoral/novo-dizimista',
    recadastramentos: '/pastoral/recadastramentos',
    configuracoes: '/pastoral/configuracoes',
    lancamentoUnico: '/pastoral/devolucoes/nova',
    lancamentoLote: '/pastoral/devolucoes/lote',
    listaDevolucoes: '/pastoral/devolucoes/lista',
    tesouraria: {
      entrar: '/tesouraria/entrar',
      root: '/tesouraria',
      eventos: '/tesouraria/eventos',
      evolucao: '/tesouraria/evolucao',
      controle: (competencia: string) => `/tesouraria/${competencia}`,
    },
  },
} as const
