"use server"

import sql from '@/lib/db'
import { exigirModulo } from '@/lib/sessao'
import { CARGOS } from '@/lib/constants'
import {
  MENSAGEM_COBRANCA_PADRAO, PRECOS_PADRAO, proximoTrimestre, trimestreAtual,
  type AjusteResumo, type Categoria, type ConfigRevista, type ItemRevista, type OrigemItem,
  type PagadorExterno, type PessoaCadastro, type Pedido, type Precos, type TipoRevista, type TurmaRevista,
} from '@/lib/revistas'

type Resultado<T = {}> = ({ success: true } & T) | { success: false; error: string }

const erro = (e: any): { success: false; error: string } => ({ success: false, error: e?.message ?? 'Erro inesperado.' })

const TIPOS: TipoRevista[] = ['professor', 'aluno', 'livro_apoio']
const ORIGENS: OrigemItem[] = ['aluno', 'professor', 'avulso', 'reserva']

function numero(v: unknown, padrao: number): number {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : padrao
}

function mapPedido(p: any): Pedido {
  return {
    id: p.id, ano: p.ano, trimestre: p.trimestre, observacoes: p.observacoes ?? null,
    precos: { professor: Number(p.preco_professor), aluno: Number(p.preco_aluno), livro_apoio: Number(p.preco_livro_apoio) },
  }
}

async function assertPedido(pedidoId: string, cid: string) {
  const [p] = await sql`SELECT id FROM revista_pedidos WHERE id = ${pedidoId} AND congregacao_id = ${cid}`
  if (!p) throw new Error('Pedido não encontrado.')
}

async function assertTurma(turmaId: string | null, cid: string) {
  if (!turmaId) return
  const [t] = await sql`SELECT id FROM turmas WHERE id = ${turmaId} AND congregacao_id = ${cid}`
  if (!t) throw new Error('Turma inválida.')
}

async function assertPagador(pagadorId: string | null, pedidoId: string, itemId?: string) {
  if (!pagadorId || pagadorId === itemId) return
  const [p] = await sql`SELECT id FROM revista_itens WHERE id = ${pagadorId} AND pedido_id = ${pedidoId}`
  if (!p) throw new Error('Pagador inválido.')
}

// ─── Leitura ─────────────────────────────────────────────────────────────────

