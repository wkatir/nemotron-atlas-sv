import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { useSession, signOut } from "@/lib/auth-client"
import { getStats, type StatsResponse } from "@/lib/api"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { AppSidebar } from "@/components/app-sidebar"
import { SectionCards } from "@/components/section-cards"
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

export const Route = createFileRoute("/dashboard")({
  component: Dashboard,
})

function Dashboard() {
  const { data: session, isPending: sessionPending } = useSession()
  const navigate = useNavigate()

  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!sessionPending && !session) {
      navigate({ to: "/login" })
    }
  }, [session, sessionPending, navigate])

  useEffect(() => {
    let mounted = true
    async function load() {
      setLoading(true)
      try {
        const s = await getStats()
        if (mounted) setStats(s)
      } catch (e) {
        console.error(e)
      } finally {
        if (mounted) setLoading(false)
      }
    }
    if (session) void load()
    return () => { mounted = false }
  }, [session])

  if (sessionPending || !session) {
    return (
      <main className="p-8">
        <Skeleton className="h-10 w-48" />
      </main>
    )
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold">Dashboard — nemotron Atlas</h1>
            <Badge variant="outline">Stats públicas de la base</Badge>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="text-sm text-muted-foreground hidden md:block">
              {session.user.name}
            </span>
            <Button variant="outline" size="sm" onClick={() => signOut()}>
              Salir
            </Button>
            <Button size="sm" onClick={() => navigate({ to: "/" })}>
              Ir a análisis
            </Button>
          </div>
        </header>

        <div className="flex flex-1 flex-col gap-6 p-6">
          <div>
            <h2 className="text-xl font-semibold mb-1">Estadísticas generales del Censo 2024 (El Salvador)</h2>
            <p className="text-muted-foreground text-sm">
              Conteos reales vía SQL. Usá esto como referencia antes de lanzar un análisis específico.
            </p>
          </div>

          <SectionCards stats={stats} loading={loading} />

          {stats && (
            <>
              {/* Chart using ChartContainer + recharts for real stats breakdown (by dept) */}
              <div className="px-4 lg:px-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Distribución por departamento</CardTitle>
                    <CardDescription>Conteo real vía SQL sobre el dataset Nemotron (Censo 2024)</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ChartContainer
                      config={{
                        count: {
                          label: "Personas",
                          color: "var(--primary)",
                        },
                      } satisfies ChartConfig}
                      className="h-[280px] w-full"
                    >
                      <BarChart
                        data={[...stats.byDepartment].sort((a, b) => b.count - a.count)}
                      >
                        <CartesianGrid vertical={false} />
                        <XAxis
                          dataKey="key"
                          tickLine={false}
                          axisLine={false}
                          tickMargin={8}
                          angle={-30}
                          textAnchor="end"
                          height={70}
                          tickFormatter={(v: string) => (v.length > 12 ? v.slice(0, 11) + "…" : v)}
                        />
                        <YAxis tickLine={false} axisLine={false} />
                        <ChartTooltip
                          cursor={false}
                          content={<ChartTooltipContent indicator="dot" />}
                        />
                        <Bar dataKey="count" fill="var(--color-count)" radius={4} />
                      </BarChart>
                    </ChartContainer>
                  </CardContent>
                </Card>
              </div>

              {/* Full lists for reference */}
              <div className="grid gap-4 md:grid-cols-2 px-4 lg:px-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Por departamento (todos)</CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                    {stats.byDepartment.map((d, idx) => (
                      <div key={idx} className="flex justify-between border-b py-1 last:border-0">
                        <span>{d.key}</span>
                        <span className="tabular-nums font-medium">{d.count.toLocaleString()}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Por nivel educativo</CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 gap-y-1 text-sm">
                    {stats.byEducation.map((e, idx) => (
                      <div key={idx} className="flex justify-between border-b py-1 last:border-0">
                        <span>{e.key}</span>
                        <span className="tabular-nums font-medium">{e.count.toLocaleString()}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>

              <div className="px-4 lg:px-6 text-xs text-muted-foreground">
                Estos son conteos reales de la base (sin filtros). Para dimensionar un mercado específico usá la pantalla de análisis.
              </div>
            </>
          )}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
