const { assertTestDbIsolation } = require('../src/config/loadEnv');
assertTestDbIsolation();
const sequelize = require('../src/config/database');

const INDICES_OBJETIVO = [
    {
        tabla: 'TrabajoRecepcional',
        nombre: 'idx_trabajo_lugar_fechas',
        unique: false,
        columnas: ['Id_Lugar', 'Fecha_defensa', 'Fecha_fin_defensa']
    },
    {
        tabla: 'TrabajoRecepcional',
        nombre: 'idx_trabajo_carrera_fechas',
        unique: false,
        columnas: ['Id_Carrera', 'Fecha_defensa', 'Fecha_fin_defensa']
    },
    {
        tabla: 'TrabajoRecepcional',
        nombre: 'uq_trabajo_carrera_tomo_folio',
        unique: true,
        columnas: ['Id_Carrera', 'Tomo', 'Folio']
    },
    {
        tabla: 'TrabajoRecepcional',
        nombre: 'idx_trabajo_estado_carrera',
        unique: false,
        columnas: ['Id_Estado', 'Id_Carrera']
    },
    {
        tabla: 'TrabajoRecepcional',
        nombre: 'idx_trabajo_fecha_defensa',
        unique: false,
        columnas: ['Fecha_defensa']
    },
    {
        tabla: 'Bitacora_Acciones',
        nombre: 'idx_bitacora_fecha_id',
        unique: false,
        columnas: ['Fecha', 'IdAccion']
    },
    {
        tabla: 'Bitacora_Acciones',
        nombre: 'idx_bitacora_trabajo',
        unique: false,
        columnas: ['Id_TrabajoR']
    },
    {
        tabla: 'Bitacora_Acciones',
        nombre: 'idx_bitacora_personal',
        unique: false,
        columnas: ['Numero_Personal']
    },
    {
        tabla: 'Estado_TrabajoRecepcional',
        nombre: 'idx_estado_trabajo_fecha',
        unique: false,
        columnas: ['Id_TrabajoR', 'Fecha', 'Id_EstadoTrabajo']
    },
    {
        tabla: 'Notificaciones',
        nombre: 'idx_notificacion_trabajo_fecha',
        unique: false,
        columnas: ['Id_TrabajoER', 'Fecha', 'IdMensaje']
    },
    {
        tabla: 'CursoER',
        nombre: 'idx_curso_periodo_carrera',
        unique: false,
        columnas: ['Id_Periodo', 'Id_Carrera']
    },
    {
        tabla: 'Director_En_Turno',
        nombre: 'idx_director_vigencia',
        unique: false,
        columnas: ['Periodo_Inicio', 'Periodo_Fin']
    }
];

const retirarFkBitacoraSecretaria = async (dbName) => {
    const [fks] = await sequelize.query(
        `SELECT CONSTRAINT_NAME
         FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
         WHERE TABLE_SCHEMA = :dbName
           AND TABLE_NAME = 'Bitacora_Acciones'
           AND COLUMN_NAME = 'Numero_Personal'
           AND REFERENCED_TABLE_NAME = 'SecretariaGrupo'`,
        { replacements: { dbName } }
    );

    if (fks.length === 0) {
        console.log('[OK] Bitacora_Acciones.Numero_Personal ya no tiene FK restrictiva hacia SecretariaGrupo.');
        return;
    }

    for (const fk of fks) {
        await sequelize.query(`ALTER TABLE \`Bitacora_Acciones\` DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\``);
        console.log(`[ACTUALIZADO] FK restrictiva eliminada: ${fk.CONSTRAINT_NAME} en Bitacora_Acciones.`);
    }
};

const migrar = async () => {
    try {
        await sequelize.authenticate();
        const dbName = sequelize.getDatabaseName();

        // 1. Corregir FK de Bitacora_Acciones para auditar tanto Académicos como Secretarías (RF-08 / RNF-03)
        await retirarFkBitacoraSecretaria(dbName);

        // 2. Validar que no existan duplicados previos antes de crear uq_trabajo_carrera_tomo_folio
        const [duplicadosFolio] = await sequelize.query(
            `SELECT Id_Carrera, Tomo, Folio, COUNT(*) AS total
             FROM TrabajoRecepcional
             WHERE Id_Carrera IS NOT NULL AND Tomo IS NOT NULL AND Folio IS NOT NULL
             GROUP BY Id_Carrera, Tomo, Folio
             HAVING COUNT(*) > 1`
        );
        if (duplicadosFolio.length > 0) {
            console.error('[ERROR] Existen folios duplicados que impiden crear uq_trabajo_carrera_tomo_folio:', duplicadosFolio);
            process.exit(1);
        }

        // 3. Crear índices de rendimiento y unicidad de forma idempotente
        for (const idx of INDICES_OBJETIVO) {
            const [existentes] = await sequelize.query(
                `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
                 WHERE TABLE_SCHEMA = :dbName AND TABLE_NAME = :tabla AND INDEX_NAME = :nombre
                 LIMIT 1`,
                { replacements: { dbName, tabla: idx.tabla, nombre: idx.nombre } }
            );

            if (existentes.length > 0) {
                console.log(`[OK] El índice ${idx.nombre} ya existe en ${idx.tabla}.`);
                continue;
            }

            const tipo = idx.unique ? 'UNIQUE INDEX' : 'INDEX';
            const colsSql = idx.columnas.map((c) => `\`${c}\``).join(', ');
            await sequelize.query(`CREATE ${tipo} \`${idx.nombre}\` ON \`${idx.tabla}\` (${colsSql})`);
            console.log(`[CREADO] ${idx.nombre} en ${idx.tabla} (${idx.columnas.join(', ')})`);
        }

        console.log('Migración de esquema e índices completada exitosamente.');
        process.exit(0);
    } catch (error) {
        console.error('Error al migrar esquema/índices:', error.message);
        process.exit(1);
    }
};

migrar();