export async function buscarRevistas(pedidoId?: string | null) {
  const { cid } = await exigirModulo('revistas')

  const pedidos = await sql`
    SELECT id, ano, trimestre, preco_professor, preco_aluno, preco_livro_apoio, observacoes
    FROM revista_pedidos WHERE congregacao_id = ${cid}
    ORDER BY ano DESC, trimestre DESC
  `
  // Padrão: pedido do trimestre atual; se não houver, o do próximo; senão o mais recente
  const hoje = trimestreAtual()
  const proximo = proximoTrimestre()
  const atual = pedidos.find(p => p.id === pedidoId)
    ?? pedidos.find(p => p.ano === hoje.ano && p.trimestre === hoje.trimestre)
    ?? pedidos.find(p => p.ano === proximo.ano && p.trimestre === proximo.trimestre)
    ?? pedidos[0]
    ?? null

  const [turmas, categorias, configRow, alunos, professores, pagadoresExternos] = await Promise.all([
    sql`SELECT id, nome, cor, idade_min, idade_max, revista_categoria_id FROM turmas WHERE ativa = true AND congregacao_id = ${cid} ORDER BY nome`,
    sql`SELECT id, nome, faixa_idade, ordem FROM revista_categorias WHERE congregacao_id = ${cid} ORDER BY ordem, nome`,
    sql`SELECT mensagem_cobranca, chave_pix FROM revista_config WHERE congregacao_id = ${cid}`,
    sql`
      SELECT id, nome, turma_id, telefone, NULLIF(cargo, '') AS cargo,
        CASE WHEN responsavel LIKE 'professor:%' THEN 'prof:' || substr(responsavel, 11) ELSE 'aluno:' || id END AS pessoa
      FROM alunos WHERE ativo = true AND congregacao_id = ${cid} ORDER BY nome
    `,
    sql`SELECT id, nome, telefone, NULLIF(cargo, '') AS cargo, 'prof:' || id AS pessoa FROM professores WHERE ativo = true AND congregacao_id = ${cid} ORDER BY nome`,
    sql`
      SELECT rp.id, rp.aluno_id, rp.professor_id,
        COALESCE(p.nome, a.nome, rp.nome) AS nome,
        COALESCE(NULLIF(rp.telefone, ''), p.telefone, a.telefone) AS telefone,
        COALESCE(rp.cargo, NULLIF(p.cargo, ''), NULLIF(a.cargo, '')) AS cargo,
        CASE
          WHEN rp.professor_id IS NOT NULL THEN 'prof:' || rp.professor_id
          WHEN a.responsavel LIKE 'professor:%' THEN 'prof:' || substr(a.responsavel, 11)
          WHEN rp.aluno_id IS NOT NULL THEN 'aluno:' || rp.aluno_id
          -- Mesma chave da pessoa avulsa (nome + cargo): é a mesma pessoa na cobrança
          ELSE 'nome:' || lower(trim(rp.nome)) || COALESCE('|' || NULLIF(rp.cargo, ''), '')
        END AS pessoa
      FROM revista_pagadores rp
      LEFT JOIN alunos a ON a.id = rp.aluno_id
      LEFT JOIN professores p ON p.id = rp.professor_id
      WHERE rp.congregacao_id = ${cid}
      ORDER BY lower(COALESCE(p.nome, a.nome, rp.nome)), rp.cargo NULLS FIRST
    `,
  ])

  let itens: ItemRevista[] = []
  let ajustes: AjusteResumo[] = []
  if (atual) {
    const [rows, ajs] = await Promise.all([
      sql`
        SELECT i.id, i.turma_id, i.origem, i.aluno_id, i.professor_id, i.tipo, i.quantidade, i.livro_apoio, i.recebido, i.pago, i.pagador_id, i.pagador_externo_id,
          COALESCE(NULLIF(i.nome, ''), a.nome, p.nome) AS nome,
          COALESCE(NULLIF(i.telefone, ''), a.telefone, p.telefone) AS telefone,
          NULLIF(i.telefone, '') AS telefone_pedido,
          COALESCE(a.data_nascimento, p.data_nascimento) AS data_nascimento,
          COALESCE(NULLIF(i.cargo, ''), NULLIF(a.cargo, ''), NULLIF(p.cargo, '')) AS cargo,
          -- Mesma pessoa em várias linhas (ex.: professor em 4 turmas, ou professor que também é aluno)
          CASE
            WHEN i.professor_id IS NOT NULL THEN 'prof:' || i.professor_id
            WHEN a.responsavel LIKE 'professor:%' THEN 'prof:' || substr(a.responsavel, 11)
            WHEN i.aluno_id IS NOT NULL THEN 'aluno:' || i.aluno_id
            WHEN i.origem = 'avulso' AND NULLIF(trim(i.nome), '') IS NOT NULL THEN 'nome:' || lower(trim(i.nome)) || COALESCE('|' || NULLIF(i.cargo, ''), '')
            ELSE 'item:' || i.id
          END AS pessoa
        FROM revista_itens i
        LEFT JOIN alunos a ON a.id = i.aluno_id
        LEFT JOIN professores p ON p.id = i.professor_id
        WHERE i.pedido_id = ${atual.id}
        ORDER BY CASE i.tipo WHEN 'professor' THEN 0 WHEN 'livro_apoio' THEN 1 ELSE 2 END,
                 CASE WHEN i.origem = 'reserva' THEN 1 ELSE 0 END,
                 lower(COALESCE(NULLIF(i.nome, ''), a.nome, p.nome, ''))
      `,
      sql`SELECT categoria_id, professor, aluno, livro_apoio FROM revista_resumo_ajustes WHERE pedido_id = ${atual.id}`,
    ])
    itens = rows.map(r => ({
      id: r.id, turma_id: r.turma_id, origem: r.origem, aluno_id: r.aluno_id, professor_id: r.professor_id,
      nome: r.nome, telefone: r.telefone, telefone_pedido: r.telefone_pedido, data_nascimento: r.data_nascimento, cargo: r.cargo ?? null, pessoa: r.pessoa,
      tipo: r.tipo, quantidade: r.quantidade, livro_apoio: !!r.livro_apoio, recebido: r.recebido, pago: r.pago, pagador_id: r.pagador_id, pagador_externo_id: r.pagador_externo_id,
    }))
    ajustes = ajs.map(a => ({ categoria_id: a.categoria_id, professor: a.professor, aluno: a.aluno, livro_apoio: a.livro_apoio }))
  }

  return {
    pedidos: pedidos.map(p => ({ id: p.id as string, ano: p.ano as number, trimestre: p.trimestre as number })),
    pedido: atual ? mapPedido(atual) : null,
    itens,
    ajustes,
    turmas: turmas as unknown as TurmaRevista[],
    categorias: categorias as unknown as Categoria[],
    pagadoresExternos: pagadoresExternos as unknown as PagadorExterno[],
    config: {
      mensagem_cobranca: configRow[0]?.mensagem_cobranca ?? MENSAGEM_COBRANCA_PADRAO,
      chave_pix: configRow[0]?.chave_pix ?? null,
    } as ConfigRevista,
    cadastro: {
      alunos: alunos.map(a => ({ id: a.id as string, nome: a.nome as string, turma_id: a.turma_id as string | null })),
      professores: professores.map(p => ({ id: p.id as string, nome: p.nome as string })),
      /** Todos da EBD (professor que também é aluno aparece uma vez só), para "quem paga" */
      pessoas: [
        ...professores.map(p => ({ origem: 'professor', id: p.id, nome: p.nome, telefone: p.telefone, cargo: p.cargo, pessoa: p.pessoa })),
        ...alunos.filter(a => !String(a.pessoa).startsWith('prof:'))
          .map(a => ({ origem: 'aluno', id: a.id, nome: a.nome, telefone: a.telefone, cargo: a.cargo, pessoa: a.pessoa })),
      ] as PessoaCadastro[],
    },
  }
}

