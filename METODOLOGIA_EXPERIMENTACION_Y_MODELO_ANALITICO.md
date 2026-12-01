# Documento Metodológico: Adquisición de Datos, Enriquecimiento Operativo, Modelo Predictivo-Optimizador y Protocolo Experimental Iterativo

**Proyecto de Tesis:** Modelo predictivo de aprovisionamiento autónomo basado en Machine Learning y restricciones presupuestales para mitigar el quiebre de stock en el comercio minorista.  
**Institución:** Universidad Nacional Mayor de San Marcos (UNMSM) — Facultad de Ingeniería de Sistemas e Informática  
**Autor:** Murcio / Tesista UNMSM  
**Versión:** 1.0  
**Fecha:** Noviembre 2026  

---

## 1. Validación del Planteamiento del Tesista

> [!IMPORTANT]
> **Dictamen Metodológico:** El planteamiento propuesto por el tesista es **completamente acertado y metodológicamente impecable** para una tesis de ingeniería de sistemas e inteligencia artificial.
> 
> En proyectos científicos aplicados, una solución no se valida con una única corrida aislada. El enfoque de **entrenamiento por ventanas históricas (Walk-Forward Validation)**, contrastación contra periodos futuros reales, diagnóstico de fallas, reajuste de parámetros y escalamiento secuencial a nuevos productos/tiendas constituye el estándar de oro (*benchmark*) exigido en sustentaciones de posgrado y pregrado.

El presente documento formaliza dicho planteamiento, detallando el origen de la información, el proceso exhaustivo de transformación de datos, la formulación del algoritmo híbrido (ML + Optimización Matemática) y la bitácora de experimentación paso a paso.

---

## 2. Procedencia y Adquisición de los Datos Base

Para garantizar reproducibilidad científica sin depender de acuerdos de confidencialidad con empresas privadas, se adoptó como base empírica el dataset internacional de referencia:

* **Nombre de la fuente:** *Store Item Demand Forecasting Challenge* (Benchmark Kaggle / Repositorio oficial `skforecast`).
* **Identificador de acceso público:** `https://raw.githubusercontent.com/skforecast/skforecast-datasets/main/data/store_sales.csv`
* **Horizonte temporal empírico:** 5 años completos de observaciones diarias continuas, desde el **1 de enero de 2013** hasta el **31 de diciembre de 2017** (1,826 días).
* **Alcance original:** 10 tiendas minoristas y 50 productos, totalizando **913,000 registros de transacciones diarias**.
* **Unidad de análisis para el piloto:** Se seleccionó la **Tienda 1** como unidad muestral inicial, conformando un histórico cerrado de **91,300 observaciones diarias** para los 50 SKUs.

---

## 3. Proceso de Transformación y Enriquecimiento de Datos

Los datasets públicos de ventas en retail suelen contener únicamente cuatro columnas crudas: `date`, `store`, `item` y `sales`. 

> [!WARNING]
> **El problema del dataset crudo:** Un algoritmo de Machine Learning que solo predice `sales` a partir de `date` y `item` **no puede generar órdenes de compra reales**, porque ignora si hay presupuesto, cuánto cuesta el producto, cuántos días tarda el camión del proveedor en llegar, o si el proveedor exige comprar en múltiplos de cajas.

Por ello, se ejecutó una **ingeniería de datos y enriquecimiento de negocio** (implementada en `data/download_and_enrich_dataset.py`) para transformar la demanda cruda en un entorno logístico verosímil y operativo:

### Comparativa: Dataset Crudo vs. Dataset Enriquecido de la Tesis

