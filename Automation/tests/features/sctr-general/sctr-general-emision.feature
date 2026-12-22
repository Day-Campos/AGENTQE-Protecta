# language: es
# SCTR General - Emisión: ejecuta testcases/SCTR-General.xlsx (hoja "Emisión") sobre las cotizaciones ya creadas por la hoja Cotización.
# Por fila: Tipo Renovación → trama (TRAMA 1) → facturación (anticipada | REGULA MES VENCIDO + acumulada/mixta) → PROCESAR → forma de pago
# (Crédito/Directo, Cash, Transferencia o ninguna). Escribe Nro Poliza Salud/Pension en el Excel. Emite pólizas reales:
# solo corre con `npm run test:sctr-general:emision`. Filtros: SCTR_GENERAL_NROS, SCTR_GENERAL_USUARIO, SCTR_EMISION_REEJECUTAR=1, SCTR_EMISION_TRAMA.
@sctr-general @SCTR-GENERAL-EMISION @web @retries:0 @timeout:21600000 @mode:default
Característica: SCTR General - Emisión desde Excel
  Como QA
  Quiero ejecutar todos los casos de la hoja Emisión del Excel SCTR-General
  Para emitir las pólizas de las cotizaciones y registrar sus números de póliza

  Escenario: Ejecutar los casos de la hoja Emisión de SCTR-General
    Dado el Excel SCTR-General con las cotizaciones listas para emitir
    Cuando se ejecutan los casos de la hoja Emisión de SCTR-General
    Entonces ninguna sesión de usuario falló al autenticarse en la emisión
    Y los casos de emisión terminan como indica su resultado esperado
    Y las pólizas emitidas quedan registradas en el Excel
