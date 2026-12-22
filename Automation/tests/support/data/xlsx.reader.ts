import fs from 'fs';
import zlib from 'zlib';

/**
 * Lector mínimo de .xlsx (zip con entradas sin comprimir o deflate), sin dependencias.
 * - `leerXlsx(ruta)`: filas de la primera hoja como texto sin tratar (uso de APQ-2, exportación).
 * - `leerHojaXlsx(ruta, hoja)`: filas de una hoja por nombre, con espacios recortados y números normalizados
 *   (uso de SCTR-1: hoja "Cotización"; el RUC se lee como texto, sin notación científica).
 */
export function leerXlsx(ruta: string): string[][] {
    const entradas = leerZip(fs.readFileSync(ruta));
    const hoja = entradas.get('xl/worksheets/sheet1.xml');
    if (!hoja) throw new Error(`El archivo ${ruta} no contiene xl/worksheets/sheet1.xml`);
    return leerFilas(hoja, compartidasDe(entradas), (v) => v);
}

export function leerHojaXlsx(ruta: string, nombreHoja: string): string[][] {
    if (!fs.existsSync(ruta)) throw new Error(`Excel inaccesible: no existe el archivo ${ruta}`);
    const entradas = leerZip(fs.readFileSync(ruta));
    const destino = rutaDeHoja(entradas, nombreHoja);
    if (!destino) throw new Error(`El Excel ${ruta} no contiene la hoja requerida "${nombreHoja}"`);
    const hoja = entradas.get(destino);
    if (!hoja) throw new Error(`El Excel ${ruta} no contiene ${destino}`);
    return leerFilas(hoja, compartidasDe(entradas), normalizarValor);
}

/**
 * Celdas de una hoja pintadas de naranja (relleno sólido), como conjunto de referencias "AB17".
 * Naranja = RGB con matiz entre 10° y 40° y algo de saturación (cubre FCE5D5, F8CBAD, ED7D31, FFA500…) o el tema accent2.
 */
