// @ts-nocheck -- shadcn block file (unused icons reported by strict noUnusedLocals; not rendered in our routes)
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { UsersIcon } from "lucide-react"
import type { StatsResponse } from "@/lib/api"

interface SectionCardsProps {
  stats?: StatsResponse | null
  loading?: boolean
}

export function SectionCards({ stats, loading }: SectionCardsProps) {
  if (loading || !stats) {
    return (
      <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="@container/card">
            <CardHeader>
              <CardDescription>Cargando...</CardDescription>
              <div className="h-8 w-24 animate-pulse rounded bg-muted" />
            </CardHeader>
          </Card>
        ))}
      </div>
    )
  }

  const total = stats.total
  const areaSummary = stats.byArea.map((a) => `${a.key || "—"}: ${a.count.toLocaleString()}`).join(" • ")
  const topDepts = [...stats.byDepartment].sort((a, b) => b.count - a.count).slice(0, 3)
  const eduSample = stats.byEducation.slice(0, 4)

  return (
    <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Total personas (Censo 2024)</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {total.toLocaleString()}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              <UsersIcon />
              Real
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            Dataset sintético NVIDIA Nemotron
          </div>
          <div className="text-muted-foreground">
            Registros demográficos anclados al censo
          </div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Por área (urbano / rural)</CardDescription>
          <CardTitle className="text-xl font-semibold tabular-nums">
            Distribución
          </CardTitle>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="font-medium tabular-nums">{areaSummary}</div>
          <div className="text-muted-foreground">Conteo real vía SQL</div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Top 3 departamentos</CardDescription>
          <div className="text-xl font-semibold tabular-nums">
            {topDepts.length} destacados
          </div>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          {topDepts.map((d, i) => (
            <div key={i} className="flex w-full justify-between font-medium tabular-nums">
              <span>{d.key}</span>
              <span>{d.count.toLocaleString()}</span>
            </div>
          ))}
          <div className="text-muted-foreground">De {stats.byDepartment.length} departamentos</div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Niveles educativos (muestra)</CardDescription>
          <CardTitle className="text-xl font-semibold tabular-nums">
            Perfil
          </CardTitle>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          {eduSample.map((e, i) => (
            <div key={i} className="flex w-full justify-between text-sm">
              <span className="text-muted-foreground">{e.key}</span>
              <span className="tabular-nums font-medium">{e.count.toLocaleString()}</span>
            </div>
          ))}
          <div className="text-muted-foreground">Conteo real</div>
        </CardFooter>
      </Card>
    </div>
  )
}