// ─── Pedido ──────────────────────────────────────────────────────────────────

/** Linhas iniciais a partir do cadastro atual (alunos ativos + professores por turma que lecionam). */
async function itensDoCadastro(cid: string) {
  const [alunos, profTurmas] = await Promise.all([
    sql`
      SELECT id, turma_id, responsavel FROM alunos
      WHERE ativo = true AND congregacao_id = ${cid}
    `,
    sql`
      SELECT p.id AS professor_id, pt.turma_id
      FROM professores p
      JOIN professor_turmas pt ON pt.professor_id = p.id
      JOIN turmas t ON t.id = pt.turma_id AND t.ativa = true
      WHERE p.ativo = true AND p.congregacao_id = ${cid}
    `,
  ])
  const linhas: { turma_id: string | null; origem: OrigemItem; aluno_id: string | null; professor_id: string | null; tipo: TipoRevista }[] = []
  const lecionaEm = new Set(profTurmas.map(pt => `${pt.professor_id}:${pt.turma_id}`))
  for (const pt of profTurmas) {
    linhas.push({ turma_id: pt.turma_id, origem: 'professor', aluno_id: null, professor_id: pt.professor_id, tipo: 'professor' })
  }
  for (const a of alunos) {
    // Professor que também é aluno: só entra como aluno se não lecionar nessa mesma turma
    const resp = String(a.responsavel ?? '')
    if (resp.startsWith('professor:') && lecionaEm.has(`${resp.slice(10)}:${a.turma_id}`)) continue
    linhas.push({ turma_id: a.turma_id, origem: 'aluno', aluno_id: a.id, professor_id: null, tipo: 'aluno' })
  }
  return linhas
}

export async function criarPedido(dados: {
  ano: number
  trimestre: number
  modo: 'cadastro' | 'copiar' | 'vazio'
  copiarDe?: string | null
}): Promise<Resultado<{ id: string }>> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    const ano = Math.trunc(Number(dados.ano))
    const tri = Math.trunc(Number(dados.trimestre))
    if (ano < 2000 || ano > 2100 || tri < 1 || tri > 4) return { success: false, error: 'Ano ou trimestre inválido.' }

    const [existe] = await sql`SELECT id FROM revista_pedidos WHERE congregacao_id = ${cid} AND ano = ${ano} AND trimestre = ${tri}`
    if (existe) return { success: false, error: 'Já existe um pedido para este trimestre.' }

    // Preços: do pedido copiado, senão do último pedido, senão o padrão
    const [base] = dados.modo === 'copiar' && dados.copiarDe
      ? await sql`SELECT * FROM revista_pedidos WHERE id = ${dados.copiarDe} AND congregacao_id = ${cid}`
      : await sql`SELECT * FROM revista_pedidos WHERE congregacao_id = ${cid} ORDER BY ano DESC, trimestre DESC LIMIT 1`
    if (dados.modo === 'copiar' && !base) return { success: false, error: 'Pedido de origem não encontrado.' }

    const id = await sql.begin(async t => {
      const tx = t as unknown as typeof sql // tipagem do postgres.js não expõe a assinatura de chamada
      const [novo] = await tx`
        INSERT INTO revista_pedidos (congregacao_id, ano, trimestre, preco_professor, preco_aluno, preco_livro_apoio)
        VALUES (${cid}, ${ano}, ${tri},
          ${base ? base.preco_professor : PRECOS_PADRAO.professor},
          ${base ? base.preco_aluno : PRECOS_PADRAO.aluno},
          ${base ? base.preco_livro_apoio : PRECOS_PADRAO.livro_apoio})
        RETURNING id
      `
      if (dados.modo === 'cadastro') {
        const linhas = await itensDoCadastro(cid)
        if (linhas.length) {
          await tx`
            INSERT INTO revista_itens ${tx(linhas.map(l => ({ ...l, pedido_id: novo.id })),
              'pedido_id', 'turma_id', 'origem', 'aluno_id', 'professor_id', 'tipo')}
          `
        }
      } else if (dados.modo === 'copiar' && base) {
        // Copia as linhas (sem recebido/pago) e refaz o vínculo de quem paga
        const antigos = await tx`SELECT * FROM revista_itens WHERE pedido_id = ${base.id} ORDER BY created_at`
        const mapa = new Map<string, string>()
        for (const a of antigos) {
          const [n] = await tx`
            INSERT INTO revista_itens (pedido_id, turma_id, origem, aluno_id, professor_id, nome, telefone, cargo, tipo, quantidade, livro_apoio, pagador_externo_id)
            VALUES (${novo.id}, ${a.turma_id}, ${a.origem}, ${a.aluno_id}, ${a.professor_id}, ${a.nome}, ${a.telefone}, ${a.cargo ?? null}, ${a.tipo}, ${a.quantidade}, ${!!a.livro_apoio}, ${a.pagador_externo_id ?? null})
            RETURNING id
          `
          mapa.set(a.id, n.id)
        }
        for (const a of antigos) {
          if (a.pagador_id && mapa.has(a.pagador_id)) {
            await tx`UPDATE revista_itens SET pagador_id = ${mapa.get(a.pagador_id)!} WHERE id = ${mapa.get(a.id)!}`
          }
        }
        await tx`
          INSERT INTO revista_resumo_ajustes (pedido_id, categoria_id, professor, aluno, livro_apoio)
          SELECT ${novo.id}, categoria_id, professor, aluno, livro_apoio FROM revista_resumo_ajustes WHERE pedido_id = ${base.id}
        `
      }
      return novo.id as string
    })
    return { success: true, id }
  } catch (e) {
    return erro(e)
  }
}

