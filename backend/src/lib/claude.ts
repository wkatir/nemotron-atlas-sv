import Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"

const DEEPSEEK_BASE_URL = "https://api.deepseek.com/anthropic"
const DEEPSEEK_MODEL = "deepseek-v4-flash"

const MapApiSchema = z.object({
  occupation_keywords: z.array(z.string()),
  age_min: z.number().int(),
  age_max: z.number().int(),
  area: z.enum(["urbano", "rural"]).nullable(),
  interest_keywords: z.array(z.string()),
})

export const MapSchema = z.object({
  occupation_keywords: z.array(z.string()),
  age_min: z.number().int().min(0).max(120),
  age_max: z.number().int().min(0).max(120),
  area: z.enum(["urbano", "rural"]).nullable(),
  interest_keywords: z.array(z.string()),
})
export type MapResult = z.infer<typeof MapSchema>

const MAP_SYSTEM = `Sos un mapeador para una base demográfica de El Salvador (Censo 2024).
Convertís la idea de mercado del usuario en FILTROS para dimensionar la audiencia.

Reglas:
- age_min y age_max: inferilos SIEMPRE de la idea. "jóvenes" => 18-25, "adultos jóvenes" => 26-35, "adultos" => 26-50, "mayores" => 51-90. Si no hay ninguna pista de edad, usá 18 y 70.
- area: "urbano" o "rural" solo si la idea lo dice; si no, null.
- occupation_keywords: dejalo VACÍO [] salvo que la idea apunte EXPLÍCITAMENTE a un oficio u ocupación de la persona (ej. "agricultores", "docentes"). NUNCA metas ahí productos, servicios, materias, marcas ni intereses (eso va en interest_keywords). Ante la duda, vacío.
- interest_keywords: los temas/productos/intereses de la idea (es solo contexto, no filtra).
- NO devuelvas cantidades, conteos ni estimaciones.

Respondé ÚNICAMENTE con un objeto JSON válido (sin texto extra, sin markdown) con las claves:
occupation_keywords (string[]), age_min (int), age_max (int), area ("urbano"|"rural"|null), interest_keywords (string[]).`

function clampMap(raw: z.infer<typeof MapApiSchema>): MapResult {
  const lo = Math.min(Math.max(raw.age_min, 0), 120)
  const hi = Math.min(Math.max(raw.age_max, 0), 120)
  return MapSchema.parse({
    ...raw,
    age_min: Math.min(lo, hi),
    age_max: Math.max(lo, hi),
  })
}

function createClient(env: Env) {
  return new Anthropic({
    apiKey: env.DEEPSEEK_API_KEY,
    baseURL: DEEPSEEK_BASE_URL,
  })
}

export async function mapIdea(env: Env, idea: string): Promise<MapResult> {
  const client = createClient(env)

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await client.messages.create({
      model: DEEPSEEK_MODEL,
      // max_tokens es obligatorio en la API; lo ponemos al máximo del modelo
      // (DeepSeek v4 razona con bloque "thinking", así que no debe quedar corto).
      max_tokens: 8192,
      system: MAP_SYSTEM,
      messages: [{ role: "user", content: idea }],
    })
    const text = res.content.find((b) => b.type === "text")?.text ?? ""
    const start = text.indexOf("{")
    const end = text.lastIndexOf("}")
    if (start !== -1 && end !== -1) {
      try {
        return clampMap(MapApiSchema.parse(JSON.parse(text.slice(start, end + 1))))
      } catch { /* retry */ }
    }
  }
  throw new Error("map_parse_failed")
}

const NARRATE_SYSTEM = `Sos un analista de mercado salvadoreño. Te paso conteos REALES (de una base de datos)
y personas de muestra. Redactá un resumen en español salvadoreño simple, máximo 150 palabras.
REGLA ABSOLUTA: los números que te paso son los ÚNICOS válidos. NO inventes, NO estimes, NO redondees,
NO cambies ninguna cantidad. Si un número es 0, decilo. Es dimensionamiento de mercado, no predicción de demanda.`

export async function narrate(
  env: Env,
  payload: { total: number; breakdown: unknown; samples: unknown },
): Promise<string> {
  const client = createClient(env)
  const res = await client.messages.create({
    model: DEEPSEEK_MODEL,
    // max_tokens obligatorio; al máximo del modelo (deja lugar al razonamiento + resumen).
    max_tokens: 8192,
    system: NARRATE_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Conteos reales y muestras (JSON):\n${JSON.stringify(payload)}\n\nRedactá el resumen.`,
      },
    ],
  })
  return res.content.find((b) => b.type === "text")?.text ?? ""
}
