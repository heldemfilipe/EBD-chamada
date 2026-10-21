"use client"

import { useEffect, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { CheckCircle2, XCircle } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { buscarFrequenciaAluno } from '@/actions/relatorios'
import { cn } from '@/lib/utils'

export interface AlunoFaltasAlvo { id: string; nome: string }

type Registro = Awaited<ReturnType<typeof buscarFrequenciaAluno>>[number]

const fmtData = (iso: string) => format(parseISO(iso), "dd/MM/yyyy (EEEE)", { locale: ptBR })

/** Datas em que o aluno faltou (e, opcionalmente, todas as aulas) no período do relatório. */
export function FaltasAlunoDialog({
  aluno, chamadaIds, labelPeriodo, onClose,
}: {
  aluno: AlunoFaltasAlvo | null
  chamadaIds: string[]
  labelPeriodo: string
  onClose: () => void
}) {
  const [registros, setRegistros] = useState<Registro[] | null>(null)
  const [erro, setErro] = useState(false)
  const [mostrarTodas, setMostrarTodas] = useState(false)

  const alunoId = aluno?.id
  useEffect(() => {
    if (!alunoId) return
    let cancelado = false
    setRegistros(null); setErro(false); setMostrarTodas(false)
    buscarFrequenciaAluno(alunoId, chamadaIds)
      .then(r => { if (!cancelado) setRegistros(r) })
      .catch(() => { if (!cancelado) setErro(true) })
    return () => { cancelado = true }
  }, [alunoId]) // eslint-disable-line react-hooks/exhaustive-deps

  const faltas = registros?.filter(r => !r.presente) ?? []
  const presentes = (registros?.length ?? 0) - faltas.length
  const lista = mostrarTodas ? registros ?? [] : faltas

  return (
    <Dialog open={!!aluno} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[460px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-6">{aluno?.nome}</DialogTitle>
          <DialogDescription>{labelPeriodo}</DialogDescription>
        </DialogHeader>

        {erro ? (
          <p className="text-sm text-red-600">Não foi possível carregar as faltas. Tente novamente.</p>
        ) : registros === null ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border bg-muted/30 p-2.5 text-center">
                <p className="text-lg font-bold">{registros.length}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Aulas</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-2.5 text-center">
                <p className="text-lg font-bold text-green-600">{presentes}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Presenças</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-2.5 text-center">
                <p className={cn('text-lg font-bold', faltas.length ? 'text-red-600' : 'text-green-600')}>{faltas.length}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Faltas</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  {mostrarTodas ? `Todas as aulas (${registros.length})` : `Datas das faltas (${faltas.length})`}
                </p>
                {registros.length > 0 && faltas.length > 0 && (
                  <button onClick={() => setMostrarTodas(v => !v)} className="text-xs text-primary hover:underline">
                    {mostrarTodas ? 'Ver só as faltas' : 'Ver todas as aulas'}
                  </button>
                )}
              </div>
              {lista.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {registros.length === 0 ? 'Nenhum registro de chamada no período.' : 'Nenhuma falta no período. 🎉'}
                </p>
              ) : (
                <div className="rounded-lg border divide-y max-h-[320px] overflow-y-auto">
                  {lista.map(r => (
                    <div key={r.chamada_id} className="flex items-center gap-3 px-3 py-2 text-sm">
                      {r.presente
                        ? <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0" />
                        : <XCircle className="h-4 w-4 text-red-500 flex-shrink-0" />}
                      <span className="flex-1 min-w-0">{fmtData(r.data)}</span>
                      <span className="text-xs text-muted-foreground truncate max-w-[40%]">{r.turma_nome}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