export async function excluirPedido(pedidoId: string): Promise<Resultado> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    await sql`DELETE FROM revista_pedidos WHERE id = ${pedidoId} AND congregacao_id = ${cid}`
    return { success: true }
  } catch (e) {
    return erro(e)
  }
}

export async function salvarPrecos(pedidoId: string, precos: Precos): Promise<Resultado> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    await sql`
      UPDATE revista_pedidos SET
        preco_professor = ${numero(precos.professor, PRECOS_PADRAO.professor)},
        preco_aluno = ${numero(precos.aluno, PRECOS_PADRAO.aluno)},
        preco_livro_apoio = ${numero(precos.livro_apoio, PRECOS_PADRAO.livro_apoio)}
      WHERE id = ${pedidoId} AND congregacao_id = ${cid}
    `
    return { success: true }
  } catch (e) {
    return erro(e)
  }
}

/** Inclui no pedido os alunos/professores do cadastro que ainda não estão nele. */
export async function incluirNovosDoCadastro(pedidoId: string): Promise<Resultado<{ incluidos: number }>> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    await assertPedido(pedidoId, cid)
    const existentes = await sql`SELECT aluno_id, professor_id, turma_id FROM revista_itens WHERE pedido_id = ${pedidoId}`
    const alunosNoPedido = new Set(existentes.filter(e => e.aluno_id).map(e => e.aluno_id))
    const professoresNoPedido = new Set(existentes.filter(e => e.professor_id).map(e => e.professor_id))
    // Professor já no pedido (em qualquer turma) não é incluído de novo; aluno idem
    const novos = (await itensDoCadastro(cid)).filter(l =>
      l.origem === 'aluno' ? !alunosNoPedido.has(l.aluno_id) : !professoresNoPedido.has(l.professor_id),
    )
    if (novos.length) {
      await sql`
        INSERT INTO revista_itens ${sql(novos.map(l => ({ ...l, pedido_id: pedidoId })),
          'pedido_id', 'turma_id', 'origem', 'aluno_id', 'professor_id', 'tipo')}
      `
    }
    return { success: true, incluidos: novos.length }
  } catch (e) {
    return erro(e)
  }
}

// ─── Itens ───────────────────────────────────────────────────────────────────

/** Cadastra (ou atualiza) um pagador fora da EBD e devolve o id */
async function salvarPagadorExterno(cid: string, p: { id?: string | null; nome: string; telefone?: string | null; cargo?: string | null }): Promise<string> {
  const nome = (p.nome ?? '').trim().slice(0, 120)
  if (!nome) throw new Error('Informe o nome de quem paga.')
  const telefone = (p.telefone ?? '').trim().slice(0, 30) || null
  const cargo = p.cargo && CARGOS.some(c => c.label === p.cargo) ? p.cargo : null
  if (p.id) {
    const [r] = await sql`
      UPDATE revista_pagadores SET nome = ${nome}, telefone = ${telefone}, cargo = ${cargo}
      WHERE id = ${p.id} AND congregacao_id = ${cid} AND aluno_id IS NULL AND professor_id IS NULL RETURNING id
    `
    if (!r) throw new Error('Pagador não encontrado.')
    return r.id
  }
  // Evita duplicar a mesma pessoa digitada de novo. Mesmo nome com cargo ou
  // telefone diferente é tratado como outra pessoa.
  const digitos = (telefone ?? '').replace(/\D/g, '')
  const [existe] = await sql`
    SELECT id FROM revista_pagadores
    WHERE congregacao_id = ${cid} AND lower(nome) = lower(${nome}) AND aluno_id IS NULL AND professor_id IS NULL
      AND cargo IS NOT DISTINCT FROM ${cargo}
      AND (${digitos} = '' OR telefone IS NULL OR regexp_replace(telefone, '\D', '', 'g') = ${digitos})
    LIMIT 1
  `
  if (existe) {
    if (telefone) await sql`UPDATE revista_pagadores SET telefone = ${telefone} WHERE id = ${existe.id}`
    return existe.id
  }
  const [r] = await sql`INSERT INTO revista_pagadores (congregacao_id, nome, telefone, cargo) VALUES (${cid}, ${nome}, ${telefone}, ${cargo}) RETURNING id`
  return r.id
}

