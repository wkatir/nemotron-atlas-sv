import { and, or, like, gte, lte, eq, sql, count } from "drizzle-orm"
import { getDb } from "../db"
import { personas } from "../db/schema"
import { mapIdea, narrate } from "./claude"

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
  return { total, byDepartment, byArea, byEducation }
}

export async function runAnalysis(
  env: Env,
  body: { idea: string; department?: string; area?: string | null },
) {
  const db = getDb(env)
  const map = await mapIdea(env, body.idea)   // valida con zod; lanza si falla -> 422 en el handler

  // WHERE dinámico PARAMETRIZADO (Drizzle escapa; nunca concatenes strings de usuario).
  const filters = []
  if (map.occupation_keywords.length) {
    filters.push(or(...map.occupation_keywords.map((k) => like(personas.occupation, `%${k}%`))))
  }
  filters.push(gte(personas.age, map.age_min), lte(personas.age, map.age_max))
  const area = body.area ?? map.area
  if (area) filters.push(eq(personas.area, area))
  if (body.department && body.department !== "Todos") {
    filters.push(eq(personas.department, body.department))
  }
  const where = filters.length ? and(...filters) : undefined

  const [{ total }] = await db.select({ total: count() }).from(personas).where(where)

  const byDepartment = await db
    .select({ key: personas.department, count: count() })
    .from(personas).where(where).groupBy(personas.department)

  const byEducation = await db
    .select({ key: personas.education_level, count: count() })
    .from(personas).where(where).groupBy(personas.education_level)

  // Bandas de edad por CASE (parametrizado con el mismo where).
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
  const summary = await narrate(env, { total, breakdown, samples })   // narración con números REALES
  return { total, breakdown, samples, summary }
}
