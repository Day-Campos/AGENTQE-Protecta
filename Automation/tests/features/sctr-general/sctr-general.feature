# language: es
# SCTR General: ejecuta testcases/SCTR-General.xlsx (hoja "Cotización") reutilizando el flujo de cotización de SCTR-1.
# Usuario por fila (SCTR_USER_<USUARIO> en .env.qa), Genera Cotizacion = NO para casos de validación (nunca pulsa "Generar")
# y escribe "Nro Cotizacion" en el Excel. Crea cotizaciones reales: solo corre con `npm run test:sctr-general`.
# Filtros opcionales: SCTR_GENERAL_NROS, SCTR_GENERAL_USUARIO, SCTR_GENERAL_REEJECUTAR=1.
@sctr-general @SCTR-GENERAL @web @retries:0 @timeout:10800000 @mode:default
Característica: SCTR General - Cotización desde Excel
  Como QA
  Quiero ejecutar todos los casos del Excel SCTR-General con sus usuarios
  Para obtener los números de cotización que se usarán en las emisiones

  Escenario: Ejecutar los casos de la hoja Cotización de SCTR-General
    Dado el Excel SCTR-General con los casos cargados
    Cuando se ejecutan los casos de la hoja Cotización de SCTR-General
    Entonces ninguna sesión de usuario falló al autenticarse
    Y los casos que generan cotización terminan con éxito y su número queda en el Excel
    Y los casos de validación registraron el mensaje de la aplicación