export function celdasNaranjas(ruta: string, nombreHoja: string): Set<string> {
    const entradas = leerZip(fs.readFileSync(ruta));
    const destino = rutaDeHoja(entradas, nombreHoja);
    const hoja = destino ? entradas.get(destino) : undefined;
    if (!hoja) throw new Error(`El Excel ${ruta} no contiene la hoja "${nombreHoja}"`);
    const estilos = entradas.get('xl/styles.xml') ?? '';
    const rellenos = [...(/<fills\b[^>]*>([\s\S]*?)<\/fills>/.exec(estilos)?.[1] ?? '').matchAll(/<fill>([\s\S]*?)<\/fill>/g)].map((m) => esNaranja(m[1]));
    const xfs = [...(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(estilos)?.[1] ?? '').matchAll(/<xf\b([^>]*?)(?:\/>|>[\s\S]*?<\/xf>)/g)]
        .map((m) => rellenos[Number(/\bfillId="(\d+)"/.exec(m[1])?.[1] ?? 0)] ?? false);
    const resultado = new Set<string>();
    for (const c of hoja.matchAll(/<c\b([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g)) {
        const ref = /\br="([A-Z]+\d+)"/.exec(c[1])?.[1];
        const estilo = /\bs="(\d+)"/.exec(c[1])?.[1];
        if (ref && estilo && xfs[Number(estilo)]) resultado.add(ref);
    }
    return resultado;
}

/**
 * Color de relleno sólido de cada celda de una hoja: referencia "AB17" → RGB en mayúsculas sin alfa ("D9E2F3").
 * Solo colores RGB explícitos (los de la hoja Grilla de SCTR-General); las celdas sin relleno no aparecen.
 */
export function coloresCeldas(ruta: string, nombreHoja: string): Map<string, string> {
    const entradas = leerZip(fs.readFileSync(ruta));
    const destino = rutaDeHoja(entradas, nombreHoja);
    const hoja = destino ? entradas.get(destino) : undefined;
    if (!hoja) throw new Error(`El Excel ${ruta} no contiene la hoja "${nombreHoja}"`);
    const estilos = entradas.get('xl/styles.xml') ?? '';
    const rellenos = [...(/<fills\b[^>]*>([\s\S]*?)<\/fills>/.exec(estilos)?.[1] ?? '').matchAll(/<fill\b[^>]*?(?:\/>|>([\s\S]*?)<\/fill>)/g)]
        .map((m) => (/patternType="solid"/.test(m[1] ?? '') ? /<fgColor\b[^>]*\brgb="(?:[0-9A-Fa-f]{2})?([0-9A-Fa-f]{6})"/.exec(m[1])?.[1]?.toUpperCase() : undefined));
    const xfs = [...(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(estilos)?.[1] ?? '').matchAll(/<xf\b([^>]*?)(?:\/>|>[\s\S]*?<\/xf>)/g)]
        .map((m) => rellenos[Number(/\bfillId="(\d+)"/.exec(m[1])?.[1] ?? 0)]);
    const resultado = new Map<string, string>();
    for (const c of hoja.matchAll(/<c\b([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g)) {
        const ref = /\br="([A-Z]+\d+)"/.exec(c[1])?.[1];
        const estilo = /\bs="(\d+)"/.exec(c[1])?.[1];
        const color = estilo ? xfs[Number(estilo)] : undefined;
        if (ref && color) resultado.set(ref, color);
    }
    return resultado;
}

function esNaranja(relleno: string): boolean {
    if (!/patternType="solid"/.test(relleno)) return false;
    if (/<fgColor\b[^>]*\btheme="5"/.test(relleno)) return true;
    const rgb = /<fgColor\b[^>]*\brgb="(?:FF)?([0-9A-Fa-f]{6})"/.exec(relleno)?.[1];
    if (!rgb) return false;
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(rgb.slice(i, i + 2), 16));
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max === min || (max - min) / max < 0.08) return false;
    const matiz = max === r ? 60 * (((g - b) / (max - min)) % 6) : max === g ? 60 * ((b - r) / (max - min) + 2) : 60 * ((r - g) / (max - min) + 4);
    const grados = (matiz + 360) % 360;
    return grados >= 10 && grados <= 40;
}

/** Recorta espacios (Q30) y convierte números guardados como 2.0000000006E10 o 1000.0 a su texto plano. */
export function normalizarValor(valor: string): string {
    const v = (valor ?? '').trim();
    if (/^-?\d+(\.\d+)?[eE][+-]?\d+$/.test(v)) return expandirCientifico(v);
    const decimalCero = /^(-?\d+)\.0+$/.exec(v);
    if (decimalCero) return decimalCero[1];
    return v;
}

function expandirCientifico(v: string): string {
    const [mantisa, exp] = v.toLowerCase().split('e');
    const negativo = mantisa.startsWith('-');
    const [entera, decimales = ''] = mantisa.replace('-', '').split('.');
    const corrimiento = Number(exp);
    const digitos = entera + decimales;
    const posicion = entera.length + corrimiento;
    let texto: string;
    if (posicion >= digitos.length) texto = digitos + '0'.repeat(posicion - digitos.length);
    else if (posicion <= 0) texto = '0.' + '0'.repeat(-posicion) + digitos;
    else texto = `${digitos.slice(0, posicion)}.${digitos.slice(posicion)}`;
    texto = texto.replace(/^0+(?=\d)/, '');
    if (texto.includes('.')) texto = texto.replace(/\.?0+$/, '');
    return (negativo ? '-' : '') + texto;
}

function compartidasDe(entradas: Map<string, string>): string[] {
    return [...(entradas.get('xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textoDe(m[1]));
}

function rutaDeHoja(entradas: Map<string, string>, nombreHoja: string): string | undefined {
    const libro = entradas.get('xl/workbook.xml') ?? '';
    const rels = entradas.get('xl/_rels/workbook.xml.rels') ?? '';
    const buscado = nombreHoja.normalize('NFC').trim().toLowerCase();
    for (const hoja of libro.matchAll(/<sheet\b([^>]*)\/?>/g)) {
        const nombre = decodificar(/\bname="([^"]*)"/.exec(hoja[1])?.[1] ?? '').normalize('NFC').trim().toLowerCase();
        if (nombre !== buscado) continue;
        const id = /\br:id="([^"]*)"/.exec(hoja[1])?.[1];
        const rel = [...rels.matchAll(/<Relationship\b([^>]*)\/?>/g)].find((r) => r[1].includes(`Id="${id}"`));
        const destino = /\bTarget="([^"]*)"/.exec(rel?.[1] ?? '')?.[1];
        if (!destino) return undefined;
        return destino.startsWith('/') ? destino.slice(1) : `xl/${destino}`;
    }
    return undefined;
}

