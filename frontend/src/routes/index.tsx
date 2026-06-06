import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { useRequireAuth } from "@/lib/use-require-auth"
import {
  getStats,
  analyze,
  type StatsResponse,
  type AnalyzeResponse,
} from "@/lib/api"
import { AppShell } from "@/components/app-shell"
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
import { Separator } from "@/components/ui/separator"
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
  { labelKey: "analysis.both", value: "ambos" },
  { labelKey: "analysis.urban", value: "urbano" },
  { labelKey: "analysis.rural", value: "rural" },
] as const

type Department = (typeof DEPARTAMENTOS)[number]
type Area = "ambos" | "urbano" | "rural"

function Analysis() {
  const { t } = useTranslation()
  const { session, isPending } = useRequireAuth()
  const navigate = useNavigate()

  const [idea, setIdea] = useState("")
  const [department, setDepartment] = useState<Department>("Todos")
  const [area, setArea] = useState<Area>("ambos")

  const [stats, setStats] = useState<StatsResponse | null>(null)

  const [results, setResults] = useState<AnalyzeResponse | null>(null)
  const [analyzeLoading, setAnalyzeLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    async function load() {
      try {
        const s = await getStats()
        if (mounted) setStats(s)
      } catch (e) {
        console.error("getStats failed", e)
      }
    }
    if (session) void load()
    return () => {
      mounted = false
    }
  }, [session])

  async function handleAnalyze() {
    if (!idea.trim()) {
      setError(t("analysis.emptyIdea"))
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
    } catch (e) {
      const msg = e instanceof Error ? e.message : t("analysis.analyzeError")
      setError(msg)
      if (msg.includes("unauthorized")) {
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

  if (isPending || !session) {
    return (
      <main className="container mx-auto p-8">
        <Skeleton className="mb-4 h-10 w-64" />
        <Skeleton className="h-[600px] w-full" />
      </main>
    )
  }

  const byDeptData =
    results?.breakdown.byDepartment.map((d) => ({
      key: d.key,
      count: d.count,
    })) || []

  const byAgeData =
    results?.breakdown.byAgeBand.map((d) => ({
      key: d.key,
      count: d.count,
    })) || []

  const byEduData =
    results?.breakdown.byEducation.map((d) => ({
      key: d.key,
      count: d.count,
    })) || []

  const chartConfig = {
    count: {
      label: t("analysis.persons"),
      color: "var(--primary)",
    },
  } satisfies ChartConfig

  return (
    <AppShell title={t("nav.marketAnalysis")} user={session.user}>
      {/* SECCIÓN 1 — intro */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight">
            {t("analysis.title")}
          </h1>
          {stats && (
            <Badge variant="outline" className="tabular-nums">
              {stats.total.toLocaleString()} {t("analysis.persons")}
            </Badge>
          )}
        </div>
        <p className="max-w-2xl text-muted-foreground">
          {t("analysis.subtitle")}
        </p>
      </section>

      {/* SECCIÓN 2 — protagonista inicial: el formulario */}
      <Card className="border-primary/30 shadow-sm">
        <CardHeader>
          <CardTitle>{t("analysis.yourIdea")}</CardTitle>
          <CardDescription>{t("analysis.ideaDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="idea">{t("analysis.whatDoYouSell")}</Label>
            <Textarea
              id="idea"
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder={t("analysis.ideaPlaceholder")}
              className="min-h-[120px]"
              disabled={analyzeLoading}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="department">
                {t("analysis.departmentFilter")}
              </Label>
              <Select
                value={department}
                onValueChange={(v) => setDepartment(v as Department)}
                disabled={analyzeLoading}
              >
                <SelectTrigger id="department">
                  <SelectValue placeholder={t("analysis.selectDepartment")} />
                </SelectTrigger>
                <SelectContent>
                  {DEPARTAMENTOS.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d === "Todos" ? t("analysis.all") : d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="area">{t("analysis.area")}</Label>
              <Select
                value={area}
                onValueChange={(v) => setArea(v as Area)}
                disabled={analyzeLoading}
              >
                <SelectTrigger id="area">
                  <SelectValue placeholder={t("analysis.areaPlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {AREAS.map((a) => (
                    <SelectItem key={a.value} value={a.value}>
                      {t(a.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              onClick={handleAnalyze}
              disabled={analyzeLoading || !idea.trim()}
            >
              {analyzeLoading ? t("analysis.analyzing") : t("analysis.analyze")}
            </Button>
            <Button
              variant="outline"
              onClick={resetForm}
              disabled={analyzeLoading}
            >
              {t("analysis.clear")}
            </Button>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      {/* SECCIÓN 3 — resultados */}
      {analyzeLoading && (
        <section className="space-y-8">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-32 w-full" />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-40" />
            ))}
          </div>
        </section>
      )}

      {results && !analyzeLoading && (
        <section className="space-y-8">
          {/* Protagonista: el número grande */}
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader>
              <CardDescription>{t("analysis.marketSize")}</CardDescription>
              <CardTitle className="text-6xl font-semibold tracking-tighter tabular-nums">
                {results.total.toLocaleString()}
              </CardTitle>
              <p className="text-lg text-muted-foreground">
                {t("analysis.personsFit")}
              </p>
            </CardHeader>
          </Card>

          {/* Narración */}
          <Card>
            <CardHeader>
              <CardTitle>{t("analysis.summary")}</CardTitle>
              <CardDescription>{t("analysis.summaryDesc")}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-base leading-relaxed whitespace-pre-wrap">
                {results.summary}
              </p>
            </CardContent>
          </Card>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {t("analysis.byDepartmentChart")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {byDeptData.length > 0 ? (
                  <ChartContainer
                    config={chartConfig}
                    className="h-[220px] w-full"
                  >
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
                        tickFormatter={(v: string) =>
                          v.length > 10 ? v.slice(0, 9) + "…" : v
                        }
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
                  <p className="text-sm text-muted-foreground">
                    {t("analysis.noData")}
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {t("analysis.byAgeBand")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {byAgeData.length > 0 ? (
                  <ChartContainer
                    config={chartConfig}
                    className="h-[220px] w-full"
                  >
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
                  <p className="text-sm text-muted-foreground">
                    {t("analysis.noData")}
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {t("analysis.byEducationChart")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {byEduData.length > 0 ? (
                  <ChartContainer
                    config={chartConfig}
                    className="h-[220px] w-full"
                  >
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
                  <p className="text-sm text-muted-foreground">
                    {t("analysis.noData")}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Muestra de personas */}
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">
                {t("analysis.samplePersons")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("analysis.sampleDesc")}
              </p>
            </div>
            {results.samples.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {results.samples.map((s, idx) => (
                  <Card key={idx}>
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-base leading-tight">
                          {s.occupation}
                        </CardTitle>
                        <Badge
                          variant="outline"
                          className="shrink-0 tabular-nums"
                        >
                          {s.age} {t("analysis.years")}
                        </Badge>
                      </div>
                      <CardDescription>{s.municipality}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                      <div>
                        <span className="font-medium text-muted-foreground">
                          {t("analysis.profile")}:{" "}
                        </span>
                        {s.persona?.slice(0, 140)}
                        {s.persona && s.persona.length > 140 ? "…" : ""}
                      </div>
                      <div>
                        <span className="font-medium text-muted-foreground">
                          {t("analysis.goals")}:{" "}
                        </span>
                        {s.career_goals?.slice(0, 140)}
                        {s.career_goals && s.career_goals.length > 140
                          ? "…"
                          : ""}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("analysis.noSamples")}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Nota de honestidad */}
      <Separator />
      <footer className="pb-4 text-xs text-muted-foreground">
        <p>{t("analysis.disclaimer")}</p>
      </footer>
    </AppShell>
  )
}
