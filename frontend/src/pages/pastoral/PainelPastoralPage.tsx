import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeftRight, Cake, UserPlus, Users, Wallet } from 'lucide-react'
import { toast } from 'sonner'

import { PageHeader } from '@/components/layout/PageHeader'
import { CampoNumeroCarneDevolucao } from '@/components/pastoral/CampoNumeroCarneDevolucao'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { StatCard } from '@/components/dashboard/StatCard'
import { GraficoEvolucaoMensal } from '@/components/dashboard/GraficoEvolucaoMensal'
import { DevolucaoForm } from '@/components/forms/DevolucaoForm'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

import {
  buscarDizimistaPorCarne,
  contarDizimistas,
  diaMesDoRegistro,
  listarAniversariantesDoMes,
} from '@/services/dizimistaService'
import { lancarDevolucao, obterTotaisDevolucaoPorAno, obterTotaisDevolucaoPorMes, type DadosDevolucao } from '@/services/devolucaoService'
import { obterContagemStatusAgregada, type ContagemStatus } from '@/services/statusAgregadoService'
import type { Dizimista } from '@/types'
import { CARNE_AVULSO } from '@/constants/devolucao'
import { formatarNumeroCarne, formatCurrency } from '@/utils/format'
import { ROUTES } from '@/constants/routes'
import { useAdminSessao } from '@/hooks/useAdminSessao'
import { podeVerTotalArrecadado } from '@/constants/papeisAcesso'

