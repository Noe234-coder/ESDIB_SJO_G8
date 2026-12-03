# Diseño de Base de Datos — Sa Festa

Esta carpeta recoge la documentación completa del diseño de la base de datos del proyecto **Sa Festa**, elaborada para el módulo de **Gestión de Bases de Datos (1.º ASIX · SJO)** antes de su implementación en **MongoDB**.

## Archivos

* [`Diseno_BD_SaFesta_GBD_SJO.docx`](./Diseno_BD_SaFesta_GBD_SJO.docx): plantilla oficial de GBD cumplimentada (Modelo E-R, dominios con terminología estándar de SJO, llaves candidato/primaria/alternativas, conversión paso a paso 2.1/2.2/2.3, integridad referencial de las 8 FK, comprobación de 3FN, Modelo Físico y datos reales de ejemplo).
* [`diagramas/01_modelo_er_completo.png`](./diagramas/01_modelo_er_completo.png): Modelo Entidad-Relación (6 entidades).
* [`diagramas/07_modelo_fisico.png`](./diagramas/07_modelo_fisico.png): Modelo Físico relacional (9 tablas en 3FN).

## Transición a MongoDB

A partir de las 6 entidades validadas (`Fiestas`, `Tipos`, `Municipios`, `Ubicaciones`, `Ediciones`, `Usuarios`), la implementación en **MongoDB** se organiza en **4 colecciones**:

1. **`fiestas`**: documento principal con sus metadatos, fotografía verificada, array de `ediciones` embebidas y referencias a `tipos` y `ubicaciones`.
2. **`tipos`**: catálogo de las 6 categorías de fiestas (`slug`, `nombre`, `descripcion`).
3. **`municipios`**: municipios de Mallorca con sus `ubicaciones` (coordenadas `latitud`, `longitud` y `precision`).
4. **`usuarios`**: cuentas de usuario (`email` único, `nombre` opcional, `contrasena_hash`) con array de `fiestas_guardadas`.
