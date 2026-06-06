import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { useSession } from "@/lib/auth-client"
import {
  getStats,
  analyze,
  type StatsResponse,
  type AnalyzeResponse,
} from "@/lib/api"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

export const Route = createFileRoute("/")({
  component: Analysis,
})

const DEPARTAMENTOS = [
  "Todos",
  "Ahuachapán",
  "Cabañas",
  "Chalatenango",
  "Cuscatlán",
  "La Libertad",
  "La Paz",
  "La Unión",
  "Morazán",
  "San Miguel",
  "San Salvador",
  "San Vicente",
  "Santa Ana",
  "Sonsonate",
  "Usulután",
] as const

const AREAS = [
  { label: "Ambos", value: "ambos" },
  { label: "Urbano", value: "urbano" },
  { label: "Rural", value: "rural" },
] as const

function Analysis() {
  const { data: session, isPending: sessionPending } = useSession()
  const navigate = useNavigate()

  const [idea, setIdea] = useState("")
  const [department, setDepartment] = useState<"Todos" | (typeof DEPARTAMENTOS)[number]>("Todos")
  const [area, setArea] = useState<"ambos" | "urbano" | "rural">("ambos")

  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [_statsLoading, setStatsLoading] = useState(true) // loading state kept (skeletons / future)

  const [results, setResults] = useState<AnalyzeResponse | null>(null)
  const [analyzeLoading, setAnalyzeLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Protect route
  useEffect(() => {
    if (!sessionPending && !session) {
      navigate({ to: "/login" })
    }
  }, [session, sessionPending, navigate])

  // Load public stats on mount
  useEffect(() => {
    let mounted = true
    async function load() {
      setStatsLoading(true)
      try {
        const s = await getStats()
        if (mounted) setStats(s)
      } catch (e) {
        console.error("getStats failed", e)
      } finally {
        if (mounted) setStatsLoading(false)
      }
    }
    if (session) void load()
    return () => {
      mounted = false
    }
  }, [session])

  async function handleAnalyze() {
    if (!idea.trim()) {
      setError("Describe tu idea de mercado o público objetivo.")
      return
    }
    setError(null)
    setAnalyzeLoading(true)
    setResults(null)

    const payload = {
      idea: idea.trim(),
      department: department === "Todos" ? undefined : department,
      area: area === "ambos" ? null : area,
    }

    try {
      const res = await analyze(payload)
      setResults(res)
    } catch (e: any) {
      const msg = e?.message || "Error al analizar"
      setError(msg)
      if (msg.includes("unauthorized")) {
        // UI honesty: guide to login (session may have expired)
        setTimeout(() => navigate({ to: "/login" }), 1200)
      }
    } finally {
      setAnalyzeLoading(false)
    }
  }

  function resetForm() {
    setIdea("")
    setDepartment("Todos")
    setArea("ambos")
    setResults(null)
    setError(null)
  }

  if (sessionPending || !session) {
    return (
      <main className="container mx-auto p-8">
        <Skeleton className="h-10 w-64 mb-4" />
        <Skeleton className="h-[600px] w-full" />
      </main>
    )
  }

  const byDeptData = results?.breakdown.byDepartment.map((d) => ({
    key: d.key,
    count: d.count,
  })) || []

  const byAgeData = results?.breakdown.byAgeBand.map((d) => ({
    key: d.key,
    count: d.count,
  })) || []

  const byEduData = results?.breakdown.byEducation.map((d) => ({
    key: d.key,
    count: d.count,
  })) || []

  const chartConfig = {
    count: {
      label: "Personas",
      color: "var(--primary)",
    },
  } satisfies ChartConfig

  return (
    <main className="container mx-auto max-w-5xl space-y-8 p-6 pb-16">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">
          Dimensioná tu mercado en El Salvador con datos del Censo 2024
        </h1>
        <p className="text-muted-foreground">
          Describe tu producto, servicio o público objetivo. Obtené el tamaño y
          perfil real de personas que encajan (basado en 148k registros del
          dataset Nemotron).
        </p>
      </div>

      {/* Top summary cards from /api/stats (público) */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <h2 className="text-lg font-semibold">Resumen general de la base</h2>
          <Badge variant="outline">Público</Badge>
        </div>
        {/* Dynamic summary cards (real stats; SectionCards block is available but we inline for our data) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader>
              <CardDescription>Total personas</CardDescription>
              <CardTitle className="text-4xl tabular-nums">{stats?.total.toLocaleString() ?? "-"}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Por área</CardDescription>
              <div className="flex flex-wrap gap-x-4 text-sm">
                {stats?.byArea.map((a) => (
                  <div key={a.key}>
                    <span className="font-medium">{a.key || "—"}:</span> {a.count.toLocaleString()}
                  </div>
                ))}
              </div>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Por nivel educativo (muestra)</CardDescription>
              <div className="space-y-1 text-sm">
                {stats?.byEducation.slice(0, 4).map((e) => (
                  <div key={e.key} className="flex justify-between">
                    <span className="text-muted-foreground">{e.key}</span>
                    <span className="tabular-nums">{e.count.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Por departamento</CardDescription>
              <div className="text-sm text-muted-foreground">
                {stats?.byDepartment.length} departamentos con datos. Detalle en resultados.
              </div>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* Form */}
      <Card>
        <CardHeader>
          <CardTitle>Tu idea de mercado</CardTitle>
          <CardDescription>
            Sé lo más específico posible (oficio, edad aproximada, zona, intereses).
            El sistema mapea contra ocupación, edad, área, departamento y más.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label className="text-sm font-medium">¿Qué vendés o a quién querés llegar?</Label>
            <Textarea
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Ej: cursos de programación para mujeres jóvenes en zonas urbanas de San Salvador que buscan su primer empleo tech"
              className="min-h-[120px]"
              disabled={analyzeLoading}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Departamento (filtro opcional)</Label>
              <Select
                value={department}
                onValueChange={(v) => setDepartment(v as any)}
                disabled={analyzeLoading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccioná departamento" />
                </SelectTrigger>
                <SelectContent>
                  {DEPARTAMENTOS.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">Área</Label>
              <Select
                value={area}
                onValueChange={(v) => setArea(v as any)}
                disabled={analyzeLoading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Urbano / Rural / Ambos" />
                </SelectTrigger>
                <SelectContent>
                  {AREAS.map((a) => (
                    <SelectItem key={a.value} value={a.value}>
                      {a.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button onClick={handleAnalyze} disabled={analyzeLoading || !idea.trim()}>
              {analyzeLoading ? "Analizando con Claude + D1..." : "Analizar"}
            </Button>
            <Button variant="outline" onClick={resetForm} disabled={analyzeLoading}>
              Limpiar
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigate({ to: "/dashboard" })}
            >
              Ver dashboard de stats
            </Button>
          </div>

          {error && (
            <div className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results */}
      {(analyzeLoading || results || error) && (
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Resultados del análisis</h2>
            {results && <Badge variant="secondary">Datos reales del Censo 2024</Badge>}
          </div>

          {analyzeLoading && (
            <div className="grid gap-4">
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-24 w-full" />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Skeleton className="h-64" />
                <Skeleton className="h-64" />
                <Skeleton className="h-64" />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-40" />
                ))}
              </div>
            </div>
          )}

          {results && (
            <>
              {/* Big total */}
              <Card className="border-primary/30 bg-primary/5">
                <CardHeader>
                  <CardDescription>Tamaño estimado de tu mercado</CardDescription>
                  <CardTitle className="text-6xl font-semibold tabular-nums tracking-tighter">
                    {results.total.toLocaleString()}
                  </CardTitle>
                  <p className="text-lg text-muted-foreground">personas encajan con tu mercado</p>
                </CardHeader>
              </Card>

              {/* Summary narrative */}
              <Card>
                <CardHeader>
                  <CardTitle>Resumen</CardTitle>
                  <CardDescription>Narración generada por Claude a partir de los conteos reales</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-base leading-relaxed">
                    {results.summary}
                  </p>
                </CardContent>
              </Card>

              {/* Breakdown charts */}
              <div className="grid gap-4 md:grid-cols-3">
                {/* byDepartment */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Por departamento</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {byDeptData.length > 0 ? (
                      <ChartContainer config={chartConfig} className="h-[220px] w-full">
                        <BarChart data={byDeptData}>
                          <CartesianGrid vertical={false} />
                          <XAxis
                            dataKey="key"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={8}
                            angle={-35}
                            textAnchor="end"
                            height={70}
                            tickFormatter={(v) => (v.length > 10 ? v.slice(0, 9) + "…" : v)}
                          />
                          <YAxis tickLine={false} axisLine={false} />
                          <ChartTooltip
                            cursor={false}
                            content={<ChartTooltipContent indicator="dot" />}
                          />
                          <Bar dataKey="count" fill="var(--color-count)" radius={4} />
                        </BarChart>
                      </ChartContainer>
                    ) : (
                      <p className="text-sm text-muted-foreground">Sin datos</p>
                    )}
                  </CardContent>
                </Card>

                {/* byAgeBand */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Por banda de edad</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {byAgeData.length > 0 ? (
                      <ChartContainer config={chartConfig} className="h-[220px] w-full">
                        <BarChart data={byAgeData}>
                          <CartesianGrid vertical={false} />
                          <XAxis dataKey="key" tickLine={false} axisLine={false} />
                          <YAxis tickLine={false} axisLine={false} />
                          <ChartTooltip
                            cursor={false}
                            content={<ChartTooltipContent indicator="dot" />}
                          />
                          <Bar dataKey="count" fill="var(--color-count)" radius={4} />
                        </BarChart>
                      </ChartContainer>
                    ) : (
                      <p className="text-sm text-muted-foreground">Sin datos</p>
                    )}
                  </CardContent>
                </Card>

                {/* byEducation */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Por nivel educativo</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {byEduData.length > 0 ? (
                      <ChartContainer config={chartConfig} className="h-[220px] w-full">
                        <BarChart data={byEduData}>
                          <CartesianGrid vertical={false} />
                          <XAxis
                            dataKey="key"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={8}
                            angle={-25}
                            textAnchor="end"
                            height={60}
                          />
                          <YAxis tickLine={false} axisLine={false} />
                          <ChartTooltip
                            cursor={false}
                            content={<ChartTooltipContent indicator="dot" />}
                          />
                          <Bar dataKey="count" fill="var(--color-count)" radius={4} />
                        </BarChart>
                      </ChartContainer>
                    ) : (
                      <p className="text-sm text-muted-foreground">Sin datos</p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* 4 representative samples */}
              <Card>
                <CardHeader>
                  <CardTitle>4 personas representativas (muestra aleatoria)</CardTitle>
                  <CardDescription>
                    Ocupación, edad, municipio + snippet de su perfil y metas
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {results.samples.length > 0 ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {results.samples.map((s, idx) => (
                        <Card key={idx} className="border-dashed">
                          <CardHeader className="pb-2">
                            <div className="flex items-start justify-between gap-2">
                              <CardTitle className="text-base leading-tight">{s.occupation}</CardTitle>
                              <Badge variant="outline" className="shrink-0 tabular-nums">
                                {s.age} años
                              </Badge>
                            </div>
                            <CardDescription>{s.municipality}</CardDescription>
                          </CardHeader>
                          <CardContent className="space-y-2 text-sm">
                            <div>
                              <span className="font-medium text-muted-foreground">Perfil: </span>
                              {s.persona?.slice(0, 140)}
                              {s.persona && s.persona.length > 140 ? "…" : ""}
                            </div>
                            <div>
                              <span className="font-medium text-muted-foreground">Metas: </span>
                              {s.career_goals?.slice(0, 140)}
                              {s.career_goals && s.career_goals.length > 140 ? "…" : ""}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No se encontraron muestras.</p>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </section>
      )}

      {/* Honesty note - ALWAYS VISIBLE */}
      <footer className="border-t pt-6 text-xs text-muted-foreground">
        <p>
          Datos demográficos basados en el Censo 2024 de El Salvador (dataset sintético de NVIDIA).
          Estimación de tamaño de mercado, no de demanda real. Los números provienen de consultas
          SQL sobre el dataset real; el texto es narración generada por IA a partir de esos conteos.
        </p>
      </footer>
    </main>
  )
}
