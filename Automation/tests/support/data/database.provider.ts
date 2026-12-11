import initSqlJs, { Database } from 'sql.js';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { environment } from '../environment';
import { RegistroFormulario } from './registro.types';

const REGISTROS_SEMILLA: RegistroFormulario[] = [
    { nombre: 'Bruno Salazar', correo: 'bruno.salazar@example.com', pais: 'Chile' },
    { nombre: 'Fiorella Castro', correo: 'fiorella.castro@example.com', pais: 'Perú' },
];

export class DatabaseDataProvider {
    private readonly rutaArchivo = path.resolve(process.cwd(), environment.dbPath);
    private db: Database | null = null;

    private async obtenerConexion(): Promise<Database> {
        if (this.db) {
            return this.db;
        }
        if (!environment.dbPath) {
            throw new Error(`Falta la variable de entorno "DB_PATH" para el ambiente "${environment.nombre}".`);
        }

        const SQL = await initSqlJs();
        const yaExiste = existsSync(this.rutaArchivo);
        this.db = yaExiste ? new SQL.Database(readFileSync(this.rutaArchivo)) : new SQL.Database();

        this.db.run(`
            CREATE TABLE IF NOT EXISTS registros (
                nombre TEXT PRIMARY KEY,
                correo TEXT NOT NULL,
                pais TEXT NOT NULL
            )
        `);

        if (!yaExiste) {
            this.sembrarDatosIniciales(this.db);
            this.persistir(this.db);
        }

        return this.db;
    }

    private sembrarDatosIniciales(db: Database) {
        const insertar = db.prepare(
            'INSERT INTO registros (nombre, correo, pais) VALUES (:nombre, :correo, :pais)'
        );
        REGISTROS_SEMILLA.forEach((registro) => {
            insertar.run({
                ':nombre': registro.nombre,
                ':correo': registro.correo,
                ':pais': registro.pais,
            });
        });
        insertar.free();
    }

    private persistir(db: Database) {
        mkdirSync(path.dirname(this.rutaArchivo), { recursive: true });
        writeFileSync(this.rutaArchivo, Buffer.from(db.export()));
    }

    async obtenerRegistroPorNombre(nombre: string): Promise<RegistroFormulario> {
        const db = await this.obtenerConexion();
        const consulta = db.prepare('SELECT nombre, correo, pais FROM registros WHERE nombre = :nombre');

        try {
            consulta.bind({ ':nombre': nombre });
            if (!consulta.step()) {
                throw new Error(
                    `No se encontró el registro "${nombre}" en la base de datos (${environment.dbPath}).`
                );
            }
            return consulta.getAsObject() as unknown as RegistroFormulario;
        } finally {
            consulta.free();
        }
    }

    cerrar() {
        this.db?.close();
        this.db = null;
    }
}
