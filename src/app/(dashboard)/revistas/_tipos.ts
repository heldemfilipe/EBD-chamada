import type { buscarRevistas } from '@/actions/revistas'
import type { ItemRevista, TurmaRevista } from '@/lib/revistas'
import { calcularIdade } from '@/lib/utils'

export type DadosRevistas = Awaited<ReturnType<typeof buscarRevistas>>

/** Idade fora da faixa da turma da revista (para sugerir a troca de turma) */
export function foraDaFaixa(item: ItemRevista, turma: TurmaRevista | undefined): number | null {
  // Só alunos: professor adulto em turma infantil é o normal
  if (item.tipo !== 'aluno' || item.origem === 'professor' || !item.data_nascimento || !turma) return null
  const idade = calcularIdade(item.data_nascimento)
  if (idade === null) return null
  if ((turma.idade_min !== null && idade < turma.idade_min) || (turma.idade_max !== null && idade > turma.idade_max)) return idade
  return null
}

export const SEM_TURMA = '__sem_turma__'
export const PROPRIA_PESSOA = '__propria__'
