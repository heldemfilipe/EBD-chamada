import {
  LayoutDashboard, Users, GraduationCap, BookOpen, ClipboardCheck, CalendarDays,
  BarChart3, UserCog, UserCircle, Rocket, Repeat, BookCopy, type LucideIcon,
} from 'lucide-react'

// Texto entre **asteriscos duplos** é exibido em negrito.
export type Bloco =
  | { tipo: 'p'; texto: string }
  | { tipo: 'passos'; itens: string[] }
  | { tipo: 'lista'; itens: string[] }
  | { tipo: 'dica' | 'atencao'; texto: string }
  | { tipo: 'tabela'; cabecalho: string[]; linhas: string[][] }

export interface Topico {
  titulo: string
  blocos: Bloco[]
  /** Só aparece para quem tem nível Editar no módulo da seção */
  exigeEditar?: boolean
  /** Só aparece para o administrador geral */
  somenteAdminGeral?: boolean
}

export interface SecaoAjuda {
  id: string
  titulo: string
  icone: LucideIcon
  resumo: string
  /** Quem vê a tela */
  acesso: string
  /** Rota da tela, para o botão "Abrir tela" */
  href?: string
  /** Rotas que abrem esta seção pelo botão "?" flutuante */
  rotas?: string[]
  /** Módulo exigido (undefined = todos veem) */
  modulo?: string
  /** Visível só para quem administra */
  somenteAdmin?: boolean
  topicos: Topico[]
}

