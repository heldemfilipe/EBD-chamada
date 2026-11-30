"use client"

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Loader2, ShieldOff, Church, HelpCircle } from 'lucide-react'
import { Sidebar } from './Sidebar'
import { Toaster } from '@/components/ui/toaster'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { TrocaSenhaObrigatoria } from '@/components/auth/TrocaSenhaObrigatoria'
import { secaoDaRota } from '@/lib/ajuda'

// Primeira parte da URL → módulo exigido
const ROTAS_MODULO: Record<string, string> = {
  dashboard: 'dashboard',
  alunos: 'alunos',
  professores: 'professores',
  turmas: 'turmas',
  chamada: 'chamada',
  escala: 'escala',
  relatorios: 'relatorios',
  revistas: 'revistas',
}
const ORDEM_ROTAS = Object.keys(ROTAS_MODULO)

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const {
    user, loading, setupPendente, isAdmin, isAdminGeral, podeGerenciarUsuarios,
    modulosPermitidos, congregacaoAtiva, precisaTrocarSenha,
  } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  const segmento = pathname.split('/')[1] ?? ''
  const secaoAjuda = secaoDaRota(pathname)

  function rotaPermitida(seg: string): boolean {
    if (setupPendente) return true
    if (seg === 'congregacoes') return isAdminGeral
    if (seg === 'usuarios') return podeGerenciarUsuarios
    if (seg === 'notificacoes') return isAdmin
    if (seg === 'minha-conta' || seg === 'ajuda') return true
    const modulo = ROTAS_MODULO[seg]
    return modulo ? modulosPermitidos.includes(modulo) : true
  }

  const primeiraRota = ORDEM_ROTAS.find(r => modulosPermitidos.includes(ROTAS_MODULO[r]))
    ?? (podeGerenciarUsuarios ? 'usuarios' : undefined)
  const permitido = rotaPermitida(segmento)

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login')
    }
  }, [user, loading, router])

  // Sem acesso à rota → leva para o primeiro módulo liberado
  useEffect(() => {
    if (!loading && user && !precisaTrocarSenha && !permitido && primeiraRota) {
      router.replace(`/${primeiraRota}`)
    }
  }, [loading, user, precisaTrocarSenha, permitido, primeiraRota, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="text-sm text-muted-foreground">Carregando...</p>
        </div>
      </div>
    )
  }

  if (!user) return null

  // Senha provisória: bloqueia o sistema até o usuário definir uma nova
  if (precisaTrocarSenha) {
    return (
      <>
        <TrocaSenhaObrigatoria />
        <Toaster />
      </>
    )
  }

  let conteudo: React.ReactNode = children

  if (!permitido) {
    conteudo = primeiraRota ? null : (
      <div className="flex flex-col items-center justify-center text-center py-24 gap-3">
        <ShieldOff className="h-10 w-10 text-muted-foreground" />
        <h2 className="text-lg font-semibold">Sem módulos liberados</h2>
        <p className="text-sm text-muted-foreground max-w-sm">
          Seu usuário ainda não possui acesso a nenhum módulo. Procure o administrador da sua congregação.
        </p>
      </div>
    )
  } else if (isAdminGeral && !congregacaoAtiva && !['congregacoes', 'minha-conta'].includes(segmento) && !setupPendente) {
    conteudo = (
      <div className="flex flex-col items-center justify-center text-center py-24 gap-3">
        <Church className="h-10 w-10 text-muted-foreground" />
        <h2 className="text-lg font-semibold">Nenhuma congregação cadastrada</h2>
        <p className="text-sm text-muted-foreground max-w-sm">
          Cadastre a primeira congregação para começar a usar o sistema.
        </p>
        <Button asChild><Link href="/congregacoes">Cadastrar congregação</Link></Button>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 lg:ml-64 min-w-0">
        {/* key: ao trocar de congregação as páginas são remontadas e recarregam os dados */}
        <div key={congregacaoAtiva?.id ?? 'sem-congregacao'} className="p-4 pt-16 pb-20 sm:p-6 sm:pt-16 sm:pb-20 lg:p-8 lg:pt-8 lg:pb-20">
          {conteudo}
        </div>
      </main>

      {/* Ajuda contextual: abre o guia já no assunto da tela atual */}
      {pathname !== '/ajuda' && (
        <Link
          href={secaoAjuda ? `/ajuda#${secaoAjuda}` : '/ajuda'}
          title="Ajuda desta tela"
          aria-label="Ajuda desta tela"
          className="fixed bottom-4 right-4 z-30 h-10 w-10 rounded-full border bg-card/90 backdrop-blur shadow-md flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/50 transition-colors print:hidden"
        >
          <HelpCircle className="h-5 w-5" />
        </Link>
      )}
      <Toaster />
    </div>
  )
}