function leerFilas(hoja: string, compartidas: string[], tratar: (v: string) => string): string[][] {
    const filas: string[][] = [];
    for (const fila of hoja.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b([^>]*)\/>/g)) {
        const atributosFila = fila[1] ?? fila[3] ?? '';
        const numero = Number(/\br="(\d+)"/.exec(atributosFila)?.[1] ?? filas.length + 1);
        const celdas: string[] = [];
        for (const c of (fila[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
            const atributos = c[1];
            const contenido = c[2] ?? '';
            const ref = /\br="([A-Z]+)\d+"/.exec(atributos)?.[1] ?? '';
            const indice = ref ? indiceColumna(ref) : celdas.length;
            const tipo = /\bt="(\w+)"/.exec(atributos)?.[1];
            const v = /<v>([\s\S]*?)<\/v>/.exec(contenido)?.[1] ?? '';
            const bruto = tipo === 'inlineStr' ? textoDe(contenido) : tipo === 's' ? compartidas[Number(v)] ?? '' : decodificar(v);
            celdas[indice] = tratar(bruto);
        }
        while (filas.length < numero - 1) filas.push([]);
        filas[numero - 1] = Array.from(celdas, (x) => x ?? '');
    }
    return filas;
}

function leerZip(buf: Buffer): Map<string, string> {
    let eocd = buf.length - 22;
    while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
    if (eocd < 0) throw new Error('No es un archivo zip/xlsx válido');
    const total = buf.readUInt16LE(eocd + 10);
    let p = buf.readUInt32LE(eocd + 16);
    const salida = new Map<string, string>();
    for (let i = 0; i < total; i++) {
        const metodo = buf.readUInt16LE(p + 10);
        const tamComprimido = buf.readUInt32LE(p + 20);
        const largoNombre = buf.readUInt16LE(p + 28);
        const largoExtra = buf.readUInt16LE(p + 30);
        const largoComentario = buf.readUInt16LE(p + 32);
        const offsetLocal = buf.readUInt32LE(p + 42);
        const nombre = buf.toString('utf8', p + 46, p + 46 + largoNombre);
        const inicio = offsetLocal + 30 + buf.readUInt16LE(offsetLocal + 26) + buf.readUInt16LE(offsetLocal + 28);
        const datos = buf.subarray(inicio, inicio + tamComprimido);
        const plano = metodo === 0 ? datos : zlib.inflateRawSync(datos);
        salida.set(nombre, plano.toString('utf8'));
        p += 46 + largoNombre + largoExtra + largoComentario;
    }
    return salida;
}

function textoDe(xml: string): string {
    return decodificar([...xml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));
}

function decodificar(s: string): string {
    return s
        .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
        .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

function indiceColumna(letras: string): number {
    return [...letras].reduce((n, l) => n * 26 + (l.charCodeAt(0) - 64), 0) - 1;
}