/** Pagador cadastrado na EBD que não pega revista: um registro por pessoa, reaproveitado */
async function pagadorDoCadastro(cid: string, p: { origem: 'aluno' | 'professor'; id: string }): Promise<string> {
  if (p.origem === 'professor') {
    const [prof] = await sql`SELECT id, nome FROM professores WHERE id = ${p.id} AND congregacao_id = ${cid}`
    if (!prof) throw new Error('Professor não encontrado.')
    const [r] = await sql`
      INSERT INTO revista_pagadores (congregacao_id, nome, professor_id) VALUES (${cid}, ${prof.nome}, ${prof.id})
      ON CONFLICT (congregacao_id, professor_id) WHERE professor_id IS NOT NULL DO UPDATE SET nome = EXCLUDED.nome
      RETURNING id
    `
    return r.id
  }
  const [aluno] = await sql`SELECT id, nome FROM alunos WHERE id = ${p.id} AND congregacao_id = ${cid}`
  if (!aluno) throw new Error('Aluno não encontrado.')
  const [r] = await sql`
    INSERT INTO revista_pagadores (congregacao_id, nome, aluno_id) VALUES (${cid}, ${aluno.nome}, ${aluno.id})
    ON CONFLICT (congregacao_id, aluno_id) WHERE aluno_id IS NOT NULL DO UPDATE SET nome = EXCLUDED.nome
    RETURNING id
  `
  return r.id
}

export async function salvarItem(pedidoId: string, dados: {
  id?: string
  turma_id: string | null
  origem: OrigemItem
  aluno_id?: string | null
  professor_id?: string | null
  nome?: string | null
  telefone?: string | null
  /** Cargo eclesiástico (só pessoa avulsa) */
  cargo?: string | null
  tipo: TipoRevista
  quantidade?: number
  livro_apoio?: boolean
  pagador_id?: string | null
  /** Pagador fora da EBD: com id atualiza o cadastro dele, sem id cadastra um novo */
  pagador_externo?: { id?: string | null; nome: string; telefone?: string | null; cargo?: string | null } | null
  /** Pagador cadastrado na EBD que não está na lista de revistas */
  pagador_cadastro?: { origem: 'aluno' | 'professor'; id: string } | null
}): Promise<Resultado<{ id: string }>> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    await assertPedido(pedidoId, cid)
    if (!ORIGENS.includes(dados.origem)) return { success: false, error: 'Origem inválida.' }
    if (!TIPOS.includes(dados.tipo)) return { success: false, error: 'Tipo de revista inválido.' }
    await assertTurma(dados.turma_id, cid)
    await assertPagador(dados.pagador_id ?? null, pedidoId, dados.id)

    let alunoId: string | null = null
    let professorId: string | null = null
    if (dados.origem === 'aluno') {
      const [a] = dados.aluno_id ? await sql`SELECT id FROM alunos WHERE id = ${dados.aluno_id} AND congregacao_id = ${cid}` : []
      if (!a) return { success: false, error: 'Escolha o aluno.' }
      alunoId = a.id
    } else if (dados.origem === 'professor') {
      const [p] = dados.professor_id ? await sql`SELECT id FROM professores WHERE id = ${dados.professor_id} AND congregacao_id = ${cid}` : []
      if (!p) return { success: false, error: 'Escolha o professor.' }
      professorId = p.id
    }

    const nome = (dados.nome ?? '').trim().slice(0, 120) || null
    if (dados.origem === 'avulso' && !nome) return { success: false, error: 'Informe o nome da pessoa.' }
    let telefone = (dados.telefone ?? '').trim().slice(0, 30) || null
    const cargo = dados.origem === 'avulso' && dados.cargo && CARGOS.some(c => c.label === dados.cargo) ? dados.cargo : null
    const quantidade = Math.max(1, Math.min(500, Math.trunc(Number(dados.quantidade) || 1)))
    let pagador = dados.pagador_id && dados.pagador_id !== dados.id ? dados.pagador_id : null
    let pagadorExterno: string | null = null
    if (dados.origem !== 'reserva' && dados.pagador_cadastro) {
      pagadorExterno = await pagadorDoCadastro(cid, dados.pagador_cadastro)
      pagador = null
    } else if (dados.origem !== 'reserva' && dados.pagador_externo) {
      const ext = dados.pagador_externo
      const mesmaPessoa = dados.origem === 'avulso' && !!nome &&
        ext.nome.trim().toLowerCase() === nome.toLowerCase() && (ext.cargo || null) === cargo
      if (mesmaPessoa) {
        // Avulso pagando "fora da EBD" com o mesmo nome e cargo é ele mesmo: paga a própria
        if (!telefone && ext.telefone?.trim()) telefone = ext.telefone.trim().slice(0, 30)
      } else {
        pagadorExterno = await salvarPagadorExterno(cid, ext)
      }
      pagador = null
    }
    const livro = dados.tipo !== 'livro_apoio' && !!dados.livro_apoio

    if (dados.id) {
      const [r] = await sql`
        UPDATE revista_itens SET turma_id = ${dados.turma_id}, origem = ${dados.origem},
          aluno_id = ${alunoId}, professor_id = ${professorId}, nome = ${nome}, telefone = ${telefone}, cargo = ${cargo},
          tipo = ${dados.tipo}, quantidade = ${quantidade}, livro_apoio = ${livro}, pagador_id = ${pagador}, pagador_externo_id = ${pagadorExterno}
        WHERE id = ${dados.id} AND pedido_id = ${pedidoId}
        RETURNING id
      `
      if (!r) return { success: false, error: 'Revista não encontrada.' }
      return { success: true, id: r.id }
    }
    const [r] = await sql`
      INSERT INTO revista_itens (pedido_id, turma_id, origem, aluno_id, professor_id, nome, telefone, cargo, tipo, quantidade, livro_apoio, pagador_id, pagador_externo_id)
      VALUES (${pedidoId}, ${dados.turma_id}, ${dados.origem}, ${alunoId}, ${professorId}, ${nome}, ${telefone}, ${cargo}, ${dados.tipo}, ${quantidade}, ${livro}, ${pagador}, ${pagadorExterno})
      RETURNING id
    `
    return { success: true, id: r.id }
  } catch (e) {
    return erro(e)
  }
}

