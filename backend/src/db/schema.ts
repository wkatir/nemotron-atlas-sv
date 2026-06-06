import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core"

export * from "./auth-schema"

export const personas = sqliteTable(
  "personas",
  {
    uuid: text("uuid").primaryKey(),
    sex: text("sex"),
    age: integer("age"),
    education_level: text("education_level"),
    occupation: text("occupation"),
    area: text("area"),
    municipality: text("municipality"),
    department: text("department"),
    hobbies: text("hobbies"),
    career_goals: text("career_goals"),
    persona: text("persona"),
  },
  (t) => [
    index("idx_personas_occupation").on(t.occupation),
    index("idx_personas_department").on(t.department),
    index("idx_personas_municipality").on(t.municipality),
    index("idx_personas_area").on(t.area),
  ],
)

export type Persona = typeof personas.$inferSelect
