import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, FileSpreadsheet, IdCard, Loader2, Pencil, Phone, Search, Trash2, UserPlus, Users } from 'lucide-react'
import { toast } from 'sonner'

import { PageHeader } from '@/components/layout/PageHeader'
import { FiltroBar } from '@/components/pastoral/FiltroBar'
import { EmptyState } from '@/components/dashboard/EmptyState'
import { StatusBadge } from '@/components/dashboard/StatusBadge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'

import { excluirDizimista, listarDizimistas } from '@/services/dizimistaService'
import type { Dizimista } from '@/types'
import { formatarNumeroCarne, getIniciais, hojeIso } from '@/utils/format'
import { baixarArquivoTexto } from '@/utils/download'
import { gerarExcelDizimistas } from '@/utils/excelDizimistas'
import type { StatusDizimista } from '@/utils/statusDizimista'
import { ROUTES } from '@/constants/routes'

const STATUS_CONFIG: Record<StatusDizimista, { label: string; variant: 'success' | 'muted' }> = {
  ativo: { label: 'Ativo', variant: 'success' },
  inativo: { label: 'Inativo', variant: 'muted' },
}

/** Espera depois da última tecla — só busca quando a pessoa termina de digitar. */
const ATRASO_DEBOUNCE_BUSCA_MS = 500

/** Nome precisa de pelo menos 2 letras; nº do carnê pode ser 1 dígito só. */
function termoValido(termo: string): boolean {
  return termo.length >= 2 || /^\d+$/.test(termo)
}

/**
 * Seção de busca de dizimistas: começa vazia (não lista a base inteira de cara) e só busca quando
 * há um termo digitado ou um filtro de status escolhido. A busca é a de `listarDizimistas` — sem
 * acento, por qualquer parte do nome, palavras em qualquer ordem, ou pelo nº do carnê.
 */