/** Tela inicial da área da Pastoral: só o resumo (vem de agregados, carregado 1x) — a lista de dizimistas fica na seção Dizimistas. */
export function PainelPastoralPage() {
  const navigate = useNavigate()
  const { papel } = useAdminSessao()
  const podeVerTotal = podeVerTotalArrecadado(papel)

  const [carregandoResumo, setCarregandoResumo] = React.useState(true)
  const [contagemStatus, setContagemStatus] = React.useState<ContagemStatus>({ ativos: 0, inativos: 0 })
  const [totalDizimistas, setTotalDizimistas] = React.useState(0)
  const [totaisPorAnoAgregado, setTotaisPorAnoAgregado] = React.useState<Record<string, number>>({})
  const [totaisPorMesAgregado, setTotaisPorMesAgregado] = React.useState<Record<string, number>>({})
  const [aniversariantesDoMes, setAniversariantesDoMes] = React.useState<Dizimista[]>([])

  const [modalNovaDevolucao, setModalNovaDevolucao] = React.useState(false)
  const [carneNovaDevolucao, setCarneNovaDevolucao] = React.useState('')
  const [devolucaoAvulsa, setDevolucaoAvulsa] = React.useState(false)
  const [formularioNovaDevolucaoKey, setFormularioNovaDevolucaoKey] = React.useState(0)

  const carregarResumo = React.useCallback(async () => {
    setCarregandoResumo(true)
    const mesAtual = new Date().getMonth() + 1
    const [total, status, porAno, porMes, aniversariantes] = await Promise.all([
      contarDizimistas(),
      obterContagemStatusAgregada(),
      obterTotaisDevolucaoPorAno(),
      obterTotaisDevolucaoPorMes(),
      listarAniversariantesDoMes(mesAtual),
    ])
    setTotalDizimistas(total)
    setContagemStatus(status)
    setTotaisPorAnoAgregado(porAno)
    setTotaisPorMesAgregado(porMes)
    setAniversariantesDoMes(aniversariantes)
    setCarregandoResumo(false)
  }, [])

  React.useEffect(() => {
    carregarResumo()
  }, [carregarResumo])

  const totalPorAno = React.useMemo(
    () => Object.entries(totaisPorAnoAgregado).sort((a, b) => (a[0] < b[0] ? 1 : -1)),
    [totaisPorAnoAgregado],
  )
  const anoAtual = String(new Date().getFullYear())
  const totalAnoAtual = totalPorAno.find(([ano]) => ano === anoAtual)?.[1] ?? 0
  const totalGeral = React.useMemo(() => totalPorAno.reduce((soma, [, valor]) => soma + valor, 0), [totalPorAno])

  const evolucaoMensalAnoAtual = React.useMemo(() => {
    const porMes = Array(12).fill(0)
    for (let mes = 1; mes <= 12; mes++) {
      const competencia = `${anoAtual}-${String(mes).padStart(2, '0')}`
      porMes[mes - 1] = totaisPorMesAgregado[competencia] ?? 0
    }
    return porMes
  }, [totaisPorMesAgregado, anoAtual])

  const aniversariantesOrdenados = React.useMemo(
    () =>
      aniversariantesDoMes
        .map((d) => ({ dizimista: d, diaMes: diaMesDoRegistro(d) }))
        .filter(({ diaMes }) => /^\d{2}\/\d{2}$/.test(diaMes))
        .sort((a, b) => Number(a.diaMes.slice(0, 2)) - Number(b.diaMes.slice(0, 2))),
    [aniversariantesDoMes],
  )

  const nomeMesAtual = React.useMemo(() => {
    const nome = new Date().toLocaleDateString('pt-BR', { month: 'long' })
    return nome.charAt(0).toUpperCase() + nome.slice(1)
  }, [])

  async function handleLancarNovaDevolucao(dados: DadosDevolucao) {
    const digitado = devolucaoAvulsa ? CARNE_AVULSO : carneNovaDevolucao.trim()
    if (!digitado) {
      throw new Error('Informe o número do carnê (ou marque "Devolução avulsa").')
    }

    let numeroCarne = digitado
    if (digitado !== CARNE_AVULSO) {
      const dizimista = await buscarDizimistaPorCarne(digitado)
      if (!dizimista) {
        throw new Error('Carnê não encontrado.')
      }
      numeroCarne = dizimista.numeroCarne
    }

    await lancarDevolucao(numeroCarne, dados)
    toast.success('Devolução lançada com sucesso.')
    // O lançamento pode ter mudado o status do dizimista (virou Ativo) e os totais agregados.
    carregarResumo()
    setCarneNovaDevolucao('')
    setDevolucaoAvulsa(false)
    setFormularioNovaDevolucaoKey((k) => k + 1)
  }

  return (
    <div>
      <PageHeader
        title="Painel"
        description={`${totalDizimistas} dizimista(s) cadastrado(s)`}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setCarneNovaDevolucao('')
                setDevolucaoAvulsa(false)
                setModalNovaDevolucao(true)
              }}
            >
              <ArrowLeftRight className="h-4 w-4" />
              Lançar devolução
            </Button>
            <Button onClick={() => navigate(ROUTES.pastoral.cadastrarDizimista)}>
              <UserPlus className="h-4 w-4" />
              Cadastrar dizimista
            </Button>
          </>
        }
      />

      {carregandoResumo ? (
        <div className={podeVerTotal ? 'mb-6 grid grid-cols-3 gap-3 lg:grid-cols-4 lg:gap-4' : 'mb-6 grid grid-cols-3 gap-3 lg:gap-4'}>
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl lg:h-24" />
          ))}
          {podeVerTotal && <Skeleton className="col-span-3 h-20 w-full rounded-xl lg:col-span-1 lg:h-24" />}
        </div>
      ) : (
        <div className={podeVerTotal ? 'mb-6 grid grid-cols-3 gap-3 lg:grid-cols-4 lg:gap-4' : 'mb-6 grid grid-cols-3 gap-3 lg:gap-4'}>
          <StatCard compact label="Ativos" value={String(contagemStatus.ativos)} icon={Users} />
          <StatCard compact label="Inativos" value={String(contagemStatus.inativos)} icon={Users} />
          <StatCard compact label="Total" value={String(totalDizimistas)} icon={Users} />
          {podeVerTotal && (
            <div className="col-span-3 lg:col-span-1">
              <StatCard label={`Arrecadado em ${anoAtual}`} value={formatCurrency(totalAnoAtual)} icon={Wallet} tom="success" />
            </div>
          )}
        </div>
      )}

      {!carregandoResumo && podeVerTotal && totalPorAno.length > 0 && (
        <Card className="mb-6">
          <Accordion type="single" collapsible>
            <AccordionItem value="total-por-ano" className="border-b-0">
              <AccordionTrigger className="px-5 py-5 hover:no-underline sm:px-6 sm:py-6">
                <div className="flex items-center gap-2 text-left">
                  <Wallet className="h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <p className="font-semibold leading-none tracking-tight text-foreground">Total arrecadado por ano</p>
                    <p className="mt-1.5 text-sm font-normal text-muted-foreground">
                      Total geral: {formatCurrency(totalGeral)}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-5 pb-5 sm:px-6 sm:pb-6">
                <div className="mb-5">
                  <p className="mb-3 text-sm font-medium text-foreground">Evolução mensal em {anoAtual}</p>
                  <GraficoEvolucaoMensal valoresPorMes={evolucaoMensalAnoAtual} />
                </div>
                <ul className="divide-y divide-border">
                  {totalPorAno.map(([ano, total]) => (
                    <li key={ano} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="font-medium text-foreground">{ano}</span>
                      <span className="text-foreground">{formatCurrency(total)}</span>
                    </li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </Card>
      )}

      {!carregandoResumo && (
        <Card className="mb-6">
          <Accordion type="single" collapsible>
            <AccordionItem value="aniversariantes" className="border-b-0">
              <AccordionTrigger className="px-5 py-5 hover:no-underline sm:px-6 sm:py-6">
                <div className="flex items-center gap-2 text-left">
                  <Cake className="h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <p className="font-semibold leading-none tracking-tight text-foreground">
                      Aniversariantes de {nomeMesAtual}
                    </p>
                    <p className="mt-1.5 text-sm font-normal text-muted-foreground">
                      {aniversariantesOrdenados.length === 0
                        ? 'Nenhum dizimista faz aniversário este mês.'
                        : `${aniversariantesOrdenados.length} dizimista(s) fazem aniversário este mês.`}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-5 pb-5 sm:px-6 sm:pb-6">
                {aniversariantesOrdenados.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum aniversariante este mês.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {aniversariantesOrdenados.map(({ dizimista: d, diaMes }) => (
                      <li key={d.numeroCarne} className="flex items-center gap-3 py-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-semibold text-primary">
                          {diaMes.slice(0, 2)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{d.nomeCompleto}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            Carnê nº {formatarNumeroCarne(d.numeroCarne)} · {d.telefone || '—'}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </Card>
      )}

      <Dialog open={modalNovaDevolucao} onOpenChange={setModalNovaDevolucao}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Lançar devolução</DialogTitle>
          </DialogHeader>
          {modalNovaDevolucao && (
            <div className="space-y-4">
              <CampoNumeroCarneDevolucao
                numeroCarne={carneNovaDevolucao}
                onNumeroCarneChange={setCarneNovaDevolucao}
                avulsa={devolucaoAvulsa}
                onAvulsaChange={setDevolucaoAvulsa}
              />
              <DevolucaoForm
                key={formularioNovaDevolucaoKey}
                onSalvar={handleLancarNovaDevolucao}
                onCancelar={() => setModalNovaDevolucao(false)}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
