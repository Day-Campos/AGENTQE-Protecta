import fs from 'fs';
import zlib from 'zlib';

/**
 * Editor mínimo de .xlsx: cambia el texto de celdas puntuales de una hoja (por nombre) y conserva todo lo demás
 * (estilos, combinadas, listas desplegables, otras hojas). Sin dependencias. Las celdas se escriben como texto en línea.
 * Uso de SCTR-General: escribir "Nro Cotizacion" en el Excel tras crear cada cotización.
 */
export type CeldaPorEscribir = { fila: number; columna: number; valor: string }; // fila 1-based, columna 0-based

export function escribirCeldasXlsx(ruta: string, nombreHoja: string, celdas: CeldaPorEscribir[]): void {
    if (!celdas.length) return;
    const entradas = leerZipBinario(fs.readFileSync(ruta));
    const destino = rutaDeHoja(entradas, nombreHoja);
    if (!destino || !entradas.has(destino)) throw new Error(`El Excel ${ruta} no contiene la hoja "${nombreHoja}"`);
    let xml = entradas.get(destino)!.toString('utf8');
    for (const c of celdas) xml = escribirCelda(xml, c);
    entradas.set(destino, Buffer.from(xml, 'utf8'));
    // Se escribe a un temporal y se renombra: si algo falla, el Excel original no se corrompe.
    const temporal = `${ruta}.tmp`;
    fs.writeFileSync(temporal, zip([...entradas.entries()]));
    fs.renameSync(temporal, ruta);
}

export function nombreColumna(indice: number): string {
    let n = indice + 1;
    let s = '';
    while (n > 0) {
        const r = (n - 1) % 26;
        s = String.fromCharCode(65 + r) + s;
        n = Math.floor((n - 1) / 26);
    }
    return s;
}

function indiceColumna(letras: string): number {
    return [...letras].reduce((n, l) => n * 26 + (l.charCodeAt(0) - 64), 0) - 1;
}

function escribirCelda(xml: string, { fila, columna, valor }: CeldaPorEscribir): string {
    const ref = `${nombreColumna(columna)}${fila}`;
    const texto = valor.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const filaRe = new RegExp(`<row\\b([^>]*\\br="${fila}"[^>]*?)(?:/>|>([\\s\\S]*?)</row>)`);
    const m = filaRe.exec(xml);
    const celdaNueva = (estilo: string) => `<c r="${ref}"${estilo} t="inlineStr"><is><t xml:space="preserve">${texto}</t></is></c>`;
    if (!m) {
        // La fila no existe: se inserta en orden entre las filas existentes
        const nueva = `<row r="${fila}">${celdaNueva('')}</row>`;
        const siguiente = [...xml.matchAll(/<row\b[^>]*\br="(\d+)"/g)].find((x) => Number(x[1]) > fila);
        if (siguiente) return xml.replace(new RegExp(`<row\\b[^>]*\\br="${siguiente[1]}"`), (s) => nueva + s);
        return xml.replace('</sheetData>', `${nueva}</sheetData>`);
    }
    const atributos = m[1];
    const contenido = m[2] ?? '';
    const celdas = [...contenido.matchAll(/<c\b([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g)];
    const existente = celdas.find((c) => new RegExp(`\\br="${ref}"`).test(c[1]));
    let nuevoContenido: string;
    if (existente) {
        const estilo = /\bs="(\d+)"/.exec(existente[1])?.[1];
        nuevoContenido = contenido.replace(existente[0], celdaNueva(estilo ? ` s="${estilo}"` : ''));
    } else {
        const posterior = celdas.find((c) => indiceColumna(/\br="([A-Z]+)\d+"/.exec(c[1])?.[1] ?? 'A') > columna);
        const celda = celdaNueva('');
        nuevoContenido = posterior ? contenido.replace(posterior[0], celda + posterior[0]) : contenido + celda;
    }
    return xml.replace(m[0], `<row ${atributos.trim()}>${nuevoContenido}</row>`);
}

function rutaDeHoja(entradas: Map<string, Buffer>, nombreHoja: string): string | undefined {
    const libro = entradas.get('xl/workbook.xml')?.toString('utf8') ?? '';
    const rels = entradas.get('xl/_rels/workbook.xml.rels')?.toString('utf8') ?? '';
    const buscado = nombreHoja.normalize('NFC').trim().toLowerCase();
    for (const hoja of libro.matchAll(/<sheet\b([^>]*)\/?>/g)) {
        const nombre = (/\bname="([^"]*)"/.exec(hoja[1])?.[1] ?? '').normalize('NFC').trim().toLowerCase();
        if (nombre !== buscado) continue;
        const id = /\br:id="([^"]*)"/.exec(hoja[1])?.[1];
        const rel = [...rels.matchAll(/<Relationship\b([^>]*)\/?>/g)].find((r) => r[1].includes(`Id="${id}"`));
        const destino = /\bTarget="([^"]*)"/.exec(rel?.[1] ?? '')?.[1];
        if (!destino) return undefined;
        return destino.startsWith('/') ? destino.slice(1) : `xl/${destino}`;
    }
    return undefined;
}

function leerZipBinario(buf: Buffer): Map<string, Buffer> {
    let eocd = buf.length - 22;
    while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
    if (eocd < 0) throw new Error('No es un archivo zip/xlsx válido');
    const total = buf.readUInt16LE(eocd + 10);
    let p = buf.readUInt32LE(eocd + 16);
    const salida = new Map<string, Buffer>();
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
        if (!nombre.endsWith('/')) salida.set(nombre, metodo === 0 ? Buffer.from(datos) : zlib.inflateRawSync(datos));
        p += 46 + largoNombre + largoExtra + largoComentario;
    }
    return salida;
}

const TABLA_CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
    }
    return t;
})();

function crc32(buf: Buffer): number {
    let c = 0xffffffff;
    for (const b of buf) c = TABLA_CRC[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

function zip(archivos: Array<[string, Buffer]>): Buffer {
    const locales: Buffer[] = [];
    const centrales: Buffer[] = [];
    let offset = 0;
    for (const [nombre, datos] of archivos) {
        const nombreBuf = Buffer.from(nombre, 'utf8');
        const comprimido = zlib.deflateRawSync(datos);
        const crc = crc32(datos);
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(0x0800, 6);
        local.writeUInt16LE(8, 8);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(comprimido.length, 18);
        local.writeUInt32LE(datos.length, 22);
        local.writeUInt16LE(nombreBuf.length, 26);
        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(20, 4);
        central.writeUInt16LE(20, 6);
        central.writeUInt16LE(0x0800, 8);
        central.writeUInt16LE(8, 10);
        central.writeUInt32LE(crc, 16);
        central.writeUInt32LE(comprimido.length, 20);
        central.writeUInt32LE(datos.length, 24);
        central.writeUInt16LE(nombreBuf.length, 28);
        central.writeUInt32LE(offset, 42);
        locales.push(local, nombreBuf, comprimido);
        centrales.push(central, nombreBuf);
        offset += local.length + nombreBuf.length + comprimido.length;
    }
    const directorio = Buffer.concat(centrales);
    const fin = Buffer.alloc(22);
    fin.writeUInt32LE(0x06054b50, 0);
    fin.writeUInt16LE(archivos.length, 8);
    fin.writeUInt16LE(archivos.length, 10);
    fin.writeUInt32LE(directorio.length, 12);
    fin.writeUInt32LE(offset, 16);
    return Buffer.concat([...locales, directorio, fin]);
}
