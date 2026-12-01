# Estado del Proyecto de Tesis: Aprovisionamiento Autónomo

**Proyecto:** Modelo predictivo de aprovisionamiento autónomo basado en Machine Learning y restricciones presupuestales para mitigar el quiebre de stock en el comercio minorista.  
**Institución:** Universidad Nacional Mayor de San Marcos (UNMSM)  
**Fecha de actualización:** 2026-11-30  

---

## 1. Arquitectura y Componentes Actuales

```text
machnetesis/
├── arquitectura_y_requerimientos_del_prototipo_aprovisionamiento_aut_nomo.md (Especificación oficial)
├── METODOLOGIA_EXPERIMENTACION_Y_MODELO_ANALITICO.md (Metodología, Enriquecimiento y Protocolo DoE)
├── PROJECT_STATUS.md (Este archivo - Bitácora de contexto)
├── docker-compose.yml (Orquestación para Fedora / Producción)
├── data/
│   ├── download_and_enrich_dataset.py (Script de descarga y enriquecimiento de retail)
│   └── processed/
│       ├── suppliers.csv (6 proveedores con lead times de 2 a 5 días)
│       ├── products.csv (50 SKUs categorizados con costos, precios y MOQ)
│       └── sales_history_store1.csv (91,300 filas: 5 años de ventas diarias reales)
├── database/
│   ├── schema.sql (Esquema DDL completo para PostgreSQL)
│   ├── schema_sqlite.sql (Esquema equivalente para pruebas locales rápidas)
│   ├── seed_data.py (Script dual: puebla PostgreSQL o SQLite automáticamente)
│   └── machnetesis.db (Base de datos SQLite local lista con datos reales)
└── backend/
    ├── requirements.txt (FastAPI, Uvicorn, OR-Tools, LightGBM, Pandas, etc.)
    ├── Dockerfile (Contenedor para despliegue en Linux/Fedora)
    ├── test_api.py (Script de validación del pipeline completo)
    └── app/
        ├── db.py (Capa de acceso a datos dual SQLite/PostgreSQL)
        ├── core/
        │   ├── forecast.py (Pronóstico de demanda y stock de seguridad dinámico)
        │   └── optimizer.py (Optimizador matemático MILP bajo presupuesto y MOQ)
        └── main.py (API REST con endpoints de productos, presupuestos y corridas)
```

---

## 2. Servidor de Base de Datos Fedora (ACTIVO Y ENLAZADO)

* **IP del Servidor:** `192.168.1.7`
* **Puerto:** `5432` (PostgreSQL 16 en contenedor Docker `machnetesis_db`)
* **Cadena de Conexión:** `postgresql://postgres:postgres123@192.168.1.7:5432/machnetesis_db`
* **Estado:** Operativo al 100%. Las 10 tablas están creadas y pobladas con los 50 SKUs, 6 proveedores y 91,300 registros históricos de ventas con factores de calendario.
* **Archivo de variables:** `.env` configurado tanto en la raíz como en `backend/.env`.

---

## 3. Estado de Avance por Hitos

* [x] **Hito 0: Datos y Preprocesamiento (v1.1)**  
  Dataset de retail real (5 años de ventas diarias, 50 SKUs y 91,300 registros) enriquecido con costos, precios, *lead times*, *MOQ*, *stockouts* y factores de calendario (feriados nacionales y quincenas).
* [x] **Hito 1: Infraestructura de Datos (v1.1)**  
  Esquema relacional de 10 entidades (incluyendo `backtest_experiments` y fechas de entrega en `purchase_orders`) desplegado en PostgreSQL (`database/schema.sql`) y SQLite (`database/machnetesis.db`). Diagramas DER generados en SVG y HTML.
* [x] **Hito 2: Motor Científico (ML + Solver MILP en Python) - COMPLETADO**  
  - **Feature Engineering:** 15 variables supervisadas (lags 1, 7, 14, 28; rolling stats 7 y 30d; feriados y quincenas).
  - **LightGBM Regressor Entrenado:** Modelo entrenado con 2 años (2013-2014) y evaluado sobre 2015. Logró un **WMAPE de 11.68%**, RMSE de 7.15 y MAE de 5.51.
  - **Serialización del Modelo:** Exportado a `backend/app/ml/models/lgbm_demand_model.joblib`.
  - **Integración con API:** Inferencia multi-horizonte en `backend/app/core/forecast.py` ahora corre 100% sobre LightGBM.
  - **Persistencia Experimental:** Corrida EXP-01 registrada en la tabla `backtest_experiments` de PostgreSQL en Fedora y documentada en `experiments/EXPERIMENT_LOG.md`.
* [x] **Hito 3: BFF y Dashboard Web Comercial (Next.js + Tailwind) - COMPLETADO**  
  - Aplicación comercial inspirada en diseño SaaS de alta gama (tarjetas cápsula, tarjeta oscura de contraste, widgets circulares y selectores píldora).
  - Componentes construidos: `Sidebar`, `TopBar`, `KpiCards`, `DemandChart` (Recharts con barras redondeadas), `CalendarEfficiencyWidget` y `PurchaseOrdersTable` interactiva para aprobación.
  - Compilación de producción en Next.js 14 completada al 100% sin errores de TypeScript.
* [ ] **Hito 4: Módulo de Backtesting Integral y Resultados Finales**  
  Simular los 5 años completos comparando la política tradicional vs. el modelo propuesto para extraer las tablas y gráficos finales del documento de tesis.
