"use client"

import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Copy, FileSpreadsheet, Loader2, RotateCcw, Save, Tags } from 'lucide-react'
import { cn } from '@/lib/utils'
import { salvarResumo } from '@/actions/revistas'
import { moeda, nomeTrimestre, temLivroExtra, type AjusteResumo, type TipoRevista } from '@/lib/revistas'
import { toast } from '@/lib/toast'
import type { DadosRevistas } from './_tipos'

const COLUNAS: { id: TipoRevista; label: string }[] = [
  { id: 'professor', label: 'Professor' },
  { id: 'aluno', label: 'Aluno' },
  { id: 'livro_apoio', label: 'Livro Apoio' },
]

type Contagem = Record<TipoRevista, number>
type Edicao = Record<string, Record<TipoRevista, string>>
const zero = (): Contagem => ({ professor: 0, aluno: 0, livro_apoio: 0 })

export function Resumo({ dados, podeEditar, onSalvo, onCategorias }: {
  dados: DadosRevistas
  podeEditar: boolean
  onSalvo: () => void
  onCategorias: () => void
}) {
  const pedido = dados.pedido!
  const [edicao, setEdicao] = useState<Edicao>({})
  const [obs, setObs] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    const e: Edicao = {}
    for (const a of dados.ajustes) {
      e[a.categoria_id] = {
        professor: a.professor === null ? '' : String(a.professor),
        aluno: a.aluno === null ? '' : String(a.aluno),
        livro_apoio: a.livro_apoio === null ? '' : String(a.livro_apoio),
      }
    }
    setEdicao(e)
    setObs(pedido.observacoes ?? '')
  }, [dados.ajustes, pedido.observacoes])

  // Calculado a partir da lista do pedido
  const { calculado, semCategoria } = useMemo(() => {
    const catDaTurma = new Map(dados.turmas.map(t => [t.id, t.revista_categoria_id]))
    const calc = new Map<string, Contagem>()
    const sem = zero()
    for (const i of dados.itens) {
      const cat = i.turma_id ? catDaTurma.get(i.turma_id) : null
      const alvo = cat ? (calc.get(cat) ?? calc.set(cat, zero()).get(cat)!) : sem
      alvo[i.tipo] += i.quantidade
      if (temLivroExtra(i)) alvo.livro_apoio += i.quantidade
    }
    return { calculado: calc, semCategoria: sem }
  }, [dados.itens, dados.turmas])

  const valorFinal = (catId: string, tipo: TipoRevista): number => {
    const v = edicao[catId]?.[tipo]
    return v !== undefined && v !== '' ? Math.max(0, Number(v) || 0) : calculado.get(catId)?.[tipo] ?? 0
  }

  const temSemCategoria = semCategoria.professor + semCategoria.aluno + semCategoria.livro_apoio > 0
  const totais = zero()
  for (const c of dados.categorias) COLUNAS.forEach(col => { totais[col.id] += valorFinal(c.id, col.id) })
  COLUNAS.forEach(col => { totais[col.id] += semCategoria[col.id] })
  const valorEstimado = COLUNAS.reduce((s, col) => s + totais[col.id] * pedido.precos[col.id], 0)

  function alterar(catId: string, tipo: TipoRevista, valor: string) {
    setEdicao(e => ({
      ...e,
      [catId]: { ...(e[catId] ?? { professor: '', aluno: '', livro_apoio: '' }), [tipo]: valor.replace(/\D/g, '') },
    }))
  }

  async function salvar() {
    setSalvando(true)
    const ajustes: AjusteResumo[] = Object.entries(edicao).map(([categoria_id, v]) => ({
      categoria_id,
      professor: v.professor === '' ? null : Number(v.professor),
      aluno: v.aluno === '' ? null : Number(v.aluno),
      livro_apoio: v.livro_apoio === '' ? null : Number(v.livro_apoio),
    }))
    const res = await salvarResumo(pedido.id, { ajustes, observacoes: obs })
    setSalvando(false)
    if (!res.success) { toast(res.error, 'error'); return }
    toast('Resumo salvo.', 'success')
    onSalvo()
  }

  const linhas = [
    ...dados.categorias.map(c => ({ idade: c.faixa_idade ?? '', nome: c.nome, v: COLUNAS.map(col => valorFinal(c.id, col.id)) })),
    ...(temSemCategoria ? [{ idade: '', nome: 'Sem categoria', v: COLUNAS.map(col => semCategoria[col.id]) }] : []),
  ]

  async function copiar(formato: 'texto' | 'planilha') {
    let texto: string
    if (formato === 'planilha') {
      texto = [
        ['Idade', 'Turma', ...COLUNAS.map(c => c.label)].join('\t'),
        ...linhas.map(l => [l.idade, l.nome, ...l.v.map(n => (n ? String(n) : ''))].join('\t')),
        ['', 'Total', ...COLUNAS.map(c => String(totais[c.id]))].join('\t'),
      ].join('\n')
    } else {
      const fmt = (v: number[]) => COLUNAS.map((c, i) => (v[i] ? `${v[i]} ${c.label.toLowerCase()}` : null)).filter(Boolean).join(', ') || '—'
      texto = [
        `*Pedido de revistas — ${nomeTrimestre(pedido.ano, pedido.trimestre)}*`,
        '',
        ...linhas.filter(l => l.v.some(Boolean)).map(l => `• ${l.nome}${l.idade ? ` (${l.idade})` : ''}: ${fmt(l.v)}`),
        '',
        `*Total:* ${fmt(COLUNAS.map(c => totais[c.id]))}`,
        ...(obs.trim() ? ['', obs.trim()] : []),
      ].join('\n')
    }
    try {
      await navigator.clipboard.writeText(texto)
      toast(formato === 'planilha' ? 'Tabela copiada. Cole na planilha.' : 'Resumo copiado.', 'success')
    } catch {
      toast('Não foi possível copiar.', 'error')
    }
  }

  if (dados.categorias.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center space-y-3">
          <Tags className="h-8 w-8 text-muted-foreground mx-auto" />
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Para montar o resumo do pedido, cadastre as categorias de revista (Adultos, Jovens, Juniores...) e diga em qual delas cada turma entra.
          </p>
          {podeEditar && <Button onClick={onCategorias}><Tags className="h-4 w-4 mr-2" />Configurar categorias</Button>}
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-start gap-3 space-y-0">
        <div className="flex-1">
          <CardTitle className="text-base">Resumo do pedido · {nomeTrimestre(pedido.ano, pedido.trimestre)}</CardTitle>
          <CardDescription>
            Os números vêm da lista. Para pedir a mais (ou a menos), digite o valor: o calculado continua aparecendo ao lado.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          {podeEditar && <Button size="sm" variant="ghost" onClick={onCategorias}><Tags className="h-4 w-4 mr-1.5" />Categorias</Button>}
          <Button size="sm" variant="outline" onClick={() => copiar('texto')}><Copy className="h-4 w-4 mr-1.5" />Copiar texto</Button>
          <Button size="sm" variant="outline" onClick={() => copiar('planilha')}><FileSpreadsheet className="h-4 w-4 mr-1.5" />Copiar para planilha</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-orange-500 text-white">
                <th className="text-left font-semibold px-3 py-2 w-20">Idade</th>
                <th className="text-left font-semibold px-3 py-2">Turma</th>
                {COLUNAS.map(c => <th key={c.id} className="font-semibold px-3 py-2 w-28">{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {dados.categorias.map(c => (
                <tr key={c.id} className="border-t bg-orange-500/5">
                  <td className="px-3 py-1.5 text-muted-foreground">{c.faixa_idade}</td>
                  <td className="px-3 py-1.5 font-medium">{c.nome}</td>
                  {COLUNAS.map(col => {
                    const calc = calculado.get(c.id)?.[col.id] ?? 0
                    const editado = edicao[c.id]?.[col.id] ?? ''
                    const diferente = editado !== '' && Number(editado) !== calc
                    return (
                      <td key={col.id} className="px-2 py-1">
                        <div className="flex items-center justify-center gap-1">
                          <Input
                            inputMode="numeric"
                            value={editado}
                            placeholder={String(calc)}
                            disabled={!podeEditar}
                            onChange={e => alterar(c.id, col.id, e.target.value)}
                            className={cn('h-8 w-16 text-center tabular-nums', diferente && 'border-amber-500 font-semibold')}
                          />
                          {diferente && (
                            <button type="button" title={`Calculado: ${calc}. Clique para voltar ao calculado.`}
                              onClick={() => alterar(c.id, col.id, '')}
                              className="text-[10px] text-muted-foreground hover:text-foreground inline-flex items-center">
                              <RotateCcw className="h-3 w-3 mr-0.5" />{calc}
                            </button>
                          )}
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
              {temSemCategoria && (
                <tr className="border-t">
                  <td className="px-3 py-1.5" />
                  <td className="px-3 py-1.5 text-muted-foreground italic" title="Turmas sem categoria configurada">Sem categoria</td>
                  {COLUNAS.map(col => <td key={col.id} className="px-3 py-1.5 text-center tabular-nums text-muted-foreground">{semCategoria[col.id] || ''}</td>)}
                </tr>
              )}
              <tr className="border-t-2 font-semibold">
                <td className="px-3 py-2" />
                <td className="px-3 py-2">Total</td>
                {COLUNAS.map(col => <td key={col.id} className="px-3 py-2 text-center tabular-nums">{totais[col.id]}</td>)}
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-sm text-muted-foreground">
          Valor estimado do pedido: <strong className="text-foreground">{moeda(valorEstimado)}</strong>
          <span className="text-xs"> (pelos preços de venda deste trimestre)</span>
        </p>

        <div className="space-y-1.5">
          <Label>Observações do pedido</Label>
          <Textarea rows={3} value={obs} disabled={!podeEditar} onChange={e => setObs(e.target.value)}
            placeholder="Ex.: entregar até dia 20, falar com o irmão fulano..." />
        </div>

        {podeEditar && (
          <div className="flex justify-end">
            <Button onClick={salvar} disabled={salvando}>
              {salvando ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}Salvar resumo
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
