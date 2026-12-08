const { AppError } = require('../../../utils/errorHandler');

class PeriodoValidacionError extends AppError {
    constructor(message) {
        super(message, 400, true);
    }
}

class PeriodoNoEncontradoError extends AppError {
    constructor(idPeriodo) {
        super(`Periodo escolar con ID ${idPeriodo} no encontrado.`, 404, true);
    }
}

class PeriodoDuplicadoError extends AppError {
    constructor(nomenclatura) {
        super(`Ya existe un periodo escolar con la nomenclatura "${nomenclatura}".`, 409, true);
    }
}

class PeriodoEnUsoError extends AppError {
    constructor(idPeriodo, totalCursos = 0, totalReferencias = totalCursos) {
        const cursos = Number(totalCursos) || 0;
        const referencias = Number(totalReferencias) || 0;
        const message = cursos > 0
            ? `El periodo escolar con ID ${idPeriodo} tiene ${cursos} curso(s) de Experiencia Recepcional asociado(s) y no puede eliminarse físicamente.`
            : `El periodo escolar con ID ${idPeriodo} tiene ${referencias} asignación(es) asociada(s) y no puede eliminarse físicamente.`;
        super(message, 409, true);
        this.tieneReferencias = true;
        this.totalCursos = cursos;
        this.totalReferencias = referencias;
    }
}

module.exports = {
    PeriodoValidacionError,
    PeriodoNoEncontradoError,
    PeriodoDuplicadoError,
    PeriodoEnUsoError
};
