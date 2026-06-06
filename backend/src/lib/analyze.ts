import { and, or, like, gte, lte, eq, sql, count } from "drizzle-orm"
import { getDb } from "../db"
import { personas } from "../db/schema"
import { mapIdea, narrate } from "./claude"

const ageBandSql = sql<string>`CASE
  WHEN ${personas.age} BETWEEN 0 AND 17 THEN '0-17'
  WHEN ${personas.age} BETWEEN 18 AND 25 THEN '18-25'
  WHEN ${personas.age} BETWEEN 26 AND 35 THEN '26-35'
  WHEN ${personas.age} BETWEEN 36 AND 50 THEN '36-50'
  ELSE '51+' END`

export async function getStats(env: Env) {
  const db = getDb(env)
  const [{ total }] = await db.select({ total: count() }).from(personas)
  const byDepartment = await db
    .select({ key: personas.department, count: count() })
    .from(personas).groupBy(personas.department)
  const byArea = await db
    .select({ key: personas.area, count: count() })
    .from(personas).groupBy(personas.area)
  const byEducation = await db
    .select({ key: personas.education_level, count: count() })
    .from(personas).groupBy(personas.education_level)
  const bySex = await db
    .select({ key: personas.sex, count: count() })
    .from(personas).groupBy(personas.sex)
  const byMunicipality = await db
    .select({ key: personas.municipality, count: count() })
    .from(personas).groupBy(personas.municipality)
  const ageRows = await db
    .select({ key: ageBandSql, count: count() })
    .from(personas).groupBy(ageBandSql)
  const byAge = ageRows.map((r) => ({ key: r.key, count: r.count }))
  return { total, byDepartment, byArea, byEducation, bySex, byMunicipality, byAge }
}

export async function runAnalysis(
  env: Env,
  body: { idea: string; department?: string; area?: string | null },
) {
  const db = getDb(env)
  const map = await mapIdea(env, body.idea)

  // Filtro de ocupación: las ocupaciones del censo son descripciones formales y largas,
  // así que keywords coloquiales pueden no matchear.
  const occFilter = map.occupation_keywords.length
    ? or(...map.occupation_keywords.map((k) => like(personas.occupation, `%${k}%`)))
    : undefined

  // Filtros demográficos (siempre confiables).
  const demoFilters = [gte(personas.age, map.age_min), lte(personas.age, map.age_max)]
  const area = body.area ?? map.area
  if (area) demoFilters.push(eq(personas.area, area))
  if (body.department && body.department !== "Todos") {
    demoFilters.push(eq(personas.department, body.department))
  }

  // drizzle ignora los undefined dentro de and()
  let where = and(occFilter, ...demoFilters)
  let total = (await db.select({ total: count() }).from(personas).where(where))[0].total

  // Si la ocupación sobre-restringe a 0, dimensionamos por demografía (conteo real, sin ocupación).
  if (total === 0 && occFilter) {
    where = and(...demoFilters)
    total = (await db.select({ total: count() }).from(personas).where(where))[0].total
  }

  const byDepartment = await db
    .select({ key: personas.department, count: count() })
    .from(personas).where(where).groupBy(personas.department)

  const byEducation = await db
    .select({ key: personas.education_level, count: count() })
    .from(personas).where(where).groupBy(personas.education_level)

  const ageRows = await db
    .select({
      band: sql<string>`CASE
        WHEN ${personas.age} BETWEEN 18 AND 25 THEN '18-25'
        WHEN ${personas.age} BETWEEN 26 AND 35 THEN '26-35'
        WHEN ${personas.age} BETWEEN 36 AND 50 THEN '36-50'
        ELSE '51+' END`,
      count: count(),
    })
    .from(personas).where(where)
    .groupBy(sql`1`)
  const byAgeBand = ageRows.map((r) => ({ key: r.band, count: r.count }))

  const samples = await db
    .select({
      occupation: personas.occupation, age: personas.age, municipality: personas.municipality,
      persona: personas.persona, career_goals: personas.career_goals,
    })
    .from(personas).where(where).orderBy(sql`RANDOM()`).limit(4)

  const breakdown = { byDepartment, byAgeBand, byEducation }
  const summary = await narrate(env, { total, breakdown, samples })
  return { total, breakdown, samples, summary }
}
