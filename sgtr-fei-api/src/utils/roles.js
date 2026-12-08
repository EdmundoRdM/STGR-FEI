const ROLES = Object.freeze({
    ADMIN: 'ADMIN',
    DIRECTOR_FACULTAD: 'DIRECTOR_FACULTAD',
    SECRETARIA_ACADEMICA: 'SECRETARIA_ACADEMICA',
    SECRETARIA_GRUPO: 'SECRETARIA_GRUPO',
    JEFE_CARRERA: 'JEFE_CARRERA',
    COORDINADOR_ACADEMICO: 'COORDINADOR_ACADEMICO',
    PROFESOR: 'PROFESOR'
});

/**
 * Elimina acentos y normaliza a minúsculas para comparar nombres de rol de forma segura.
 */
const limpiarTexto = (valor) => {
    if (!valor) return '';
    return String(valor)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
};

/**
 * Mapea el rol proveniente de RolDirectivo, SecretariaGrupo o Profesor a un identificador RBAC canónico.
 */
const normalizarRol = (rolTexto = null, idRol = null, tipoUsuario = null) => {
    if (tipoUsuario === 'SecretariaGrupo') {
        const txtSec = limpiarTexto(rolTexto);
        if (txtSec.includes('admin')) return ROLES.ADMIN;
        if (txtSec.includes('academic') || txtSec.includes('facultad')) return ROLES.SECRETARIA_ACADEMICA;
        return ROLES.SECRETARIA_GRUPO;
    }

    if (idRol !== undefined && idRol !== null) {
        const idNum = Number(idRol);
        if (idNum === 1) return ROLES.DIRECTOR_FACULTAD;
        if (idNum === 2) return ROLES.SECRETARIA_ACADEMICA;
        if (idNum === 3) return ROLES.JEFE_CARRERA;
        if (idNum === 4) return ROLES.COORDINADOR_ACADEMICO;
        if (idNum === 5) return ROLES.ADMIN;
    }

    const texto = limpiarTexto(rolTexto);
    if (!texto || texto === 'profesor' || texto.includes('experiencia recepcional')) {
        return ROLES.PROFESOR;
    }
    if (texto.includes('admin')) return ROLES.ADMIN;
    if (texto.includes('director') && (texto.includes('facultad') || texto.includes('factuldad'))) {
        return ROLES.DIRECTOR_FACULTAD;
    }
    if (texto.includes('secretari') && (texto.includes('academic') || texto.includes('facultad'))) {
        return ROLES.SECRETARIA_ACADEMICA;
    }
    if (texto.includes('secretari')) {
        return ROLES.SECRETARIA_GRUPO;
    }
    if (texto.includes('coordinador')) {
        return ROLES.COORDINADOR_ACADEMICO;
    }
    if (texto.includes('jefe') || texto.includes('carrera')) {
        return ROLES.JEFE_CARRERA;
    }

    return ROLES.PROFESOR;
};

const GRUPOS_ROLES = Object.freeze({
    GESTORES_BORRADOR: [
        ROLES.PROFESOR,
        ROLES.COORDINADOR_ACADEMICO,
        ROLES.JEFE_CARRERA,
        ROLES.ADMIN
    ],
    RECEPCION_DOCUMENTAL: [
        ROLES.SECRETARIA_GRUPO,
        ROLES.SECRETARIA_ACADEMICA,
        ROLES.ADMIN
    ],
    VALIDACION_ACADEMICA: [
        ROLES.SECRETARIA_ACADEMICA,
        ROLES.ADMIN
    ],
    FINALIZACION: [
        ROLES.SECRETARIA_GRUPO,
        ROLES.SECRETARIA_ACADEMICA,
        ROLES.ADMIN
    ],
    EDICION_TRABAJO: [
        ROLES.PROFESOR,
        ROLES.COORDINADOR_ACADEMICO,
        ROLES.JEFE_CARRERA,
        ROLES.SECRETARIA_GRUPO,
        ROLES.SECRETARIA_ACADEMICA,
        ROLES.ADMIN
    ],
    GESTION_PARTICIPANTES: [
        ROLES.PROFESOR,
        ROLES.COORDINADOR_ACADEMICO,
        ROLES.JEFE_CARRERA,
        ROLES.SECRETARIA_GRUPO,
        ROLES.SECRETARIA_ACADEMICA,
        ROLES.ADMIN
    ],
    CONSULTA_BITACORA: [
        ROLES.ADMIN,
        ROLES.SECRETARIA_ACADEMICA,
        ROLES.SECRETARIA_GRUPO,
        ROLES.DIRECTOR_FACULTAD,
        ROLES.JEFE_CARRERA,
        ROLES.COORDINADOR_ACADEMICO
    ],
    ADMINISTRACION_USUARIOS: [
        ROLES.ADMIN,
        ROLES.SECRETARIA_ACADEMICA
    ],
    ADMINISTRACION_CURSOS: [
        ROLES.ADMIN,
        ROLES.SECRETARIA_ACADEMICA,
        ROLES.COORDINADOR_ACADEMICO
    ],
    ADMINISTRACION_ESTUDIANTES: [
        ROLES.ADMIN,
        ROLES.SECRETARIA_ACADEMICA,
        ROLES.SECRETARIA_GRUPO,
        ROLES.COORDINADOR_ACADEMICO,
        ROLES.PROFESOR
    ],
    GESTION_DIRECTOR_TURNO: [
        ROLES.ADMIN,
        ROLES.SECRETARIA_ACADEMICA,
        ROLES.DIRECTOR_FACULTAD
    ],
    ADMINISTRACION_PERIODOS: [
        ROLES.ADMIN,
        ROLES.SECRETARIA_ACADEMICA
    ]
});

module.exports = {
    ROLES,
    GRUPOS_ROLES,
    normalizarRol
};