/** Alterações rápidas na linha (recebido, pago, tipo, turma, quem paga). */
export async function atualizarItem(itemId: string, patch: {
  recebido?: boolean
  pago?: boolean
  tipo?: TipoRevista
  livro_apoio?: boolean
  turma_id?: string | null
  pagador_id?: string | null
}): Promise<Resultado> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    const [item] = await sql`
      SELECT i.id, i.pedido_id FROM revista_itens i
      JOIN revista_pedidos p ON p.id = i.pedido_id AND p.congregacao_id = ${cid}
      WHERE i.id = ${itemId}
    `
    if (!item) return { success: false, error: 'Revista não encontrada.' }

    if (patch.recebido !== undefined) await sql`UPDATE revista_itens SET recebido = ${!!patch.recebido} WHERE id = ${itemId}`
    if (patch.pago !== undefined) await sql`UPDATE revista_itens SET pago = ${!!patch.pago} WHERE id = ${itemId}`
    if (patch.livro_apoio !== undefined) await sql`UPDATE revista_itens SET livro_apoio = (${!!patch.livro_apoio}::boolean AND tipo <> 'livro_apoio') WHERE id = ${itemId}`
    if (patch.tipo !== undefined) {
      if (!TIPOS.includes(patch.tipo)) return { success: false, error: 'Tipo de revista inválido.' }
      // "Só livro de apoio" não leva livro extra: limpa a marcação para não voltar sozinha depois
      await sql`UPDATE revista_itens SET tipo = ${patch.tipo}, livro_apoio = CASE WHEN ${patch.tipo}::text = 'livro_apoio' THEN false ELSE livro_apoio END WHERE id = ${itemId}`
    }
    if (patch.turma_id !== undefined) {
      await assertTurma(patch.turma_id, cid)
      await sql`UPDATE revista_itens SET turma_id = ${patch.turma_id} WHERE id = ${itemId}`
    }
    if (patch.pagador_id !== undefined) {
      await assertPagador(patch.pagador_id, item.pedido_id, itemId)
      const pagador = patch.pagador_id === itemId ? null : patch.pagador_id
      await sql`UPDATE revista_itens SET pagador_id = ${pagador}, pagador_externo_id = NULL WHERE id = ${itemId}`
    }
    return { success: true }
  } catch (e) {
    return erro(e)
  }
}

/**
 * Telefone só para a cobrança: no pagador fora da EBD, ou gravado na linha do
 * pedido (não altera o cadastro do aluno/professor).
 */
