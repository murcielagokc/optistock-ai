# Especificación de Arquitectura y Requerimientos del Prototipo
**Proyecto de Tesis:** Modelo predictivo de aprovisionamiento autónomo basado en Machine Learning y restricciones presupuestales para mitigar el quiebre de stock en el comercio minorista.  
**Institución:** Universidad Nacional Mayor de San Marcos (UNMSM) — Ingeniería de Sistemas  
**Versión:** 1.0  

---

## 1. Propósito y Alcance del Sistema

El presente documento define la arquitectura de software, los requerimientos funcionales y no funcionales, el modelo de datos y la estrategia de evolución para el desarrollo del prototipo funcional de **Aprovisionamiento Autónomo**. 

El sistema integra pronósticos de demanda basados en *Machine Learning* (ML) con un motor de optimización matemática bajo restricciones presupuestales y operativas, automatizando la generación de órdenes de compra (OC) para reducir la tasa de quiebre de stock (*stockout rate*) en entornos de comercio minorista (*retail*).

---

## 2. Especificación de Requerimientos

### 2.1 Requerimientos Funcionales (RF)

| Código | Nombre | Descripción | Prioridad |
| :--- | :--- | :--- | :--- |
| **RF-01** | **Ingesta y preprocesamiento de datos** | El sistema debe permitir la carga de históricos de ventas diarias/semanales por SKU, inventario actual, costos unitarios, precios de venta y tiempos de entrega (*lead time*) mediante archivos CSV/Excel o API. Debe detectar y marcar días con quiebre de stock para evitar sesgos en el entrenamiento. | Alta |
| **RF-02** | **Pronóstico de demanda con ML** | El motor analítico debe predecir la demanda esperada ($\hat{d}_{i,t}$) y su desviación estándar ($\hat{\sigma}_{i,t}$) por SKU para el horizonte de cobertura ($L_i + R$). | Alta |
| **RF-03** | **Cálculo dinámico de stock de seguridad** | El sistema debe calcular el stock de seguridad ($SS_i$) y el punto de reorden ($ROP_i$) considerando la variabilidad de la demanda y del *lead time* del proveedor según el nivel de servicio objetivo. | Alta |
| **RF-04** | **Optimización bajo restricción presupuestal** | El solver matemático debe determinar las cantidades óptimas a pedir ($q_i \in \mathbb{Z}_{\ge 0}$) maximizando la reducción esperada de quiebre de stock (o margen protegido), sujeto al presupuesto disponible ($B$), lotes mínimos de compra ($MOQ_i$) y capacidad de almacenamiento. | Alta |
| **RF-05** | **Generación autónoma de órdenes de compra** | El sistema debe generar órdenes de compra agrupadas por proveedor en estado `PENDIENTE_APROBACION` (modo *human-in-the-loop*) o `EMITIDA` (modo autónomo según umbral de confianza). | Alta |
| **RF-06** | **Módulo de simulación y *Backtesting*** | El sistema debe permitir ejecutar simulaciones históricas comparando una política tradicional (ej. punto de reorden estático o reposición manual) contra el modelo autónomo sobre el mismo periodo y presupuesto. | Media |
| **RF-07** | **Panel de monitoreo y explicabilidad** | La interfaz web debe mostrar KPIs clave (tasa de quiebre, nivel de servicio, ejecución presupuestal, rotación) y la razón de cada decisión de compra (ej. recortado por límite presupuestal). | Media |

### 2.2 Requerimientos No Funcionales (RNF)

| Código | Categoría | Descripción | Criterio de Aceptación |
| :--- | :--- | :--- | :--- |
| **RNF-01** | **Seguridad y Control de Acceso** | Autenticación gestionada exclusivamente del lado del servidor con cookies `HttpOnly` y aislamiento multi-tenant mediante *Row-Level Security* (RLS) en base de datos. | 0% de exposición de llaves de servicio en el cliente; aislamiento estricto entre organizaciones. |
| **RNF-02** | **Protección de Datos Sensibles** | Los costos unitarios de proveedores y márgenes comerciales deben almacenarse cifrados en reposo y transmitirse sobre TLS 1.3. | Cifrado AES-256 / `pgcrypto` activo en columnas sensibles. |
| **RNF-03** | **Seguridad de APIs y Comunicación Interna** | Implementación de *rate limiting* en endpoints públicos/autenticados y firma criptográfica **HMAC-SHA256** en la comunicación entre el BFF y el microservicio de ML. | Rechazo automático de peticiones sin firma válida o que excedan el umbral de tasa. |
| **RNF-04** | **Trazabilidad y Reproducibilidad** | Cada ejecución de aprovisionamiento debe registrar la versión del modelo ML, semilla aleatoria, parámetros de entrada y estado del solver. | Auditoría completa reconstruible para el 100% de las órdenes generadas. |
| **RNF-05** | **Rendimiento del Motor de Optimización** | El ciclo completo de inferencia y resolución matemática para un catálogo piloto de hasta 1,000 SKUs debe completarse en tiempos operativos. | Tiempo de ejecución total $< 30\text{ segundos}$ por corrida. |
| **RNF-06** | **Desacoplamiento Arquitectónico** | Separación estricta entre la capa de presentación/BFF (TypeScript) y el motor científico/matemático (Python). | Despliegue independiente mediante contenedores Docker. |

