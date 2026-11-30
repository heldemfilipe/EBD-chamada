"use client"

import { Fragment, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { HelpCircle, Search, ChevronDown, ArrowRight, Lightbulb, AlertTriangle, Eye } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import { SECOES_AJUDA, type Bloco, type SecaoAjuda } from '@/lib/ajuda'

/** Renderiza **negrito** dentro do texto */
function Texto({ texto }: { texto: string }) {
  const partes = texto.split(/\*\*(.+?)\*\*/g)
  return (
    <>
      {partes.map((p, i) => (i % 2 === 1 ? <strong key={i} className="font-semibold text-foreground">{p}</strong> : <Fragment key={i}>{p}</Fragment>))}
    </>
  )
}

function BlocoView({ bloco }: { bloco: Bloco }) {
  switch (bloco.tipo) {
    case 'p':
      return <p className="text-sm text-muted-foreground leading-relaxed"><Texto texto={bloco.texto} /></p>
    case 'passos':
      return (
        <ol className="space-y-2">
          {bloco.itens.map((item, i) => (
            <li key={i} className="flex gap-3 text-sm text-muted-foreground">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/15 text-primary text-xs font-bold flex items-center justify-center">
                {i + 1}
              </span>
              <span className="pt-0.5 leading-relaxed"><Texto texto={item} /></span>
            </li>
          ))}
        </ol>
      )
    case 'lista':
      return (
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-muted-foreground marker:text-primary">
          {bloco.itens.map((item, i) => <li key={i} className="leading-relaxed"><Texto texto={item} /></li>)}
        </ul>
      )
    case 'dica':
    case 'atencao': {
      const dica = bloco.tipo === 'dica'
      const Icone = dica ? Lightbulb : AlertTriangle
      return (
        <div className={cn(
          'flex gap-3 rounded-lg border-l-4 px-4 py-3 text-sm',
          dica ? 'border-emerald-500 bg-emerald-500/10' : 'border-amber-500 bg-amber-500/10',
        )}>
          <Icone className={cn('h-4 w-4 flex-shrink-0 mt-0.5', dica ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400')} />
          <div className="leading-relaxed">
            <span className={cn('font-semibold mr-1', dica ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400')}>
              {dica ? 'Dica:' : 'Atenção:'}
            </span>
            <Texto texto={bloco.texto} />
          </div>
        </div>
      )
    }
    case 'tabela':
      return (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>{bloco.cabecalho.map(h => <th key={h} className="text-left font-semibold px-3 py-2">{h}</th>)}</tr>
            </thead>
            <tbody>
              {bloco.linhas.map((linha, i) => (
                <tr key={i} className="border-t">
                  {linha.map((cel, j) => (
                    <td key={j} className={cn('px-3 py-2 align-top', j === 0 ? 'font-medium whitespace-nowrap' : 'text-muted-foreground')}>
                      <Texto texto={cel} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
  }
}

function textoDaSecao(s: SecaoAjuda): string {
  const blocos = s.topicos.flatMap(t => [t.titulo, ...t.blocos.flatMap(b => {
    if (b.tipo === 'passos' || b.tipo === 'lista') return b.itens
    if (b.tipo === 'tabela') return [...b.cabecalho, ...b.linhas.flat()]
    return [b.texto]
  })])
  return [s.titulo, s.resumo, ...blocos].join(' ')
}

function normalizar(t: string) {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\*/g, '').toLowerCase()
}

export default function AjudaPage() {
  const { modulosPermitidos, podeEditar, podeGerenciarUsuarios, isAdminGeral, loading } = useAuth()
  const [busca, setBusca] = useState('')
  const [abertas, setAbertas] = useState<Set<string>>(new Set())

  // Só as telas e tópicos que a pessoa consegue usar
  const secoes = useMemo(() => {
    return SECOES_AJUDA
      .filter(s => {
        if (s.somenteAdmin) return podeGerenciarUsuarios || isAdminGeral
        if (s.modulo) return modulosPermitidos.includes(s.modulo)
        return true
      })
      .map(s => {
        const soVisualiza = !!s.modulo && !podeEditar(s.modulo)
        return {
          ...s,
          soVisualiza,
          href: s.somenteAdmin && !podeGerenciarUsuarios ? '/congregacoes' : s.href,
          topicos: s.topicos.filter(t =>
            (!t.exigeEditar || !soVisualiza) && (!t.somenteAdminGeral || isAdminGeral),
          ),
        }
      })
      .filter(s => s.topicos.length > 0)
  }, [modulosPermitidos, podeEditar, podeGerenciarUsuarios, isAdminGeral])

  const termo = normalizar(busca.trim())
  const visiveis = termo ? secoes.filter(s => normalizar(textoDaSecao(s)).includes(termo)) : secoes

  // Abre a seção indicada no endereço (ex.: /ajuda#chamada) — usado pelo botão "?" das telas
  useEffect(() => {
    if (loading) return
    const abrirHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1))
      if (!id) return
      setAbertas(prev => new Set(prev).add(id))
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    }
    abrirHash()
    window.addEventListener('hashchange', abrirHash)
    return () => window.removeEventListener('hashchange', abrirHash)
  }, [loading])

  const alternar = (id: string) => {
    setAbertas(prev => {
      const novo = new Set(prev)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

  const irPara = (id: string) => {
    setAbertas(prev => new Set(prev).add(id))
    history.replaceState(null, '', `#${id}`)
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  if (loading) return null

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
          <HelpCircle className="h-7 w-7" />
          Ajuda
        </h1>
        <p className="text-muted-foreground mt-1">
          Guia de uso das telas que estão liberadas para você
        </p>
      </div>

      {/* Índice */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={busca}
              onChange={e => setBusca(e.target.value)}
              placeholder="Buscar na ajuda (ex.: visitante, senha, WhatsApp)"
              className="pl-9"
            />
          </div>
          {!termo && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {secoes.map(s => {
                const Icone = s.icone
                return (
                  <button
                    key={s.id}
                    onClick={() => irPara(s.id)}
                    className="flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm text-left hover:bg-accent transition-colors"
                  >
                    <Icone className="h-4 w-4 text-primary flex-shrink-0" />
                    <span className="font-medium truncate">{s.titulo}</span>
                  </button>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {visiveis.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-8">
          Nada encontrado para “{busca}”.
        </p>
      )}

      {/* Seções */}
      <div className="space-y-3">
        {visiveis.map(s => {
          const Icone = s.icone
          const aberta = !!termo || abertas.has(s.id)
          return (
            <Card key={s.id} id={s.id} className="scroll-mt-20 overflow-hidden">
              <button
                onClick={() => alternar(s.id)}
                className="w-full flex items-center gap-3 p-4 sm:p-5 text-left hover:bg-accent/40 transition-colors"
                aria-expanded={aberta}
              >
                <div className="bg-primary/10 p-2 rounded-lg flex-shrink-0">
                  <Icone className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-semibold">{s.titulo}</h2>
                    {s.soVisualiza && (
                      <Badge variant="secondary" className="gap-1">
                        <Eye className="h-3 w-3" /> Somente visualizar
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{s.resumo}</p>
                </div>
                <ChevronDown className={cn('h-5 w-5 text-muted-foreground flex-shrink-0 transition-transform', aberta && 'rotate-180')} />
              </button>

              {aberta && (
                <CardContent className="border-t pt-5 space-y-6">
                  <p className="text-xs italic text-muted-foreground">Quem vê esta tela: {s.acesso}</p>
                  {s.soVisualiza && (
                    <p className="text-xs text-muted-foreground">
                      Seu acesso a esta tela é só de consulta, por isso os passos de cadastro e edição não aparecem aqui.
                    </p>
                  )}
                  {s.topicos.map(t => (
                    <div key={t.titulo} className="space-y-3">
                      <h3 className="text-sm font-semibold text-primary">{t.titulo}</h3>
                      {t.blocos.map((b, i) => <BlocoView key={i} bloco={b} />)}
                    </div>
                  ))}
                  {s.href && (
                    <Button asChild variant="outline" size="sm">
                      <Link href={s.href}>
                        Abrir {s.titulo} <ArrowRight className="h-4 w-4 ml-1" />
                      </Link>
                    </Button>
                  )}
                </CardContent>
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
