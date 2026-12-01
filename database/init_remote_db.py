import os
import psycopg2

DB_URL = "postgresql://postgres:postgres123@192.168.1.7:5432/machnetesis_db"

def init_remote():
    print(f"Conectando a Fedora en {DB_URL}...")
    conn = psycopg2.connect(DB_URL)
    cur = conn.cursor()

    schema_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "schema.sql")
    with open(schema_file, "r", encoding="utf-8") as f:
        schema_sql = f.read()

    print("Ejecutando schema.sql en el servidor Fedora...")
    cur.execute(schema_sql)
    conn.commit()
    print("¡Esquema PostgreSQL aplicado exitosamente!")

    cur.execute("""
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        ORDER BY table_name;
    """)
    tables = [r[0] for r in cur.fetchall()]
    print(f"Tablas verificadas en Fedora ({len(tables)} tablas):")
    for t in tables:
        print(f" - {t}")

    conn.close()

if __name__ == "__main__":
    init_remote()