---

## 3. Estrategia Evolutiva: Del Prototipo Rápido a la Arquitectura Objetivo

Para mitigar riesgos técnicos durante el desarrollo de la tesis, se plantea una construcción incremental en dos fases bajo un stack de costo cero o bajo (*free-tier* académico/cloud):

| Componente | Fase 1: Prototipo Funcional (MVP de Validación) | Fase 2: Arquitectura Objetivo (Sistema de Tesis Completo) |
| :--- | :--- | :--- |
| **Frontend & BFF** | Next.js (App Router) con Server Actions básicas y gráficos en Recharts. | Next.js con capa **BFF (Backend-for-Frontend)** dedicada, validación de esquemas con **Zod**, gestión de sesiones server-side y *rate limiting*. |
| **Base de Datos** | PostgreSQL (Supabase) con esquema relacional básico. | PostgreSQL con **RLS estricto**, tabla de perfiles desacoplada del proveedor Auth, índices compuestos para series temporales y cifrado de costos. |
| **Motor ML y Optimización** | Script FastAPI con modelo base (`LightGBM`) y optimización heurística o `SciPy`. | Microservicio **FastAPI en Docker** con pipeline modular: *Feature Engineering* $\rightarrow$ Ensamble/Pronóstico (`LightGBM` / `Prophet`) $\rightarrow$ Solver MILP (**Google OR-Tools** / **PuLP**). |
| **Orquestación** | Ejecución manual desde interfaz web mediante petición HTTP síncrona. | Ejecución programada (*Cron Job*) + disparo bajo demanda con procesamiento asíncrono, webhooks firmados con **HMAC-SHA256** y reintentos idempotentes. |
| **Observabilidad** | Logs en consola estándar. | Registro estructurado de corridas (`procurement_runs`), métricas de error de pronóstico ($WMAPE$, $RMSE$) y trazabilidad de restricciones activas. |

---

## 4. Diseño de la Arquitectura Objetivo (4 Capas)

La arquitectura sigue un patrón desacoplado orientado a servicios, separando el plano transaccional web del plano de cómputo científico.

```text
+-----------------------------------------------------------------------+
| 1. CAPA DE PRESENTACIÓN (Cliente Web - Next.js / React / Tailwind)    |
|    - Dashboard de KPIs (Quiebre de stock, Presupuesto, Nivel Servicio)|
|    - Gestión de Catálogo, Presupuestos y Revisión de Órdenes (OC)     |
|    - Módulo de Simulación / Backtesting                               |
+-----------------------------------+-----------------------------------+
                                    | HTTPS (Cookies HttpOnly / TLS)
                                    v
+-----------------------------------------------------------------------+
| 2. CAPA BFF & SEGURIDAD (Next.js Route Handlers / API Gateway)        |
|    - Autenticación Server-Side & Control de Roles (RBAC)              |
|    - Rate Limiting & Validación estricta de payloads (Zod)            |
|    - Gestión de Secretos y Firma HMAC-SHA256 para servicios internos  |
+-------------------+-----------------------------------+---------------+
                    | SQL + RLS                         | REST + HMAC
                    v                                   v
+-----------------------------------+   +-------------------------------+
| 3. CAPA DE DATOS (PostgreSQL)     |   | 4. MOTOR ANALÍTICO (Python)   |
|    - Datos Maestros (SKUs, Prov.) |   |    FastAPI + Docker           |
|    - Historial de Ventas          |<--|    a) Feature Engineering     |
|    - Presupuestos y Reglas        |   |    b) Predicción ML (LightGBM)|
|    - Órdenes de Compra & Auditoría|   |    c) Optimización (OR-Tools) |
|    - Columnas Sensibles Cifradas  |   |       [MILP bajo Presupuesto] |
+-----------------------------------+   +-------------------------------+
```

### 4.1 Flujo Secuencial del Ciclo de Aprovisionamiento Autónomo
1. **Inicialización:** Un disparador programado (ej. cierre diario a las 23:00) o un planificador desde el dashboard invoca el endpoint `/api/procurement/run` en el BFF indicando el `budget_id`.
2. **Validación y Firma:** El BFF verifica permisos RBAC, valida que el presupuesto esté activo, genera un `run_id` en estado `PROCESSING` y envía la solicitud firmada con `HMAC-SHA256` al microservicio FastAPI.
3. **Extracción y Limpieza:** El motor en Python recupera el historial de ventas, niveles de inventario actual, inventario en tránsito y restricciones de proveedor (MOQ, *lead time*).
4. **Inferencia de Demanda (ML):** Se generan variables temporales (rezagos, medias móviles, estacionalidad semanal/mensual) y el modelo predice la demanda esperada durante el horizonte de riesgo.
5. **Optimización Matemática (MILP):** El solver resuelve el modelo de Programación Lineal Entera Mixta asignando el presupuesto disponible $B$ entre los SKUs candidatos para minimizar la pérdida esperada por desabastecimiento.
6. **Persistencia y Explicabilidad:** El motor guarda las cantidades recomendadas, el presupuesto consumido y la restricción dominante por producto (`OPTIMAL`, `BUDGET_CAPPED`, `MOQ_ADJUSTED`), actualizando el estado de la corrida a `COMPLETED`.

