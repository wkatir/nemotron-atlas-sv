import { createFileRoute } from "@tanstack/react-router"
import { useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  BuildingIcon,
  GraduationCapIcon,
  MapPinnedIcon,
  UsersIcon,
  VenusIcon,
  LandmarkIcon,
} from "lucide-react"

import { useRequireAuth } from "@/lib/use-require-auth"
import { getStats, type StatItem, type StatsResponse } from "@/lib/api"
import { AppShell } from "@/components/app-shell"
import { ElSalvadorMap } from "@/components/el-salvador-map"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts"

export const Route = createFileRoute("/")({
  component: Dashboard,
})

const AGE_ORDER = ["0-17", "18-25", "26-35", "36-50", "51+"]

type MetricCardProps = {
  label: string
  value: string
  hint?: string
  icon: React.ComponentType<{ className?: string }>
}

function MetricCard({ label, value, hint, icon: Icon }: MetricCardProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardDescription>{label}</CardDescription>
          <Icon className="size-5 text-muted-foreground" />
        </div>
        <CardTitle className="text-3xl font-semibold tracking-tight tabular-nums">
          {value}
        </CardTitle>
      </CardHeader>
      {hint && (
        <CardContent className="pt-0">
          <p className="text-sm text-muted-foreground">{hint}</p>
        </CardContent>
      )}
    </Card>
  )
}

function StatsBarChart({
  title,
  description,
  data,
  angled = false,
  horizontal = false,
  config,
}: {
  title: string
  description: string
  data: StatItem[]
  angled?: boolean
  horizontal?: boolean
  config: ChartConfig
}) {
  const { t } = useTranslation()
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("dashboard.noData")}
          </p>
        ) : (
          <ChartContainer config={config} className="h-[300px] w-full">
            {horizontal ? (
              <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
              >
                <CartesianGrid horizontal={false} />
                <XAxis type="number" tickLine={false} axisLine={false} />
                <YAxis
                  type="category"
                  dataKey="key"
                  tickLine={false}
                  axisLine={false}
                  width={92}
                  tickFormatter={(v: string) =>
                    v.length > 14 ? v.slice(0, 13) + "…" : v
                  }
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="dot" />}
                />
                <Bar dataKey="count" fill="var(--color-count)" radius={6} />
              </BarChart>
            ) : (
              <BarChart
                data={data}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="key"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  angle={angled ? -30 : 0}
                  textAnchor={angled ? "end" : "middle"}
                  height={angled ? 72 : 28}
                  tickFormatter={(v: string) =>
                    v.length > 12 ? v.slice(0, 11) + "…" : v
                  }
                />
                <YAxis tickLine={false} axisLine={false} width={36} />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="dot" />}
                />
                <Bar dataKey="count" fill="var(--color-count)" radius={6} />
              </BarChart>
            )}
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

const DONUT_COLORS = ["var(--primary)", "var(--chart-3)"]

function StatsDonutChart({
  title,
  description,
  data,
  config,
}: {
  title: string
  description: string
  data: StatItem[]
  config: ChartConfig
}) {
  const { t } = useTranslation()
  const total = data.reduce((acc, d) => acc + d.count, 0)
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 || total === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("dashboard.noData")}
          </p>
        ) : (
          <ChartContainer config={config} className="h-[300px] w-full">
            <PieChart>
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent nameKey="key" hideLabel />}
              />
              <Pie
                data={data}
                dataKey="count"
                nameKey="key"
                innerRadius={60}
                outerRadius={100}
                strokeWidth={2}
              >
                {data.map((entry, index) => (
                  <Cell
                    key={entry.key}
                    fill={DONUT_COLORS[index % DONUT_COLORS.length]}
                  />
                ))}
              </Pie>
              <ChartLegend content={<ChartLegendContent nameKey="key" />} />
            </PieChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