export async function definirTelefonePagamento(
  pedidoId: string,
  alvo: { externoId: string } | { itemId: string },
  telefone: string,
): Promise<Resultado> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    await assertPedido(pedidoId, cid)
    const tel = (telefone ?? '').trim().slice(0, 30) || null
    if ('externoId' in alvo) {
      const [r] = await sql`UPDATE revista_pagadores SET telefone = ${tel} WHERE id = ${alvo.externoId} AND congregacao_id = ${cid} RETURNING id`
      if (!r) return { success: false, error: 'Pagador não encontrado.' }
    } else {
      const [r] = await sql`UPDATE revista_itens SET telefone = ${tel} WHERE id = ${alvo.itemId} AND pedido_id = ${pedidoId} RETURNING id`
      if (!r) return { success: false, error: 'Revista não encontrada.' }
    }
    return { success: true }
  } catch (e) {
    return erro(e)
  }
}

/** Troca quem paga por todas as revistas de um grupo da cobrança */
export async function trocarPagadorGrupo(pedidoId: string, itemIds: string[], escolha: {
  pagador_id?: string | null
  pagador_externo?: { id?: string | null; nome: string; telefone?: string | null; cargo?: string | null } | null
  pagador_cadastro?: { origem: 'aluno' | 'professor'; id: string } | null
}): Promise<Resultado> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    await assertPedido(pedidoId, cid)
    if (!itemIds.length) return { success: true }
    let pagadorItem: string | null = null
    let pagadorExterno: string | null = null
    if (escolha.pagador_cadastro) pagadorExterno = await pagadorDoCadastro(cid, escolha.pagador_cadastro)
    else if (escolha.pagador_externo) pagadorExterno = await salvarPagadorExterno(cid, escolha.pagador_externo)
    else if (escolha.pagador_id) {
      await assertPagador(escolha.pagador_id, pedidoId)
      pagadorItem = escolha.pagador_id
    }
    await sql.begin(async t => {
      const tx = t as unknown as typeof sql // tipagem do postgres.js não expõe a assinatura de chamada
      // Sem escolha = cada um paga a própria; a linha do novo pagador paga a si mesma
      await tx`
        UPDATE revista_itens SET
          pagador_id = CASE WHEN id = ${pagadorItem}::uuid THEN NULL ELSE ${pagadorItem}::uuid END,
          pagador_externo_id = ${pagadorExterno}::uuid
        WHERE pedido_id = ${pedidoId} AND origem <> 'reserva' AND id IN ${tx(itemIds)}
      `
      // Se o novo pagador era pago por alguém do grupo, passa a pagar a própria (evita ciclo)
      if (pagadorItem) await tx`UPDATE revista_itens SET pagador_id = NULL WHERE id = ${pagadorItem} AND pagador_id IN ${tx(itemIds)}`
    })
    return { success: true }
  } catch (e) {
    return erro(e)
  }
}

export async function marcarPagamento(pedidoId: string, itemIds: string[], pago: boolean): Promise<Resultado> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    await assertPedido(pedidoId, cid)
    if (!itemIds.length) return { success: true }
    await sql`UPDATE revista_itens SET pago = ${pago} WHERE pedido_id = ${pedidoId} AND id IN ${sql(itemIds)}`
    return { success: true }
  } catch (e) {
    return erro(e)
  }
}

