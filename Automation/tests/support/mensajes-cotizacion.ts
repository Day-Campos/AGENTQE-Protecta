/**
 * Reconocimiento de los mensajes finales de la cotización. La redacción cambia entre ambientes (tildes, "N°"/"Nº"/"Nro.",
 * "ha sido"/"a sido", "derivada a técnica"/"a la área técnica"), por eso no se compara el texto literal sino su sentido.
 *
 * Mensaje de CP-021 (Trabajos en Mina, derivada a técnica):
 *   "Se ha generado correctamente la cotización N° 335606, sin embargo a sido derivada a técnica por el cual,
 *    para emitir debe esperar la aprobación de la EPS y de PROTECTA."
 */
const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** El mensaje indica que la cotización fue derivada a técnica / queda pendiente de aprobación (EPS y PROTECTA). */
export function esDerivadaATecnica(texto: string): boolean {
    const t = normalizar(texto);
    return /deriv\w*\s+(?:a|al|a la|hacia)\s+(?:el\s+|la\s+)?(?:area\s+)?(?:tecnic|tecnica)/.test(t)
        || /pendiente\s+de\s+aprobacion[\s\S]*tecnic/.test(t)
        || /(?:esperar|espere)\s+(?:la\s+)?aprobacion[\s\S]*(?:eps|protecta)/.test(t)
        || /aprobacion\s+de\s+la\s+eps/.test(t);
}

/** Número de la cotización creada en el mensaje ("cotización N° 335606", "Nº", "Nro.", "N°:"…). */
export function numeroDeCotizacion(texto: string): string | undefined {
    return /cotizacion\s*(?:n(?:ro|um|umero)?\.?\s*[°º]?\s*:?\s*)?(\d{4,})/.exec(normalizar(texto))?.[1];
}