export function DizimistasPage() {
  const navigate = useNavigate()

  const [busca, setBusca] = React.useState('')
  const [buscaAplicada, setBuscaAplicada] = React.useState('')
  const [filtroStatus, setFiltroStatus] = React.useState<StatusDizimista | 'todos'>('todos')
  const [resultados, setResultados] = React.useState<Dizimista[]>([])
  const [buscando, setBuscando] = React.useState(false)
  const [erroBusca, setErroBusca] = React.useState<string | null>(null)

  const [dizimistaParaExcluir, setDizimistaParaExcluir] = React.useState<Dizimista | null>(null)
  const [exportando, setExportando] = React.useState(false)
  const [exportandoExcel, setExportandoExcel] = React.useState(false)

  React.useEffect(() => {
    const termo = busca.trim()
    if (termo === buscaAplicada) return
    const timer = setTimeout(() => setBuscaAplicada(termo), ATRASO_DEBOUNCE_BUSCA_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca])

  const deveBuscar = buscaAplicada ? termoValido(buscaAplicada) : filtroStatus !== 'todos'

  React.useEffect(() => {
    if (!deveBuscar) {
      setResultados([])
      setErroBusca(null)
      return
    }

    let cancelado = false
    setBuscando(true)
    setErroBusca(null)
    listarDizimistas(buscaAplicada)
      .then((lista) => {
        if (cancelado) return
        const filtrados = filtroStatus === 'todos' ? lista : lista.filter((d) => d.status === filtroStatus)
        // Com termo, a ordem é a de relevância da busca; só com filtro de status, alfabética.
        setResultados(
          buscaAplicada ? filtrados : [...filtrados].sort((a, b) => a.nomeCompleto.localeCompare(b.nomeCompleto, 'pt-BR')),
        )
      })
      .catch(() => {
        if (!cancelado) setErroBusca('Não foi possível buscar agora. Tente novamente em instantes.')
      })
      .finally(() => {
        if (!cancelado) setBuscando(false)
      })
    return () => {
      cancelado = true
    }
  }, [buscaAplicada, filtroStatus, deveBuscar])

  async function handleExcluir() {
    if (!dizimistaParaExcluir) return
    try {
      await excluirDizimista(dizimistaParaExcluir.numeroCarne)
      setResultados((atual) => atual.filter((d) => d.numeroCarne !== dizimistaParaExcluir.numeroCarne))
      toast.success(`${dizimistaParaExcluir.nomeCompleto} foi excluído(a).`)
      setDizimistaParaExcluir(null)
    } catch {
      toast.error('Não foi possível excluir o dizimista. Tente novamente.')
    }
  }

  async function handleExportar() {
    setExportando(true)
    try {
      const dizimistas = await listarDizimistas()
      if (dizimistas.length === 0) {
        toast.info('Nenhum dizimista para exportar.')
        return
      }
      const conteudo = dizimistas.map((d) => formatarNumeroCarne(d.numeroCarne)).join('\n')
      baixarArquivoTexto(`carnes-${hojeIso()}.txt`, conteudo)
      toast.success(`${dizimistas.length} carnê(s) exportado(s).`)
    } finally {
      setExportando(false)
    }
  }

  async function handleExportarExcel() {
    setExportandoExcel(true)
    try {
      const dizimistas = await listarDizimistas()
      if (dizimistas.length === 0) {
        toast.info('Nenhum dizimista para exportar.')
        return
      }
      gerarExcelDizimistas(dizimistas, `dizimistas-${hojeIso()}.xlsx`)
      toast.success(`${dizimistas.length} dizimista(s) exportado(s).`)
    } finally {
      setExportandoExcel(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Dizimistas"
        description="Busque por nome, sobrenome ou nº do carnê."
        actions={
          <>
            <Button variant="outline" onClick={handleExportar} disabled={exportando}>
              {exportando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Exportar dizimistas
            </Button>
            <Button variant="outline" onClick={handleExportarExcel} disabled={exportandoExcel}>
              {exportandoExcel ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
              Exportar Excel
            </Button>
            <Button onClick={() => navigate(ROUTES.pastoral.cadastrarDizimista)}>
              <UserPlus className="h-4 w-4" />
              Cadastrar dizimista
            </Button>
          </>
        }
      />

      <FiltroBar busca={busca} onBuscaChange={setBusca} placeholder="Nome, sobrenome ou nº do carnê...">
        <Select value={filtroStatus} onValueChange={(v) => setFiltroStatus(v as StatusDizimista | 'todos')}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            <SelectItem value="ativo">Ativos</SelectItem>
            <SelectItem value="inativo">Inativos</SelectItem>
          </SelectContent>
        </Select>
      </FiltroBar>

      {!deveBuscar ? (
        <EmptyState
          icon={Search}
          title={buscaAplicada ? 'Digite pelo menos 2 letras' : 'Busque um dizimista'}
          description="Digite o nome, um sobrenome ou o nº do carnê — a busca começa assim que você para de digitar."
        />
      ) : buscando ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : erroBusca ? (
        <EmptyState icon={Users} title="Não foi possível buscar" description={erroBusca} />
      ) : resultados.length === 0 ? (
        <EmptyState icon={Users} title="Nenhum dizimista encontrado" description="Confira a grafia ou tente só uma parte do nome." />
      ) : (
        <>
          <p className="mb-3 text-sm text-muted-foreground">{resultados.length} dizimista(s) encontrado(s)</p>

          <Card className="hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dizimista</TableHead>
                  <TableHead>Nº do carnê</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {resultados.map((d) => (
                  <TableRow
                    key={d.numeroCarne}
                    className="cursor-pointer"
                    onClick={() => navigate(ROUTES.pastoral.dizimistaDetalhe(d.numeroCarne))}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarFallback>{getIniciais(d.nomeCompleto)}</AvatarFallback>
                        </Avatar>
                        <p className="truncate font-medium text-foreground">{d.nomeCompleto}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatarNumeroCarne(d.numeroCarne)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{d.telefone}</TableCell>
                    <TableCell>
                      {d.status && <StatusBadge label={STATUS_CONFIG[d.status].label} variant={STATUS_CONFIG[d.status].variant} />}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation()
                          setDizimistaParaExcluir(d)
                        }}
                        aria-label={`Excluir ${d.nomeCompleto}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <div className="space-y-3 lg:hidden">
            {resultados.map((d) => (
              <Card
                key={d.numeroCarne}
                className="cursor-pointer"
                onClick={() => navigate(ROUTES.pastoral.dizimistaDetalhe(d.numeroCarne))}
              >
                <CardContent className="flex items-center gap-3">
                  <Avatar className="h-11 w-11">
                    <AvatarFallback>{getIniciais(d.nomeCompleto)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="min-w-0 truncate font-medium text-foreground">{d.nomeCompleto}</p>
                      {d.status && <StatusBadge label={STATUS_CONFIG[d.status].label} variant={STATUS_CONFIG[d.status].variant} />}
                    </div>
                    <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <IdCard className="h-3 w-3" />
                      Carnê nº {formatarNumeroCarne(d.numeroCarne)}
                    </p>
                    <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <Phone className="h-3 w-3" />
                      {d.telefone}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0"
                    onClick={(e) => {
                      e.stopPropagation()
                      navigate(ROUTES.pastoral.dizimistaDetalhe(d.numeroCarne))
                    }}
                    aria-label={`Editar ${d.nomeCompleto}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      <ConfirmDialog
        open={!!dizimistaParaExcluir}
        onOpenChange={(open) => !open && setDizimistaParaExcluir(null)}
        title="Excluir dizimista"
        description={`Tem certeza que deseja excluir ${dizimistaParaExcluir?.nomeCompleto ?? ''}? O histórico de pagamentos e devoluções também será removido. Essa ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        destructive
        onConfirm={handleExcluir}
      />
    </div>
  )
}