| Variable | Dataset Crudo (Kaggle) | Dataset Enriquecido de la Tesis | Justificación Técnica en el Modelo |
| :--- | :--- | :--- | :--- |
| **Identidad del Ítem** | `item: 1, 2, ... 50` (Números abstractos) | `sku`, `name`, `category` (50 productos clasificados en 6 categorías de consumo masivo peruano: Abarrotes, Lácteos, Bebidas, Limpieza, Cuidado Personal, Snacks). | Permite modelar elasticidad cruzada y comportamiento por familia de producto. |
| **Precio y Costo** | Inexistente | `selling_price` (S/. 4.50 a S/. 35.00) y `unit_cost` derivado con márgenes brutos comerciales del retail (20% a 35%). | Indispensable para cuantificar el impacto financiero del quiebre y la función objetivo del solver. |
| **Cadena de Suministro** | Inexistente | `supplier_id`, `lead_time_days` (2 a 5 días) y `lead_time_variance` ($\sigma_L$). | Permite calcular el **Stock de Seguridad dinámico ($SS_i$)** protegiendo el periodo vulnerable de entrega. |
| **Restricciones de Compra** | Inexistente | `moq` ($MOQ_i \in \{6, 12, 24, 48\}$ unidades) y `max_storage_qty` (capacidad de estante). | Restricciones de números enteros (variables binarias $y_i$) en el solver MILP. |
| **Estado del Inventario** | Inexistente | `current_stock`, `closing_stock` e `in_transit_stock`. | Balance de inventario diario: $I_{t} = I_{t-1} + Q_{\text{recibido}} - Venta_t$. |
| **Demanda Censurada** | `sales = 0` (Ambigua) | `is_stockout` (Bandera booleana de quiebre de inventario). | Si el stock llegó a 0, la venta fue 0 no por falta de clientes, sino por desabastecimiento. Evita sesgos en el entrenamiento. |

---

## 4. Aporte Diferenciador: El Sistema de Priorización Dinámica de Compra

Uno de los principales atractivos y aportes metodológicos del modelo es el **Índice de Prioridad de Abastecimiento ($\text{Score}_i$)**.

Cuando el presupuesto de la tienda ($B$) es insuficiente para abastecer todos los productos al 100%, el sistema no toma decisiones arbitrarias ni compra por orden de lista. Asigna a cada producto un puntaje basado en tres dimensiones complementarias:

```text
               (Riesgo de Quiebre Proyectado) x (Margen Comercial Protegido)
  Score_i  =  ───────────────────────────────────────────────────────────────
                            (Costo Unitario de Adquisición)
```

### Componentes del Índice:

1. **Riesgo de Quiebre Proyectado ($\text{Déficit}_i$):**
   $$\text{Déficit}_i = \max\left(0, \; \hat{D}_i^{(L_i + R)} + SS_i - I_i - Q_i^{\text{tránsito}}\right)$$
   * $\hat{D}_i$: Demanda predicha por la IA durante el tiempo de entrega más el periodo de revisión.
   * $SS_i$: Stock de seguridad calculado con la variabilidad del proveedor.
   * $I_i$: Inventario físico actual.
   * *Interpretación:* Si el inventario cubre holgadamente la demanda futura, $\text{Déficit} = 0 \implies \text{Score}_i = 0$ (no gasta ni un sol de presupuesto en ese ítem).

2. **Margen Comercial Protegido ($p_i - c_i$):**
   * Multiplica la urgencia por la ganancia que genera el producto. Perder ventas de un producto de alta rentabilidad es mucho más perjudicial para la tienda que perder ventas de un producto de margen marginal.

3. **Eficiencia del Capital Invertido ($1 / c_i$):**
   * Al dividir entre el costo unitario de adquisición ($c_i$), el puntaje prioriza aquellos productos que **maximizan el retorno protegido por cada sol del presupuesto ejecutado**.

---

## 5. Arquitectura del Modelo Analítico Híbrido

El sistema opera mediante una arquitectura desacoplada de dos fases:

```mermaid
flowchart LR
    A["Historial de Ventas e Inventarios"] --> B["Capa 1: Machine Learning (LightGBM)"]
    B -->|"Demanda Esperada (D_hat) + Incertidumbre (sigma)"| C["Cálculo Dinámico de Stock de Seguridad (SS_i)"]
    C --> D["Capa 2: Optimizador Matemático MILP (OR-Tools)"]
    E["Presupuesto (B) + MOQ + Costos"] --> D
    D --> F["Órdenes de Compra Óptimas con Explicabilidad"]
```

### 5.1 Capa 1: Machine Learning para Pronóstico de Demanda (LightGBM)
No se utiliza una fórmula estática. Se entrena un modelo **LightGBM Regressor** que analiza dos dimensiones de variables (*Feature Engineering*):

* **Variables Individuales (por SKU):**
  * Rezagos temporales: `lag_1`, `lag_7`, `lag_14`, `lag_28` (comportamiento en días clave anteriores).
  * Estadísticas móviles (*Rolling Windows*): media móvil de 7 días (`mean_7d`), media móvil de 30 días (`mean_30d`), desviación estándar móvil (`std_7d`).
  * Atributos de producto: categoría codificada y precio de venta.