function DistributionTable({
  title,
  description,
  data,
  total,
}: {
  title: string
  description: string
  data: StatItem[]
  total: number
}) {
  const { t } = useTranslation()
  const rows = [...data].sort((a, b) => b.count - a.count)
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">#</TableHead>
              <TableHead>{t("dashboard.tableName")}</TableHead>
              <TableHead className="text-right">{t("dashboard.tablePeople")}</TableHead>
              <TableHead className="text-right">{t("dashboard.tableShare")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.key}>
                <TableCell className="tabular-nums text-muted-foreground">{i + 1}</TableCell>
                <TableCell className="font-medium">{r.key}</TableCell>
                <TableCell className="text-right tabular-nums">{r.count.toLocaleString()}</TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {total ? ((r.count / total) * 100).toFixed(1) : "0"}%
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function Dashboard() {
  const { t } = useTranslation()
  const { session, isPending } = useRequireAuth()

  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    async function load() {
      setLoading(true)
      try {
        const s = await getStats()
        if (mounted) setStats(s)
      } catch (e) {
        console.error("getStats failed", e)
      } finally {
        if (mounted) setLoading(false)
      }
    }
    if (session) void load()
    return () => {
      mounted = false
    }
  }, [session])

  const chartConfig = useMemo(
    () =>
      ({
        count: { label: t("dashboard.persons"), color: "var(--primary)" },
      }) satisfies ChartConfig,
    [t]
  )

  const byDept = useMemo(
    () => (stats ? [...stats.byDepartment].sort((a, b) => b.count - a.count) : []),
    [stats]
  )
  const byArea = useMemo(
    () => (stats ? [...stats.byArea].sort((a, b) => b.count - a.count) : []),
    [stats]
  )
  const byEdu = useMemo(
    () => (stats ? [...stats.byEducation].sort((a, b) => b.count - a.count) : []),
    [stats]
  )
  const bySex = useMemo(
    () => (stats ? [...stats.bySex] : []),
    [stats]
  )
  const byAge = useMemo(
    () =>
      stats
        ? [...stats.byAge].sort(
            (a, b) => AGE_ORDER.indexOf(a.key) - AGE_ORDER.indexOf(b.key)
          )
        : [],
    [stats]
  )
  const topMunicipalities = useMemo(
    () =>
      stats
        ? [...stats.byMunicipality]
            .sort((a, b) => b.count - a.count)
            .slice(0, 10)
        : [],
    [stats]
  )

  const urbanCount =
    byArea.find((a) => a.key.toLowerCase().startsWith("urb"))?.count ?? 0
  const ruralCount =
    byArea.find((a) => a.key.toLowerCase().startsWith("rur"))?.count ?? 0
  const areaTotal = urbanCount + ruralCount
  const urbanPct = areaTotal ? Math.round((urbanCount / areaTotal) * 100) : 0
  const ruralPct = areaTotal ? 100 - urbanPct : 0
  const topDept = byDept[0]

  const femaleCount =
    bySex.find((s) => s.key.toLowerCase().startsWith("fem"))?.count ?? 0
  const sexTotal = bySex.reduce((acc, s) => acc + s.count, 0)
  const femalePct = sexTotal ? Math.round((femaleCount / sexTotal) * 100) : 0
  const municipalitiesCount = stats?.byMunicipality.length ?? 0

  const sexConfig = useMemo(
    () =>
      ({
        count: { label: t("dashboard.persons") },
        Femenino: { label: t("dashboard.female"), color: "var(--primary)" },
        Masculino: {
          label: t("dashboard.male"),
          color: "var(--muted-foreground)",
        },
      }) satisfies ChartConfig,
    [t]
  )
  const areaConfig = useMemo(
    () =>
      ({
        count: { label: t("dashboard.persons") },
        urbano: { label: t("analysis.urban"), color: "var(--primary)" },
        rural: {
          label: t("analysis.rural"),
          color: "var(--muted-foreground)",
        },
      }) satisfies ChartConfig,
    [t]
  )

  if (isPending || !session) {
    return (
      <main className="container mx-auto p-8">
        <Skeleton className="mb-4 h-10 w-64" />
        <Skeleton className="h-[600px] w-full" />
      </main>
    )
  }

  return (
    <AppShell title={t("dashboard.title")} user={session.user}>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">
          {t("dashboard.heading")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("dashboard.subtitle")}</p>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {loading || !stats ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))
        ) : (
          <>
            <MetricCard
              label={t("dashboard.totalPersons")}
              value={stats.total.toLocaleString()}
              hint={t("dashboard.totalPersonsHint")}
              icon={UsersIcon}
            />
            <MetricCard
              label={t("dashboard.femalePct")}
              value={`${femalePct}%`}
              hint={t("dashboard.femalePctHint")}
              icon={VenusIcon}
            />
            <MetricCard
              label={t("dashboard.urbanVsRural")}
              value={`${urbanPct}% / ${ruralPct}%`}
              hint={t("dashboard.urbanVsRuralHint")}
              icon={BuildingIcon}
            />
            <MetricCard
              label={t("dashboard.departmentsCount")}
              value={stats.byDepartment.length.toLocaleString()}
              hint={t("dashboard.departmentsCountHint")}
              icon={MapPinnedIcon}
            />
            <MetricCard
              label={t("dashboard.municipalitiesCount")}
              value={municipalitiesCount.toLocaleString()}
              hint={t("dashboard.municipalitiesCountHint")}
              icon={LandmarkIcon}
            />
            <MetricCard
              label={t("dashboard.topDepartment")}
              value={topDept?.key ?? "-"}
              hint={
                topDept
                  ? `${topDept.count.toLocaleString()} ${t("dashboard.persons")}`
                  : undefined
              }
              icon={GraduationCapIcon}
            />
          </>
        )}
      </div>

      {/* Mapa de El Salvador (atlas) */}
      {loading || !stats ? (
        <Skeleton className="h-[400px] w-full" />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("dashboard.mapTitle")}</CardTitle>
            <CardDescription>{t("dashboard.mapDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <ElSalvadorMap data={byDept} />
          </CardContent>
        </Card>
      )}

      {/* Charts */}
      {loading || !stats ? (
        <div className="space-y-6">
          <Skeleton className="h-[380px] w-full" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-[380px] w-full" />
            <Skeleton className="h-[380px] w-full" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-[380px] w-full" />
            <Skeleton className="h-[380px] w-full" />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <StatsBarChart
            title={t("dashboard.byDepartmentTitle")}
            description={t("dashboard.byDepartmentDesc")}
            data={byDept}
            angled
            config={chartConfig}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <StatsDonutChart
              title={t("dashboard.bySexTitle")}
              description={t("dashboard.bySexDesc")}
              data={bySex}
              config={sexConfig}
            />
            <StatsDonutChart
              title={t("dashboard.byAreaPieTitle")}
              description={t("dashboard.byAreaPieDesc")}
              data={byArea}
              config={areaConfig}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <StatsBarChart
              title={t("dashboard.byAgeTitle")}
              description={t("dashboard.byAgeDesc")}
              data={byAge}
              config={chartConfig}
            />
            <StatsBarChart
              title={t("dashboard.byEducationTitle")}
              description={t("dashboard.byEducationDesc")}
              data={byEdu}
              angled
              config={chartConfig}
            />
          </div>

          <StatsBarChart
            title={t("dashboard.topMunicipalitiesTitle")}
            description={t("dashboard.topMunicipalitiesDesc")}
            data={topMunicipalities}
            horizontal
            config={chartConfig}
          />

          {/* Tablas con datos reales */}
          <div className="grid gap-6 lg:grid-cols-2">
            <DistributionTable
              title={t("dashboard.deptTableTitle")}
              description={t("dashboard.deptTableDesc")}
              data={byDept}
              total={stats.total}
            />
            <DistributionTable
              title={t("dashboard.muniTableTitle")}
              description={t("dashboard.muniTableDesc")}
              data={topMunicipalities}
              total={stats.total}
            />
          </div>
        </div>
      )}

      <p className="pb-2 text-xs text-muted-foreground">
        {t("dashboard.realCounts")}
      </p>
    </AppShell>
  )
}
