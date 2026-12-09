"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { StatCard } from '@/components/ui/stat-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DeleteConfirmDialog } from '@/components/ui/delete-confirm-dialog'
import {
  BookCopy, CircleDollarSign, Loader2, MessageSquareText, PackageCheck, Plus, Search, Tags, Trash2, UserPlus, Wallet,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import {
  atualizarItem, buscarRevistas, definirTelefonePagamento, excluirItem, excluirPedido, incluirNovosDoCadastro, marcarPagamento,
} from '@/actions/revistas'
import { moeda, nomeExibicao, nomeTrimestre, precoDoItem, type ItemRevista } from '@/lib/revistas'
import { toast } from '@/lib/toast'
import type { DadosRevistas } from './_tipos'
import { ListaRevistas } from './_Lista'
import { Pagamentos } from './_Pagamentos'
import { Resumo } from './_Resumo'
import {
  CategoriasDialog, ItemDialog, MensagemCobrancaDialog, NovoPedidoDialog, PrecosDialog, TrocarPagadorDialog,
} from './_Dialogos'

type Patch = Partial<Pick<ItemRevista, 'recebido' | 'pago' | 'tipo' | 'livro_apoio'>>

export default function RevistasPage() {
  const { podeEditar: podeEditarModulo } = useAuth()
  const podeEditar = podeEditarModulo('revistas')

  const [dados, setDados] = useState<DadosRevistas | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [pedidoId, setPedidoId] = useState<string | null>(null)
  const [aba, setAba] = useState('lista')
  const [busca, setBusca] = useState('')
  const [filtroLista, setFiltroLista] = useState<'todos' | 'nao_recebido' | 'nao_pago'>('todos')

  const [novoPedidoOpen, setNovoPedidoOpen] = useState(false)
  const [precosOpen, setPrecosOpen] = useState(false)
  const [categoriasOpen, setCategoriasOpen] = useState(false)
  const [mensagemOpen, setMensagemOpen] = useState(false)
  const [itemDialog, setItemDialog] = useState<{ item: ItemRevista | null; turma: string | null } | null>(null)
  const [excluindoItem, setExcluindoItem] = useState<ItemRevista | null>(null)
  const [excluindoPedido, setExcluindoPedido] = useState(false)
  const [incluindo, setIncluindo] = useState(false)
  const [trocaPagador, setTrocaPagador] = useState<{ nomeAtual: string; itens: ItemRevista[] } | null>(null)

  const carregar = useCallback(async (id?: string | null) => {
    try {
      const d = await buscarRevistas(id ?? null)
      setDados(d)
      setPedidoId(d.pedido?.id ?? null)
      setErro(null)
    } catch (e: any) {
      setErro(e?.message ?? 'Erro ao carregar.')
    }
  }, [])

  useEffect(() => { carregar() }, [carregar])
  const recarregar = () => carregar(pedidoId)

  // Alteração rápida com atualização otimista
  async function atualizar(item: ItemRevista, patch: Patch) {
    const local = patch.tipo === 'livro_apoio' ? { ...patch, livro_apoio: false } : patch
    setDados(d => d && { ...d, itens: d.itens.map(i => (i.id === item.id ? { ...i, ...local } : i)) })
    const res = await atualizarItem(item.id, patch)
    if (!res.success) { toast(res.error, 'error'); recarregar() }
  }

  async function marcarGrupo(ids: string[], pago: boolean) {
    if (!dados?.pedido) return
    setDados(d => d && { ...d, itens: d.itens.map(i => (ids.includes(i.id) ? { ...i, pago } : i)) })
    const res = await marcarPagamento(dados.pedido.id, ids, pago)
    if (!res.success) { toast(res.error, 'error'); recarregar() }
    else toast(pago ? 'Pagamento registrado.' : 'Pagamento desfeito.', 'success')
  }

  async function salvarTelefonePagamento(alvo: { externoId: string } | { itemId: string }, telefone: string) {
    if (!dados?.pedido) return false
    const res = await definirTelefonePagamento(dados.pedido.id, alvo, telefone)
    if (!res.success) { toast(res.error, 'error'); return false }
    toast('Telefone salvo para a cobrança.', 'success')
    await recarregar()
    return true
  }

  async function confirmarExcluirItem() {
    if (!excluindoItem) return
    const res = await excluirItem(excluindoItem.id)
    setExcluindoItem(null)
    if (!res.success) { toast(res.error, 'error'); return }
    toast('Revista removida do pedido.', 'success')
    recarregar()
  }

  async function confirmarExcluirPedido() {
    if (!dados?.pedido) return
    const res = await excluirPedido(dados.pedido.id)
    setExcluindoPedido(false)
    if (!res.success) { toast(res.error, 'error'); return }
    toast('Pedido excluído.', 'success')
    carregar(null)
  }

  async function incluirNovos() {
    if (!dados?.pedido) return
    setIncluindo(true)
    const res = await incluirNovosDoCadastro(dados.pedido.id)
    setIncluindo(false)
    if (!res.success) { toast(res.error, 'error'); return }
    toast(res.incluidos ? `${res.incluidos} pessoa(s) incluída(s) do cadastro.` : 'Todos do cadastro já estão no pedido.', 'success')
    if (res.incluidos) recarregar()
  }

  const itensFiltrados = useMemo(() => {
    if (!dados) return []
    const termo = busca.trim().toLowerCase()
    return dados.itens.filter(i =>
      (!termo || nomeExibicao(i).toLowerCase().includes(termo)) &&
      (filtroLista === 'todos' ||
        (filtroLista === 'nao_recebido' && !i.recebido) ||
        (filtroLista === 'nao_pago' && !i.pago && i.origem !== 'reserva')),
    )
  }, [dados, busca, filtroLista])

  const stats = useMemo(() => {
    const s = { revistas: 0, recebidas: 0, total: 0, pago: 0, aberto: 0, reservas: 0 }
    if (!dados?.pedido) return s
    for (const i of dados.itens) {
      s.revistas += i.quantidade
      if (i.recebido) s.recebidas += i.quantidade
      if (i.origem === 'reserva') { s.reservas += i.quantidade; continue }
      const v = precoDoItem(i, dados.pedido.precos)
      s.total += v
      if (i.pago) s.pago += v
      else s.aberto += v
    }
    return s
  }, [dados])

  const pagosPorExcluido = excluindoItem ? (dados?.itens.filter(i => i.pagador_id === excluindoItem.id).length ?? 0) : 0

  if (erro) {
    return (
      <div className="py-16 text-center space-y-2">
        <p className="font-medium">Não foi possível carregar as revistas.</p>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">{erro}</p>
        <p className="text-xs text-muted-foreground">Se for o primeiro uso, confira se o script <code>docs/revistas.sql</code> já foi rodado no Supabase.</p>
      </div>
    )
  }

  if (!dados) {
    return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
  }

  const pedido = dados.pedido

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col lg:flex-row lg:items-end gap-4">
        <div className="flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <BookCopy className="h-7 w-7" />Revistas
          </h1>
          <p className="text-muted-foreground mt-1">Pedido, entrega e pagamento das revistas da EBD por trimestre</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {dados.pedidos.length > 0 && (
            <Select value={pedidoId ?? ''} onValueChange={id => { setPedidoId(id); carregar(id) }}>
              <SelectTrigger className="w-56"><SelectValue placeholder="Escolha o pedido" /></SelectTrigger>
              <SelectContent>
                {dados.pedidos.map(p => <SelectItem key={p.id} value={p.id}>{nomeTrimestre(p.ano, p.trimestre)}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          {podeEditar && (
            <Button onClick={() => setNovoPedidoOpen(true)}><Plus className="h-4 w-4 mr-2" />Novo pedido</Button>
          )}
        </div>
      </div>

      {!pedido ? (
        <Card>
          <CardContent className="py-14 text-center space-y-3">
            <BookCopy className="h-10 w-10 text-muted-foreground mx-auto" />
            <p className="font-medium">Nenhum pedido de revista ainda</p>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Crie o pedido do próximo trimestre. Os alunos e professores do cadastro entram na lista, e você ajusta à vontade sem mexer na chamada.
            </p>
            {podeEditar && <Button onClick={() => setNovoPedidoOpen(true)}><Plus className="h-4 w-4 mr-2" />Criar pedido</Button>}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Indicadores */}
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <StatCard title="Revistas" value={stats.revistas} icon={BookCopy}
              description={stats.reservas ? `${stats.reservas} de reserva` : 'no pedido'} />
            <StatCard title="Entregues" value={`${stats.recebidas}/${stats.revistas}`} icon={PackageCheck} description="marcadas como recebido" />
            <StatCard title="Recebido" value={moeda(stats.pago)} icon={Wallet} valueClassName="text-green-600"
              description={`de ${moeda(stats.total)}`} />
            <StatCard title="Em aberto" value={moeda(stats.aberto)} icon={CircleDollarSign}
              valueClassName={stats.aberto ? 'text-amber-600 dark:text-amber-400' : ''} description="falta receber" />
          </div>

          {/* Configurações do pedido */}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">
              Preços: Professor {moeda(pedido.precos.professor)} · Aluno {moeda(pedido.precos.aluno)} · Livro de apoio {moeda(pedido.precos.livro_apoio)}
            </span>
            <div className="flex flex-wrap gap-1 sm:ml-auto">
              {podeEditar && <Button size="sm" variant="ghost" onClick={() => setPrecosOpen(true)}><CircleDollarSign className="h-4 w-4 mr-1.5" />Preços</Button>}
              {podeEditar && <Button size="sm" variant="ghost" onClick={() => setCategoriasOpen(true)}><Tags className="h-4 w-4 mr-1.5" />Categorias</Button>}
              <Button size="sm" variant="ghost" onClick={() => setMensagemOpen(true)}><MessageSquareText className="h-4 w-4 mr-1.5" />Mensagem de cobrança</Button>
              {podeEditar && (
                <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setExcluindoPedido(true)}>
                  <Trash2 className="h-4 w-4 mr-1.5" />Excluir pedido
                </Button>
              )}
            </div>
          </div>

          <Tabs value={aba} onValueChange={setAba}>
            <TabsList>
              <TabsTrigger value="lista">Lista</TabsTrigger>
              <TabsTrigger value="pagamentos">Pagamentos</TabsTrigger>
              <TabsTrigger value="resumo">Resumo do pedido</TabsTrigger>
            </TabsList>

            <TabsContent value="lista" className="mt-4 space-y-4">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar pessoa" className="pl-9" />
                </div>
                <Select value={filtroLista} onValueChange={v => setFiltroLista(v as typeof filtroLista)}>
                  <SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todas as revistas</SelectItem>
                    <SelectItem value="nao_recebido">Não recebidas</SelectItem>
                    <SelectItem value="nao_pago">Não pagas</SelectItem>
                  </SelectContent>
                </Select>
                {podeEditar && (
                  <Button variant="outline" onClick={incluirNovos} disabled={incluindo} title="Inclui alunos e professores cadastrados que ainda não estão no pedido">
                    {incluindo ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <UserPlus className="h-4 w-4 mr-2" />}Incluir novos do cadastro
                  </Button>
                )}
              </div>
              <ListaRevistas
                itens={itensFiltrados}
                turmas={dados.turmas}
                externos={dados.pagadoresExternos}
                podeEditar={podeEditar}
                filtrando={!!busca.trim() || filtroLista !== 'todos'}
                onAtualizar={atualizar}
                onEditar={item => setItemDialog({ item, turma: item.turma_id })}
                onNovo={turma => setItemDialog({ item: null, turma })}
                onExcluir={setExcluindoItem}
              />
            </TabsContent>

            <TabsContent value="pagamentos" className="mt-4">
              <Pagamentos
                itens={dados.itens}
                pedido={pedido}
                turmas={dados.turmas}
                config={dados.config}
                externos={dados.pagadoresExternos}
                podeEditar={podeEditar}
                onAtualizar={atualizar}
                onMarcarGrupo={marcarGrupo}
                onTelefone={salvarTelefonePagamento}
                onTrocarPagador={(nomeAtual, itens) => setTrocaPagador({ nomeAtual, itens })}
              />
            </TabsContent>

            <TabsContent value="resumo" className="mt-4">
              <Resumo dados={dados} podeEditar={podeEditar} onSalvo={recarregar} onCategorias={() => setCategoriasOpen(true)} />
            </TabsContent>
          </Tabs>
        </>
      )}

      <NovoPedidoDialog open={novoPedidoOpen} onClose={() => setNovoPedidoOpen(false)} pedidos={dados.pedidos} onCriado={id => carregar(id)} />
      {pedido && <PrecosDialog open={precosOpen} onClose={() => setPrecosOpen(false)} pedido={pedido} onSalvo={recarregar} />}
      <CategoriasDialog open={categoriasOpen} onClose={() => setCategoriasOpen(false)} dados={dados} onSalvo={recarregar} />
      <MensagemCobrancaDialog open={mensagemOpen} onClose={() => setMensagemOpen(false)} config={dados.config}
        somenteLeitura={!podeEditar} onSalvo={recarregar} />
      {pedido && (
        <ItemDialog
          open={!!itemDialog}
          onClose={() => setItemDialog(null)}
          pedidoId={pedido.id}
          item={itemDialog?.item ?? null}
          turmaInicial={itemDialog?.turma ?? null}
          dados={dados}
          onSalvo={recarregar}
        />
      )}
      {pedido && (
        <TrocarPagadorDialog
          open={!!trocaPagador}
          onClose={() => setTrocaPagador(null)}
          pedidoId={pedido.id}
          nomeAtual={trocaPagador?.nomeAtual ?? ''}
          itens={trocaPagador?.itens ?? []}
          dados={dados}
          onSalvo={recarregar}
        />
      )}
      <DeleteConfirmDialog
        open={!!excluindoItem}
        onOpenChange={v => { if (!v) setExcluindoItem(null) }}
        title="Remover revista"
        description={<>
          Remover <strong>{excluindoItem ? nomeExibicao(excluindoItem) : ''}</strong> deste pedido? O cadastro e a chamada não mudam.
          {pagosPorExcluido > 0 && (
            <span className="block mt-2 text-muted-foreground">
              Esta pessoa paga {pagosPorExcluido} outra{pagosPorExcluido > 1 ? 's' : ''} revista{pagosPorExcluido > 1 ? 's' : ''} e continua pagando: só a revista dela sai do pedido.
            </span>
          )}
        </>}
        onConfirm={confirmarExcluirItem}
        confirmLabel="Remover"
      />
      <DeleteConfirmDialog
        open={excluindoPedido}
        onOpenChange={setExcluindoPedido}
        title="Excluir pedido"
        description={<>Excluir o pedido do <strong>{pedido ? nomeTrimestre(pedido.ano, pedido.trimestre) : ''}</strong> com todas as revistas, entregas e pagamentos marcados? Isso não pode ser desfeito.</>}
        onConfirm={confirmarExcluirPedido}
      />
    </div>
  )
}