* **Variables Colectivas (Entorno Tienda y Calendario):**
  * `day_of_week` (0 a 6): Captura el incremento de demanda de viernes a domingo.
  * `day_of_month` (1 a 31): Captura el "efecto quincena" y fin de mes por cobro de salarios.
  * `month` (1 a 12): Captura la estacionalidad de consumo a lo largo del año.
  * `is_weekend`: Variable indicadora de fin de semana.

### 5.2 Capa 2: Motor de Optimización Matemática (MILP con Google OR-Tools)
Resuelve el problema de asignación presupuestal:

$$\min \sum_{i=1}^{N} \text{Penalización}_i \cdot u_i$$

Sujeto a:
1. **Satisfacción de demanda:** $I_i + q_i + u_i \ge \hat{D}_i + SS_i \quad \forall i$
2. **Restricción Presupuestal Estricta:** $\sum_{i=1}^N c_i \cdot q_i \le B$
3. **Activación de Lotes Mínimos (MOQ):** $MOQ_i \cdot y_i \le q_i \le M_i \cdot y_i, \quad y_i \in \{0, 1\}$
4. **Capacidad de Almacén:** $I_i + q_i \le M_i$

---

## 6. Protocolo Experimental Iterativo: Ciclos de Entrenamiento, Prueba y Ajuste

Tal como plantea el tesista, el proceso de corroboración científica se estructura en **ciclos iterativos incrementales**.

```mermaid
sequenceDiagram
    autonumber
    actor T as Tesista / Investigador
    participant ML as Pipeline de Entrenamiento (IA)
    participant SIM as Simulador / Evaluador (Futuro Ciego)
    participant LOG as Bitácora de Experimentos (DoE)

    Note over ML,SIM: CICLO 1: Línea Base Inicial
    T->>ML: Entrena con Años 2013-2014 (Datos Base)
    ML->>SIM: Predice y Simula Compras en Año 2015
    SIM->>T: Reporta Métricas: WMAPE, Quiebres, Presupuesto
    T->>LOG: Registra Hallazgos: ¿Qué productos fallaron y por qué?
    
    Note over ML,SIM: CICLO 2: Ajuste de Modelo y Features
    T->>ML: Ajusta Hiperparámetros, Agrega Lags y Recalibra Stock Seguridad
    ML->>SIM: Reevalúa sobre Año 2015
    SIM->>T: Verifica Reducción de Error y Menor Tasa de Quiebre
    T->>LOG: Documenta Ganancia del Ajuste (% Mejora)

    Note over ML,SIM: CICLO 3: Generalización al Siguiente Año
    T->>ML: Reentrena incorporando 2015 (Ventana: 2013-2015)
    ML->>SIM: Predice y Simula sobre Año 2016
    SIM->>T: Valida Estabilidad en Nuevo Periodo Temporal
    T->>LOG: Registra Desempeño en 2016

    Note over ML,SIM: CICLO 4: Escalamiento a Otros Productos y Tiendas
    T->>ML: Aplica a Nuevas Familias de Productos y Tiendas 2 a 10
    SIM->>T: Obtiene Robustez y Pruebas Estadísticas
    T->>LOG: Consolida Resultados Finales para la Tesis
```

### Detalle de las Etapas del Protocolo:

### **Etapa 1: Experimento Piloto Base (2013-2014 $\rightarrow$ Test 2015)**
* **Entrenamiento:** Histórico diario de los 50 SKUs durante 2013 y 2014 (730 días de observación).
* **Evaluación ciega (Out-of-sample):** Se ejecuta la predicción y compras automáticas sobre los 365 días de 2015 día a día.
* **Análisis de discrepancias:** Se compara la predicción con lo que realmente ocurrió:
  * ¿En qué productos el modelo pronosticó menos de lo real causando quiebre?
  * ¿En qué productos sobreestimó demanda inmovilizando presupuesto innecesariamente?
* **Documentación:** Registro en la Bitácora Experimental.

### **Etapa 2: Diagnóstico, Ajuste y Reevaluación (Iteración sobre 2015)**
* **Acciones de ajuste:**
  1. Modificación de la ponderación de penalización de productos críticos.
  2. Inclusión de variables adicionales (ej. interacción entre día de pago quincenal y categoría).
  3. Calibración del nivel de servicio objetivo ($Z_\alpha$) en función de la volatilidad del proveedor.
* **Reevaluación:** Se corre nuevamente el año 2015 con los ajustes y se cuantifica la mejora (ej. reducción del error $WMAPE$ de 22% a 15% y reducción de quiebres).

