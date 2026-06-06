"""
Genera seed.sql con DATOS REALES del dataset nvidia/Nemotron-Personas-El-Salvador.
Demografía anclada al Censo 2024. Solo INSERTs a la tabla `personas` (la tabla la crea
la migración de Drizzle). Requiere: polars + huggingface_hub.

Uso:  python make_seed.py
Luego (backend/):  bun run db:seed:local   (y db:seed:remote para producción)
"""

import polars as pl

SRC = "hf://datasets/nvidia/Nemotron-Personas-El-Salvador/**/*.parquet"
N = 15000          # muestra representativa (poné None para las 148k completas)
SEED = 42          # reproducible

lf = (
    pl.scan_parquet(SRC)
    .select(
        "uuid", "sex", "age", "education_level", "occupation", "area",
        "municipality", "department",
        "hobbies_and_interests_list", "career_goals_and_ambitions", "persona",
    )
    # truncamos los textos largos en el plan lazy (memoria baja)
    .with_columns(
        pl.col("hobbies_and_interests_list").cast(pl.Utf8).str.slice(0, 300),
        pl.col("career_goals_and_ambitions").cast(pl.Utf8).str.slice(0, 400),
        pl.col("persona").cast(pl.Utf8).str.slice(0, 400),
    )
)

df = lf.collect()
if N is not None and df.height > N:
    df = df.sample(n=N, seed=SEED)


def esc(v):
    if v is None:
        return "NULL"
    return "'" + str(v).replace("'", "''") + "'"


rows = df.to_dicts()
BATCH = 50   # D1 limita el tamaño de un statement (SQLITE_TOOBIG con batches grandes)
cols = "uuid,sex,age,education_level,occupation,area,municipality,department,hobbies,career_goals,persona"

with open("seed.sql", "w", encoding="utf-8") as f:
    f.write("DELETE FROM personas;\n")
    for i in range(0, len(rows), BATCH):
        f.write(f"INSERT INTO personas ({cols}) VALUES\n")
        vals = []
        for r in rows[i:i + BATCH]:
            vals.append(
                "({},{},{},{},{},{},{},{},{},{},{})".format(
                    esc(r["uuid"]),
                    esc(r["sex"]),
                    r["age"] if r["age"] is not None else "NULL",
                    esc(r["education_level"]),
                    esc(r["occupation"]),
                    esc(r["area"]),
                    esc(r["municipality"]),
                    esc(r["department"]),
                    esc(r["hobbies_and_interests_list"]),
                    esc(r["career_goals_and_ambitions"]),
                    esc(r["persona"]),
                )
            )
        f.write(",\n".join(vals) + ";\n")

print("seed.sql listo:", len(rows), "filas reales del dataset Nemotron")
