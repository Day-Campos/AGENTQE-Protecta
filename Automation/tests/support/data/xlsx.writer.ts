import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

/**
 * Escritor mínimo de .xlsx (sin dependencias) para crear Excel de prueba dentro del framework.
 * Todas las celdas se escriben como texto (inlineStr): así un RUC no se convierte en número
 * ni en notación científica. Celdas combinadas opcionales (p. ej. "N4:O4").
 */
export type HojaXlsx = { nombre: string; filas: string[][]; combinadas?: string[] };

export function escribirXlsx(ruta: string, hojas: HojaXlsx[]): void {
    const archivos: Array<[string, string]> = [
        ['[Content_Types].xml', tiposDeContenido(hojas.length)],
        ['_rels/.rels', RELS_RAIZ],
        ['xl/workbook.xml', libro(hojas)],
        ['xl/_rels/workbook.xml.rels', relsLibro(hojas.length)],
        ...hojas.map((h, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, hoja(h)]),
    ];
    fs.mkdirSync(path.dirname(ruta), { recursive: true });
    fs.writeFileSync(ruta, zip(archivos.map(([n, c]) => [n, Buffer.from(c, 'utf8')])));
}

const RELS_RAIZ =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>';

function tiposDeContenido(n: number): string {
    const hojas = Array.from({ length: n }, (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        hojas + '</Types>';
}

function libro(hojas: HojaXlsx[]): string {
    const lista = hojas.map((h, i) => `<sheet name="${esc(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        `<sheets>${lista}</sheets></workbook>`;
}

function relsLibro(n: number): string {
    const rels = Array.from({ length: n }, (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships>`;
}

function hoja(h: HojaXlsx): string {
    const filas = h.filas.map((fila, i) => {
        const celdas = fila.map((valor, j) => (valor === undefined || valor === null || valor === '')
            ? ''
            : `<c r="${letra(j)}${i + 1}" t="inlineStr"><is><t xml:space="preserve">${esc(String(valor))}</t></is></c>`).join('');
        return `<row r="${i + 1}">${celdas}</row>`;
    }).join('');
    const combinadas = h.combinadas?.length
        ? `<mergeCells count="${h.combinadas.length}">${h.combinadas.map((r) => `<mergeCell ref="${r}"/>`).join('')}</mergeCells>`
        : '';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        `<sheetData>${filas}</sheetData>${combinadas}</worksheet>`;
}

function letra(indice: number): string {
    let n = indice + 1;
    let s = '';
    while (n > 0) {
        const r = (n - 1) % 26;
        s = String.fromCharCode(65 + r) + s;
        n = Math.floor((n - 1) / 26);
    }
    return s;
}

function esc(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ---------- ZIP (deflate) ----------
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
        local.writeUInt16LE(0x0800, 6); // nombres en UTF-8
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