export const SECOES_AJUDA: SecaoAjuda[] = [
  {
    id: 'primeiros-passos',
    titulo: 'Primeiros passos',
    icone: Rocket,
    resumo: 'Como entrar, o menu lateral e os tipos de acesso.',
    acesso: 'Todos os usuários.',
    topicos: [
      {
        titulo: 'Entrar no sistema',
        blocos: [
          { tipo: 'p', texto: 'O sistema funciona no computador e no celular, direto pelo navegador.' },
          { tipo: 'passos', itens: [
            'Abra o endereço do sistema no navegador.',
            'Digite o **e-mail** e a **senha** que o administrador cadastrou para você.',
            'Clique em **Entrar**.',
          ] },
        ],
      },
      {
        titulo: 'Primeiro acesso: definir nova senha',
        blocos: [
          { tipo: 'p', texto: 'Quando o administrador cria sua conta (ou redefine sua senha), o sistema pede uma senha nova logo na entrada. Informe a senha atual, a nova senha (mínimo de 6 caracteres) e repita a nova senha. Só depois disso as telas são liberadas.' },
        ],
      },
      {
        titulo: 'Conhecendo o menu lateral',
        blocos: [
          { tipo: 'p', texto: 'Do lado esquerdo fica o menu com os módulos que você tem permissão para usar. No celular, o menu fica escondido: toque no botão com **três linhas** no canto superior esquerdo para abrir.' },
          { tipo: 'lista', itens: [
            '**Congregação:** no topo aparece a congregação em que você está trabalhando.',
            '**Módulos:** Dashboard, Alunos, Professores, Turmas, Chamada, Escala, Relatórios e Revistas. Só aparecem os que foram liberados para você.',
            '**Administração:** Congregações e Usuários, visíveis apenas para quem administra.',
            '**Seu nome:** no rodapé; clicando nele você abre a tela Minha Conta.',
            '**Tema claro/escuro:** o botão ao lado do seu nome alterna as cores da tela.',
            '**Ajuda:** abre este guia. Em qualquer tela, o botão redondo **?** no canto inferior direito abre a ajuda já no assunto daquela tela.',
            '**Sair:** encerra sua sessão.',
          ] },
        ],
      },
      {
        titulo: 'Tipos de acesso',
        blocos: [
          { tipo: 'tabela', cabecalho: ['Perfil', 'O que pode fazer'], linhas: [
            ['Administrador geral', 'Acessa todas as congregações, troca de congregação pelo menu e gerencia congregações e usuários.'],
            ['Administrador da congregação', 'Acesso total aos módulos da própria congregação, incluindo o cadastro de usuários.'],
            ['Colaborador', 'Acessa apenas os módulos liberados, em nível **Visualizar** ou **Editar**, e na chamada só vê as turmas permitidas.'],
          ] },
          { tipo: 'dica', texto: 'Se algum botão ou módulo que você precisa não aparece, peça ao administrador da sua congregação para ajustar seus acessos. Você confere o que tem liberado em **Minha Conta**.' },
        ],
      },
    ],
  },
  {
    id: 'dashboard',
    titulo: 'Dashboard',
    icone: LayoutDashboard,
    href: '/dashboard',
    rotas: ['/dashboard'],
    modulo: 'dashboard',
    resumo: 'A tela inicial: um resumo de como a EBD está indo.',
    acesso: 'Todos que têm o módulo Dashboard liberado.',
    topicos: [
      {
        titulo: 'O que aparece na tela',
        blocos: [
          { tipo: 'lista', itens: [
            '**Indicadores:** total de alunos, professores, turmas ativas e presença no período.',
            '**Próximo domingo:** quais professores estão escalados e se já confirmaram (Confirmado, Aguardando, Sem resposta ou Não avisado). O botão **Abrir escala** leva direto para a escala.',
            '**Aniversariantes:** alunos e professores que fazem ou fizeram aniversário nos últimos e nos próximos 7 dias.',
            '**Evolução de presença** e **Presença por sala:** gráficos para acompanhar a frequência.',
            '**Alunos em risco:** quem está com 3 ou mais faltas seguidas, para a equipe fazer contato.',
            '**Destaques por sala** e **Top 10 mais frequentes:** os alunos mais presentes (empates dividem a posição).',
            '**Histórico recente:** últimas chamadas feitas e visitantes recentes.',
          ] },
        ],
      },
      {
        titulo: 'Escolher o período',
        blocos: [
          { tipo: 'p', texto: 'No topo você escolhe o período analisado: **Mês**, **Trimestre** ou **Ano**, usando as setas para avançar ou voltar.' },
        ],
      },
    ],
  },
  {
    id: 'turmas',
    titulo: 'Turmas',
    icone: BookOpen,
    href: '/turmas',
    rotas: ['/turmas'],
    modulo: 'turmas',
    resumo: 'A base do sistema: cada aluno pertence a uma turma. Cadastre as turmas antes dos alunos.',
    acesso: 'Quem tem o módulo Turmas liberado. Criar, editar e excluir exige nível Editar.',
    topicos: [
      {
        titulo: 'Cadastrar uma turma',
        exigeEditar: true,
        blocos: [
          { tipo: 'passos', itens: [
            'Clique em **Nova Turma**.',
            'Preencha o **Nome da Turma** (ex.: Crianças - Pequeninos) e, se quiser, a descrição.',
            'Informe a **Faixa Etária** (de/até anos). O sistema usa isso para avisar quando um aluno está fora da idade da turma.',
            'Informe a **Sala** e escolha uma **Cor Identificadora**, que aparece nas telas de chamada e escala.',
            'Salve.',
          ] },
        ],
      },
      {
        titulo: 'Ver a turma e matricular alunos',
        blocos: [
          { tipo: 'p', texto: 'Clique em **Ver Turma** para abrir os alunos matriculados, com idade e presença no ano. Pelo botão **Matricular** você cadastra um aluno novo direto na turma ou escolhe um aluno que ainda está sem turma.' },
        ],
      },
    ],
  },
  {
    id: 'alunos',
    titulo: 'Alunos',
    icone: Users,
    href: '/alunos',
    rotas: ['/alunos'],
    modulo: 'alunos',
    resumo: 'Cadastro, busca, histórico de presença e pendências dos alunos.',
    acesso: 'Quem tem o módulo Alunos liberado. Cadastrar e editar exige nível Editar.',
    topicos: [
      {
        titulo: 'Encontrar alunos',
        blocos: [
          { tipo: 'lista', itens: [
            '**Busca:** por nome, e-mail ou responsável.',
            '**Turma:** filtra uma turma específica.',
            '**Status:** Ativos, Inativos ou Todos.',
            '**Pendências:** atalhos para achar quem tem **3+ faltas seguidas**, está **fora da faixa etária** da turma ou está **sem data de nascimento**. O número ao lado mostra quantos são.',
            '**Incluir professores:** mostra também professores que participam de uma turma como alunos.',
            '**Ordenar:** por nome, idade, presença etc.',
          ] },
          { tipo: 'p', texto: 'A coluna **Presença** é calculada assim: presenças do aluno ÷ aulas em que ele teve registro no período, em qualquer turma. Um aluno que mudou de turma não é prejudicado pelas aulas de antes de entrar.' },
        ],
      },
      {
        titulo: 'Cadastrar um aluno',
        exigeEditar: true,
        blocos: [
          { tipo: 'passos', itens: [
            'Clique em **Novo aluno**.',
            'Preencha o **Nome completo**. Inclua o sobrenome para diferenciar alunos com o mesmo nome.',
            'Informe data de nascimento, telefone, e-mail e responsável (para crianças).',
            'Selecione a **Turma** e, se houver, o **Cargo eclesiástico**.',
            'Salve.',
          ] },
        ],
      },
      {
        titulo: 'Histórico e outras ações',
        blocos: [
          { tipo: 'lista', itens: [
            '**Ver histórico de presença:** mostra cada domingo com presença/falta, se trouxe Bíblia e revista, e as faltas seguidas.',
            '**Editar:** altera os dados do aluno ou troca de turma.',
            '**Desativar:** o aluno some das turmas, chamadas e escalas, mas o histórico continua guardado. Pode ser reativado a qualquer momento.',
            '**Promover a professor:** cadastra o aluno como professor, e ele continua na turma como aluno.',
          ] },
          { tipo: 'atencao', texto: 'Prefira **desativar** em vez de apagar. Assim os relatórios dos períodos anteriores continuam corretos.' },
        ],
      },
    ],
  },
  {
    id: 'professores',
    titulo: 'Professores',
    icone: GraduationCap,
    href: '/professores',
    rotas: ['/professores'],
    modulo: 'professores',
    resumo: 'Cadastro dos professores e das turmas em que cada um pode dar aula.',
    acesso: 'Quem tem o módulo Professores liberado. Cadastrar e editar exige nível Editar.',
    topicos: [
      {
        titulo: 'Cadastrar um professor',
        exigeEditar: true,
        blocos: [
          { tipo: 'passos', itens: [
            'Clique em **Novo Professor**.',
            'Preencha nome completo, **telefone**, e-mail, data de nascimento, cargo e especialidade.',
            'Em **Turmas que leciona**, marque as turmas em que ele pode dar aula. Isso define quem aparece na escala de cada turma.',
            'Em **Turma em que é aluno**, indique se ele também participa de uma turma como aluno.',
            'Salve.',
          ] },
          { tipo: 'dica', texto: 'Cadastre o telefone com DDD. Ele é usado para enviar o lembrete da escala pelo WhatsApp.' },
        ],
      },
      {
        titulo: 'Outras ações',
        exigeEditar: true,
        blocos: [
          { tipo: 'p', texto: 'Pela lista também é possível **Tornar Aluno** (vincular o professor a uma turma como aluno), **Desativar** e **Reativar**.' },
        ],
      },
    ],
  },
  {
    id: 'chamada',
    titulo: 'Chamada',
    icone: ClipboardCheck,
    href: '/chamada',
    rotas: ['/chamada'],
    modulo: 'chamada',
    resumo: 'Registro de presença, Bíblias, revistas, visitantes e oferta de cada domingo.',
    acesso: 'Quem tem o módulo Chamada liberado. Colaboradores veem apenas as turmas permitidas para eles.',
    topicos: [
      {
        titulo: 'Escolher o domingo',
        blocos: [
          { tipo: 'p', texto: 'Ao abrir a Chamada, o sistema já seleciona o domingo atual. Use os botões **Domingo Atual** e **Próximo Domingo** ou as setas para mudar a data.' },
          { tipo: 'p', texto: 'Abaixo aparecem o **Resumo do Dia** (matriculados, presentes, ausentes, visitantes, Bíblias, revistas e oferta) e a lista de turmas, indicando se a chamada de cada uma está **Feita** ou **Pendente**.' },
        ],
      },
      {
        titulo: 'Fazer a chamada de uma turma',
        exigeEditar: true,
        blocos: [
          { tipo: 'passos', itens: [
            'Clique na turma.',
            'Para cada aluno, marque **Presente** ou **Ausente**. Se quiser, registre uma justificativa para a falta.',
            'Para quem veio, marque se trouxe **Bíblia** e **Revista**.',
            'Registre os visitantes (veja abaixo).',
            'Preencha a **Oferta (R$)**: digite só os números, e a vírgula é colocada sozinha (ex.: 1250 vira 12,50).',
            'Use **Anotações** para qualquer observação da aula.',
            'Clique em **Salvar**.',
          ] },
          { tipo: 'dica', texto: 'A linha **Rápido** agiliza turmas grandes: informe quantas Bíblias e quantas revistas havia e clique em **Aplicar**, ou marque todos de uma vez.' },
        ],
      },
      {
        titulo: 'Visitantes',
        blocos: [
          { tipo: 'p', texto: 'Clique em **Novo Visitante**, informe nome, telefone e uma observação (ex.: convidado por quem). Os visitantes do trimestre aparecem automaticamente nas próximas chamadas da turma, bastando marcar se vieram. Se o visitante passar a frequentar, use **Converter em Aluno**.' },
          { tipo: 'atencao', texto: 'Se duas pessoas editarem a mesma chamada ao mesmo tempo, o sistema avisa que a chamada foi alterada por outra pessoa. Recarregue a página antes de salvar de novo para não sobrescrever o trabalho do outro.' },
        ],
      },
    ],
  },
  {
    id: 'escala',
    titulo: 'Escala de Professores',
    icone: CalendarDays,
    href: '/escala',
    rotas: ['/escala'],
    modulo: 'escala',
    resumo: 'Qual professor dá cada aula em cada turma ao longo do trimestre, com lembrete pelo WhatsApp.',
    acesso: 'Quem tem o módulo Escala liberado. Com nível Visualizar, só é possível consultar.',
    topicos: [
      {
        titulo: 'Navegar pela escala',
        blocos: [
          { tipo: 'lista', itens: [
            'Escolha **Ano** e **Trimestre**.',
            'Alterne entre **Tabela** (todas as turmas lado a lado) e **Cards** (melhor no celular).',
            'Filtre por turma (**Ver por turma**) ou por professor.',
            'A **Próxima aula** fica destacada. A marca **★ 2º dom** indica o segundo domingo do mês.',
          ] },
        ],
      },
      {
        titulo: 'Criar uma escala manualmente',
        exigeEditar: true,
        blocos: [
          { tipo: 'passos', itens: [
            'Clique em **Nova Escala** (ou no espaço vazio da aula na tabela).',
            'Escolha o domingo/aula, a **Turma** e o **Professor**.',
            'Opcional: informe o título da aula (ou use o título da revista CPAD), observações e se a sala estará unida com outra nesse dia.',
            'Salve.',
          ] },
        ],
      },
      {
        titulo: 'Gerar sugestão automática',
        exigeEditar: true,
        blocos: [
          { tipo: 'p', texto: 'O botão **Gerar Sugestão** monta a escala do trimestre inteiro, distribuindo as aulas de forma equilibrada entre os professores de cada turma. Revise a sugestão, ajuste professores nos campos de seleção e salve.' },
          { tipo: 'p', texto: 'Em **Regras da sugestão** você define regras próprias da congregação, por exemplo:' },
          { tipo: 'lista', itens: [
            'evitar o mesmo professor em domingos seguidos;',
            'professores que só dão aulas pares ou ímpares;',
            'professores que não dão aula no 2º domingo do mês ou na 1ª aula do trimestre;',
            'limite de aulas por professor em uma turma;',
            'pares de professores que não podem ser escalados no mesmo domingo;',
            'turmas que ficam fora da geração automática.',
          ] },
        ],
      },
      {
        titulo: 'Lembrete pelo WhatsApp e confirmação',
        blocos: [
          { tipo: 'p', texto: 'Em cada aula escalada aparece a situação do aviso ao professor:' },
          { tipo: 'tabela', cabecalho: ['Situação', 'Significado'], linhas: [
            ['Não avisado', 'O lembrete ainda não foi enviado. A partir da segunda-feira da semana da aula, o envio é recomendado.'],
            ['Aguardando', 'Lembrete enviado, esperando o professor responder.'],
            ['Sem resposta', 'Passaram 2 dias sem resposta. Vale reenviar.'],
            ['Confirmado', 'O professor confirmou que dará a aula.'],
          ] },
          { tipo: 'passos', itens: [
            'Clique no ícone de envio da aula.',
            'Confira a mensagem (ela pode ser editada) e clique em **Abrir no WhatsApp**.',
            'A conversa abre com o texto pronto; é só enviar.',
            'Quando o professor responder, clique em **Marcar como confirmado**.',
          ] },
          { tipo: 'dica', texto: 'Em **Mensagens de lembrete pelo WhatsApp** você personaliza os textos do lembrete e do reenvio. Clique nas variáveis (professor, data, turma etc.) para inseri-las. Use *texto* para deixar em negrito no WhatsApp.' },
        ],
      },
    ],
  },
  {
    id: 'relatorios',
    titulo: 'Relatórios',
    icone: BarChart3,
    href: '/relatorios',
    rotas: ['/relatorios'],
    modulo: 'relatorios',
    resumo: 'Presença por período e por turma, com exportação para PDF, Excel ou CSV.',
    acesso: 'Quem tem o módulo Relatórios liberado.',
    topicos: [
      {
        titulo: 'Filtros',
        blocos: [
          { tipo: 'lista', itens: [
            '**Período:** Dia (um domingo específico), Mês, Trimestre ou Ano.',
            '**Turma:** todas as turmas ou uma turma específica.',
          ] },
        ],
      },
      {
        titulo: 'O que os relatórios mostram',
        blocos: [
          { tipo: 'lista', itens: [
            '**Evolução de presença** ao longo do período.',
            '**Presença por sala:** presentes, faltas, visitas, matriculados, Bíblias, revistas, oferta e uma avaliação.',
            '**Alunos:** Top 10 mais frequentes e alunos com presença crítica. Clique nas faltas de um aluno para ver as datas.',
            '**Alunos da turma** (quando uma turma está filtrada): tabela ou **mapa de presença**, domingo a domingo.',
            '**Professores:** turmas vinculadas, aulas dadas e presença como aluno.',
            '**Visitantes:** visitantes únicos, total de visitas, primeiras visitas e convertidos em alunos.',
          ] },
        ],
      },
      {
        titulo: 'Escala de avaliação',
        blocos: [
          { tipo: 'tabela', cabecalho: ['Presença', 'Avaliação'], linhas: [
            ['90% ou mais', 'Excelente'],
            ['70% a 89%', 'Bom'],
            ['50% a 69%', 'Regular'],
            ['abaixo de 50%', 'Crítico'],
          ] },
        ],
      },
      {
        titulo: 'Exportar',
        blocos: [
          { tipo: 'p', texto: 'Clique em **Exportar relatório**, escolha o formato (**PDF** para imprimir, **Excel** ou **CSV**) e marque as seções e campos que devem ir no arquivo.' },
        ],
      },
    ],
  },
  {
    id: 'revistas',
    titulo: 'Revistas',
    icone: BookCopy,
    href: '/revistas',
    rotas: ['/revistas'],
    modulo: 'revistas',
    resumo: 'Pedido das revistas do trimestre, entrega, pagamento, cobrança pelo WhatsApp e resumo para enviar o pedido.',
    acesso: 'Quem tem o módulo Revistas liberado. Criar e alterar exige nível Editar.',
    topicos: [
      {
        titulo: 'Criar o pedido do trimestre',
        exigeEditar: true,
        blocos: [
          { tipo: 'passos', itens: [
            'Clique em **Novo pedido** e confira o ano e o trimestre (o sistema sugere o trimestre atual ou, se ele já tiver pedido, o próximo).',
            'Escolha como começar: **Copiar um pedido anterior** (mantém avulsos, reservas e quem paga), **A partir do cadastro atual** (alunos ativos e professores de cada turma) ou **Começar vazio**.',
            'Clique em **Criar pedido**.',
          ] },
          { tipo: 'atencao', texto: 'A lista do pedido é separada do cadastro. Mudar alguém de turma ou remover uma revista aqui **não altera** a turma do aluno nem a chamada.' },
        ],
      },
      {
        titulo: 'Aba Lista',
        blocos: [
          { tipo: 'p', texto: 'Mostra as revistas separadas por turma, como na planilha: **Nome**, **Tipo** (Professor, Aluno ou Só livro de apoio), **Livro**, **Rec.** (recebido) e **Pago**. Clique no nome da turma para recolher ou abrir a lista.' },
          { tipo: 'lista', itens: [
            'Marque **Livro** para quem leva a revista **e** o livro de apoio (professor ou aluno). O valor do livro é somado na cobrança.',
            'O aviso ⚠ com a idade aparece quando um aluno está fora da faixa etária da turma: use **Editar** para trocar a turma da revista.',
            '**Adicionar** inclui uma **pessoa avulsa** (quem não frequenta a EBD mas quer a revista; dá para informar **quantas de cada tipo**, ex.: 1 de professor e 2 de aluno), uma **reserva** (revistas a mais para alunos novos) ou alguém do cadastro.',
            '**Incluir novos do cadastro** traz os alunos e professores cadastrados depois que o pedido foi criado.',
            'Em **Editar**, no campo **Quem paga**, digite o nome: por exemplo, as revistas da esposa e das filhas no nome do marido. Se o marido está cadastrado na EBD mas não pega revista, ele aparece em **Cadastrados na EBD, sem revista**: escolha-o e ele entra só na cobrança, com o telefone do cadastro. Se quem paga não está na EBD (ex.: o pai de uma aluna), use **Cadastrar ... (fora da EBD)** e informe nome e telefone: a pessoa fica só para a cobrança, sem entrar na lista nem na chamada. Para trocar quem paga por todas as revistas de uma vez, use **Trocar quem paga** no cartão da pessoa, na aba Pagamentos.',
          ] },
        ],
      },
      {
        titulo: 'Aba Pagamentos e cobrança',
        blocos: [
          { tipo: 'p', texto: 'Junta as revistas por quem paga, com o total, o que já foi pago e o que está **em aberto**. Várias revistas da mesma pessoa (ex.: professor em mais de uma turma) viram **uma cobrança só**. O filtro **Em aberto** mostra só quem ainda deve.' },
          { tipo: 'passos', itens: [
            'Clique em **Cobrar no WhatsApp** na pessoa.',
            'Confira a mensagem (já vem com as revistas e o valor) e clique em **Abrir no WhatsApp**.',
            'Quando a pessoa pagar, clique em **Marcar tudo como pago** ou marque revista por revista.',
          ] },
          { tipo: 'p', texto: 'Sem telefone? Clique em **Adicionar telefone** no card (ou no lápis ao lado do número para trocar). Esse telefone vale só para a cobrança: o cadastro do aluno ou professor não muda.' },
          { tipo: 'dica', texto: 'Em **Mensagem de cobrança** você muda o texto padrão e cadastra a **chave PIX**, que entra sozinha na mensagem.' },
        ],
      },
      {
        titulo: 'Preços',
        exigeEditar: true,
        blocos: [
          { tipo: 'p', texto: 'Em **Preços** você define o valor da revista de Professor, de Aluno e do Livro de apoio. Cada pedido guarda os seus preços, e o pedido seguinte já começa com os últimos valores usados.' },
        ],
      },
      {
        titulo: 'Resumo do pedido',
        blocos: [
          { tipo: 'p', texto: 'Soma as revistas por categoria (Adultos, Jovens, Juniores...), igual à tabela enviada no pedido. Em **Categorias** você cadastra as categorias e diz em qual delas cada turma entra.' },
          { tipo: 'lista', itens: [
            'Para pedir a mais ou a menos, digite o número na célula. O valor calculado continua aparecendo ao lado; clique nele para voltar ao calculado.',
            'Escreva as **Observações** e clique em **Salvar resumo**.',
            '**Copiar texto** gera a mensagem para mandar pelo WhatsApp; **Copiar para planilha** cola a tabela direto no Excel ou Google Planilhas.',
          ] },
        ],
      },
    ],
  },
  {
    id: 'minha-conta',
    titulo: 'Minha Conta',
    icone: UserCircle,
    href: '/minha-conta',
    rotas: ['/minha-conta'],
    resumo: 'Seus dados, seus acessos e a troca de senha.',
    acesso: 'Todos os usuários.',
    topicos: [
      {
        titulo: 'O que dá para fazer',
        blocos: [
          { tipo: 'p', texto: 'Clique no seu nome no rodapé do menu. Nessa tela você:' },
          { tipo: 'lista', itens: [
            'vê e edita seu **nome** (o e-mail de login só o administrador altera);',
            'confere sua **congregação** e seu **perfil de acesso**;',
            'vê em **Meus acessos** quais módulos estão liberados (Visualizar ou Editar) e quais turmas você pode usar na chamada;',
            'altera sua **senha**.',
          ] },
        ],
      },
    ],
  },
  {
    id: 'administracao',
    titulo: 'Administração',
    icone: UserCog,
    href: '/usuarios',
    rotas: ['/usuarios', '/congregacoes'],
    somenteAdmin: true,
    resumo: 'Usuários, perfis de acesso e congregações.',
    acesso: 'Administradores e quem tem permissão de gerenciar usuários.',
    topicos: [
      {
        titulo: 'Cadastrar um usuário',
        blocos: [
          { tipo: 'passos', itens: [
            'Clique em **Novo Usuário**.',
            'Informe nome, e-mail e uma **senha provisória** (mínimo 6 caracteres).',
            'Escolha a **função**: Admin da congregação ou Colaborador (e, para o admin geral, a congregação).',
            'Para colaboradores, escolha um **Perfil de acesso** pronto ou marque **Personalizado** e defina módulo a módulo o nível **Visualizar** ou **Editar**.',
            'Em **Turmas Permitidas na Chamada**, marque as turmas que o colaborador poderá lançar.',
            'Deixe marcado **Exigir nova senha no próximo acesso** para que a pessoa crie a própria senha.',
            'Salve e envie o e-mail e a senha provisória para a pessoa.',
          ] },
        ],
      },
      {
        titulo: 'Perfis de acesso',
        blocos: [
          { tipo: 'p', texto: 'Na aba **Perfis de acesso** você cria modelos reutilizáveis (ex.: Somente Escala, Professor da chamada) para não precisar marcar as permissões uma a uma a cada usuário novo.' },
        ],
      },
      {
        titulo: 'Congregações',
        somenteAdminGeral: true,
        blocos: [
          { tipo: 'p', texto: 'Cada congregação é um ambiente separado, com turmas, alunos, chamadas e usuários próprios. Em **Nova Congregação** você informa nome, cidade/bairro e observações. Uma congregação pode ser desativada; a exclusão só é possível quando ela não tem nenhum dado vinculado.' },
          { tipo: 'p', texto: 'Para trabalhar em outra congregação, troque a seleção no topo do menu lateral.' },
        ],
      },
    ],
  },
  {
    id: 'rotina',
    titulo: 'Rotina sugerida',
    icone: Repeat,
    resumo: 'O que fazer em cada momento da semana e do trimestre.',
    acesso: 'Todos os usuários.',
    topicos: [
      {
        titulo: 'Calendário de tarefas',
        blocos: [
          { tipo: 'tabela', cabecalho: ['Quando', 'O que fazer', 'Tela'], linhas: [
            ['Início do trimestre', 'Gerar a sugestão de escala, revisar e salvar', 'Escala'],
            ['Segunda-feira', 'Enviar o lembrete aos professores do domingo', 'Escala'],
            ['Meio da semana', 'Reenviar para quem está Sem resposta e marcar os confirmados', 'Escala / Dashboard'],
            ['Domingo', 'Fazer a chamada de cada turma, com visitantes e oferta', 'Chamada'],
            ['Depois do domingo', 'Conferir se todas as turmas estão com chamada Feita', 'Chamada'],
            ['Mensalmente', 'Ver alunos em risco e pendências de cadastro', 'Dashboard / Alunos'],
            ['Fim do trimestre', 'Exportar o relatório do período', 'Relatórios'],
            ['Antes do novo trimestre', 'Criar o pedido de revistas, ajustar a lista e enviar o resumo', 'Revistas'],
            ['Quando as revistas chegam', 'Marcar quem recebeu e cobrar quem ainda não pagou', 'Revistas'],
          ] },
          { tipo: 'dica', texto: 'Novo aluno ou visitante que passou a frequentar? Cadastre (ou converta o visitante) antes da próxima chamada, para que ele já apareça na lista.' },
        ],
      },
    ],
  },
]

/** Encontra a seção de ajuda da tela atual (para o botão "?" flutuante). */
export function secaoDaRota(pathname: string): string | null {
  let melhor: { id: string; len: number } | null = null
  for (const s of SECOES_AJUDA) {
    for (const r of s.rotas ?? []) {
      if ((pathname === r || pathname.startsWith(r + '/')) && (!melhor || r.length > melhor.len)) {
        melhor = { id: s.id, len: r.length }
      }
    }
  }
  return melhor?.id ?? null
}