### **Etapa 3: Progresión Temporal Acumulada (Prueba en Año 2016)**
* **Reentrenamiento:** Se amplía la ventana de aprendizaje utilizando ahora **3 años completos (2013, 2014 y 2015)**.
* **Evaluación:** Se predice y simula el aprovisionamiento sobre el **año 2016**.
* **Objetivo:** Verificar que el modelo no esté "sobreajustado" (*overfitted*) al año 2015 y que su capacidad predictiva mejore al tener mayor historial de estacionalidades anuales.

### **Etapa 4: Progresión a 2017 y Transferencia a Nuevas Familias / Tiendas**
* **Cierre temporal:** Entrenamiento con 4 años (2013-2016) evaluado en 2017.
* **Escalamiento horizontal:**
  * Evaluación segmentada: ¿Cómo rinde en productos perecibles/alta rotación (Lácteos) vs. baja rotación (Limpieza/Cuidado Personal)?
  * Evaluación en otras tiendas (Tiendas 2 a 10 del dataset de Kaggle) para demostrar que el algoritmo es transferible a diferentes volúmenes de clientes.

---

## 7. Métricas de Evaluación Oficiales para el Informe de Tesis

Para cada corrida experimental se auditan y grafican cinco métricas clave:

1. **Error Ponderado de Pronóstico ($WMAPE$):**
   $$WMAPE = \frac{\sum_{t} \sum_{i} |y_{i,t} - \hat{y}_{i,t}|}{\sum_{t} \sum_{i} y_{i,t}} \times 100\%$$
   *(Métrica estándar en retail para evitar divisiones entre cero en días sin venta).*

2. **Tasa de Quiebre de Stock (*Stockout Rate* - KPI Principal de la Tesis):**
   $$\text{Stockout Rate} = \frac{\text{Días-Producto con Inventario = 0 y Demanda > 0}}{\text{Total Días-Producto evaluados}} \times 100\%$$

3. **Nivel de Servicio Cumplido (*OTIF / Fill Rate*):**
   $$\text{Fill Rate} = \frac{\sum \text{Unidades efectivamente abastecidas a clientes}}{\sum \text{Unidades totales demandadas}} \times 100\%$$

4. **Eficiencia en la Ejecución Presupuestal:**
   $$\text{Eficiencia Presupuestal} = \frac{\text{Gasto Total Recomendado}}{\text{Presupuesto Asignado } (B)} \times 100\%$$
   *(Garantizando que nunca supere el 100%).*

5. **Explicabilidad de Restricciones Activas:**
   * Distribución porcentual de causas de decisión: `% Óptimo`, `% Ajustado por MOQ`, `% Recortado por Presupuesto`.

---

## 8. Formato Estándar de la Bitácora de Experimentos (DoE Log)

Cada corrida ejecutada quedará registrada en el archivo `experiments/EXPERIMENT_LOG.md` bajo la siguiente estructura auditable:

```markdown
### [Corrida EXP-XX] - Fecha: YYYY-MM-DD
* **Objetivo del experimento:** (Ej. Evaluar impacto de incluir medias móviles de 30 días en productos de abarrotes).
* **Parámetros de entrada:**
  * Ventana de entrenamiento: [Fecha Inicio - Fecha Fin]
  * Ventana de prueba: [Fecha Inicio - Fecha Fin]
  * Presupuesto mensual asignado: S/. XX,XXX
  * Catálogo evaluado: [Grupo de SKUs o Tienda]
* **Resultados cuantitativos:**
  * WMAPE: XX.X% (vs. XX.X% en corrida anterior)
  * Stockout Rate: X.X% (vs. X.X% en política tradicional)
  * Fill Rate: XX.X%
* **Análisis de Desviaciones (Diagnóstico):**
  * ¿Qué falló? (Ej. SKU-0012 quebró 4 días en marzo por retraso no previsto del proveedor).
* **Ajustes propuestos para la siguiente iteración:**
  * (Ej. Elevar el factor de criticidad del SKU-0012 e incrementar el buffer de lead time a 1.5 días).
```

---

## 9. Conclusión del Documento

Este diseño metodológico garantiza que el desarrollo del prototipo y la investigación científica de la tesis avancen de la mano:
1. **Los datos están fundamentados** en un benchmark público reconocido pero enriquecidos con la realidad operativa del retail peruano.
2. **El modelo aporta innovación** mediante el índice de prioridad de compra que cruza la IA con el solver de optimización presupuestal.
3. **La experimentación es iterativa y demostrable**, permitiendo redactar el capítulo de resultados con gráficos comparativos reales de antes y después de cada ajuste.