---

## 5. Modelo Conceptual de Base de Datos

Para garantizar integridad referencial, seguridad multi-tenant y trazabilidad experimental para la tesis, el esquema se estructura en las siguientes entidades:

* **`organizations`**: Identificador del comercio minorista y configuración global (nivel de servicio objetivo, modo autónomo/semi-autónomo).
* **`user_profiles`**: Tabla desacoplada del sistema de autenticación que almacena `user_id`, `organization_id` y `role` (`ADMIN`, `PLANNER`, `AUDITOR`).
* **`suppliers`**: Datos de proveedores, tiempos de entrega promedio (`lead_time_days`) y variabilidad de entrega.
* **`products`**: Catálogo de SKUs (`sku`, `name`, `category`, `unit_cost_enc` [cifrado], `selling_price`, `current_stock`, `in_transit_stock`, `moq`, `max_storage_qty`, `supplier_id`).
* **`sales_history`**: Serie temporal (`product_id`, `sale_date`, `quantity_sold`, `closing_stock`, `is_stockout`). El campo `is_stockout` permite imputar demanda censurada durante el entrenamiento.
* **`budgets`**: Control financiero por periodo (`period_start`, `period_end`, `total_budget`, `committed_budget`, `status`).
* **`procurement_runs`**: Bitácora técnica de ejecuciones (`budget_id`, `triggered_by`, `model_version`, `solver_status`, `total_recommended_cost`, `execution_time_ms`, `metrics_json`).
* **`purchase_orders` & `purchase_order_items`**: Cabecera y detalle de órdenes generadas (`run_id`, `supplier_id`, `status`, `predicted_demand`, `safety_stock`, `recommended_qty`, `approved_qty`, `binding_constraint`).

---

## 6. Formulación Base del Núcleo de Optimización

Para conectar la salida del modelo de Machine Learning con la toma de decisiones autónoma, el motor matemático resuelve el siguiente problema en cada corrida:

* **Conjuntos e Índices:** $i \in \{1, \dots, N\}$ representa cada SKU del catálogo.
* **Parámetros:**
  * $\hat{D}_i$: Demanda acumulada pronosticada por el modelo ML durante el horizonte de cobertura ($L_i + R$).
  * $SS_i$: Stock de seguridad calculado a partir del error de pronóstico.
  * $I_i$: Inventario disponible actual más inventario en tránsito.
  * $c_i$: Costo unitario de adquisición del SKU $i$.
  * $p_i$: Costo de penalización por quiebre de stock (margen perdido + factor de criticidad).
  * $MOQ_i$: Cantidad mínima de orden exigida por el proveedor.
  * $B$: Presupuesto total disponible para el ciclo de compra.
* **Variables de Decisión:**
  * $q_i \in \mathbb{Z}_{\ge 0}$: Unidades enteras a ordenar del SKU $i$.
  * $y_i \in \{0, 1\}$: Variable binaria que indica si se emite pedido para el SKU $i$.
  * $u_i \ge 0$: Unidades esperadas de demanda insatisfecha (quiebre proyectado).

**Función Objetivo (Minimizar el costo esperado por quiebre de stock):**
$$\min \sum_{i=1}^{N} p_i \cdot u_i$$

**Sujeto a:**
1. **Balance de inventario proyectado:** $I_i + q_i + u_i \ge \hat{D}_i + SS_i \quad \forall i$
2. **Restricción presupuestal global:** $\sum_{i=1}^{N} c_i \cdot q_i \le B$
3. **Lote mínimo de compra (MOQ) y activación:** $MOQ_i \cdot y_i \le q_i \le M_i \cdot y_i \quad \forall i$

---

## 7. Plan de Implementación por Hitos

| Hito | Entregable Técnico | Criterio de Validación |
| :--- | :--- | :--- |
| **H1: Infraestructura y Datos** | Esquema PostgreSQL desplegado con políticas RLS, cifrado de costos y carga de dataset histórico retail. | Pruebas de aislamiento entre usuarios y carga exitosa de $\ge 12$ meses de historial. |
| **H2: Pipeline ML + Solver** | Servicio FastAPI con entrenamiento/inferencia (`LightGBM`) y optimizador MILP (`OR-Tools`). | Verificación de que el solver respeta estrictamente $\sum c_i q_i \le B$ y lotes mínimos. |
| **H3: BFF y Dashboard Web** | Aplicación Next.js con autenticación server-side, gestión de presupuestos y bandeja de aprobación de OC. | Flujo completo desde creación de presupuesto hasta emisión de orden de compra. |
| **H4: Validación Experimental** | Ejecución del módulo de *backtesting* comparando política tradicional vs. modelo autónomo. | Obtención de resultados estadísticos (reducción de *stockout rate* y eficiencia presupuestal) para el capítulo de resultados de la tesis. |