export async function excluirItem(itemId: string): Promise<Resultado> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    const [item] = await sql`
      SELECT i.* FROM revista_itens i
      JOIN revista_pedidos p ON p.id = i.pedido_id AND p.congregacao_id = ${cid}
      WHERE i.id = ${itemId}
    `
    if (!item) return { success: true }

    // Quem paga por outros continua pagando: as revistas dele saem, a cobrança fica
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM revista_itens WHERE pagador_id = ${itemId}`
    if (n > 0) {
      // Mesma pessoa em outra linha do pedido (ex.: professor em outra turma)?
      const [outra] = item.aluno_id || item.professor_id
        ? await sql`
            SELECT id FROM revista_itens
            WHERE pedido_id = ${item.pedido_id} AND id <> ${itemId} AND pagador_id IS NULL AND pagador_externo_id IS NULL
              AND (aluno_id = ${item.aluno_id} OR professor_id = ${item.professor_id})
            LIMIT 1`
        : []
      if (outra) {
        await sql`UPDATE revista_itens SET pagador_id = ${outra.id} WHERE pagador_id = ${itemId}`
      } else {
        let pagadorId: string
        if (item.professor_id || item.aluno_id) {
          pagadorId = await pagadorDoCadastro(cid, item.professor_id
            ? { origem: 'professor', id: item.professor_id }
            : { origem: 'aluno', id: item.aluno_id })
          if (item.telefone) await sql`UPDATE revista_pagadores SET telefone = ${item.telefone} WHERE id = ${pagadorId}`
        } else {
          pagadorId = await salvarPagadorExterno(cid, {
            nome: item.nome || 'Sem nome', telefone: item.telefone, cargo: item.cargo,
          })
        }
        await sql`UPDATE revista_itens SET pagador_id = NULL, pagador_externo_id = ${pagadorId} WHERE pagador_id = ${itemId}`
      }
    }
    await sql`DELETE FROM revista_itens WHERE id = ${itemId}`
    return { success: true }
  } catch (e) {
    return erro(e)
  }
}

// ─── Categorias e resumo ─────────────────────────────────────────────────────

export async function salvarCategorias(dados: {
  categorias: { id?: string; chave: string; nome: string; faixa_idade: string | null }[]
  /** turma_id → chave da categoria (ou null) */
  turmas: Record<string, string | null>
}): Promise<Resultado> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    const lista = dados.categorias
      .map((c, i) => ({ ...c, nome: c.nome.trim().slice(0, 60), faixa_idade: (c.faixa_idade ?? '').trim().slice(0, 20) || null, ordem: i }))
      .filter(c => c.nome)

    await sql.begin(async t => {
      const tx = t as unknown as typeof sql // tipagem do postgres.js não expõe a assinatura de chamada
      const atuais = await tx`SELECT id FROM revista_categorias WHERE congregacao_id = ${cid}`
      const manter = new Set(lista.filter(c => c.id).map(c => c.id))
      const remover = atuais.map(a => a.id).filter(id => !manter.has(id))
      if (remover.length) await tx`DELETE FROM revista_categorias WHERE congregacao_id = ${cid} AND id IN ${tx(remover)}`

      const idPorChave = new Map<string, string>()
      for (const c of lista) {
        if (c.id && atuais.some(a => a.id === c.id)) {
          await tx`UPDATE revista_categorias SET nome = ${c.nome}, faixa_idade = ${c.faixa_idade}, ordem = ${c.ordem} WHERE id = ${c.id} AND congregacao_id = ${cid}`
          idPorChave.set(c.chave, c.id)
        } else {
          const [n] = await tx`INSERT INTO revista_categorias (congregacao_id, nome, faixa_idade, ordem) VALUES (${cid}, ${c.nome}, ${c.faixa_idade}, ${c.ordem}) RETURNING id`
          idPorChave.set(c.chave, n.id)
        }
      }
      for (const [turmaId, chave] of Object.entries(dados.turmas)) {
        const catId = chave ? idPorChave.get(chave) ?? null : null
        await tx`UPDATE turmas SET revista_categoria_id = ${catId} WHERE id = ${turmaId} AND congregacao_id = ${cid}`
      }
    })
    return { success: true }
  } catch (e) {
    return erro(e)
  }
}

export async function salvarResumo(pedidoId: string, dados: {
  ajustes: AjusteResumo[]
  observacoes: string | null
}): Promise<Resultado> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    await assertPedido(pedidoId, cid)
    const cats = new Set((await sql`SELECT id FROM revista_categorias WHERE congregacao_id = ${cid}`).map(c => c.id))
    const int = (v: unknown) => (v === null || v === undefined || v === '' ? null : Math.max(0, Math.trunc(Number(v)) || 0))

    await sql.begin(async t => {
      const tx = t as unknown as typeof sql // tipagem do postgres.js não expõe a assinatura de chamada
      await tx`DELETE FROM revista_resumo_ajustes WHERE pedido_id = ${pedidoId}`
      for (const a of dados.ajustes) {
        if (!cats.has(a.categoria_id)) continue
        const p = int(a.professor), al = int(a.aluno), l = int(a.livro_apoio)
        if (p === null && al === null && l === null) continue
        await tx`
          INSERT INTO revista_resumo_ajustes (pedido_id, categoria_id, professor, aluno, livro_apoio)
          VALUES (${pedidoId}, ${a.categoria_id}, ${p}, ${al}, ${l})
        `
      }
      await tx`UPDATE revista_pedidos SET observacoes = ${(dados.observacoes ?? '').trim().slice(0, 2000) || null} WHERE id = ${pedidoId}`
    })
    return { success: true }
  } catch (e) {
    return erro(e)
  }
}

// ─── Mensagem de cobrança ────────────────────────────────────────────────────

export async function salvarConfigRevista(dados: ConfigRevista): Promise<Resultado> {
  try {
    const { cid } = await exigirModulo('revistas', 'editar')
    const msg = (dados.mensagem_cobranca ?? '').trim()
    if (!msg) return { success: false, error: 'A mensagem precisa ter texto.' }
    if (msg.length > 2000) return { success: false, error: 'Mensagem muito longa (máx. 2000 caracteres).' }
    const pix = (dados.chave_pix ?? '').trim().slice(0, 120) || null
    await sql`
      INSERT INTO revista_config (congregacao_id, mensagem_cobranca, chave_pix, updated_at)
      VALUES (${cid}, ${msg}, ${pix}, NOW())
      ON CONFLICT (congregacao_id) DO UPDATE
        SET mensagem_cobranca = EXCLUDED.mensagem_cobranca, chave_pix = EXCLUDED.chave_pix, updated_at = NOW()
    `
    return { success: true }
  } catch (e) {
    return erro(e)
  }
}
