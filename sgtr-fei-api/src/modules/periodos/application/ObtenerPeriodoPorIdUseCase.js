const { validarIdPeriodoEntero, toPeriodoDTO } = require('../domain/PeriodoEscolar');
const { PeriodoNoEncontradoError } = require('../domain/errors');

class ObtenerPeriodoPorIdUseCase {
    constructor({ periodoRepository, obtenerPeriodoVigenteUseCase }) {
        this.periodoRepository = periodoRepository;
        this.obtenerPeriodoVigenteUseCase = obtenerPeriodoVigenteUseCase;
    }

    async execute(idPeriodo) {
        const id = validarIdPeriodoEntero(idPeriodo);
        const [periodo, { periodo: periodoVigente }] = await Promise.all([
            this.periodoRepository.findById(id),
            this.obtenerPeriodoVigenteUseCase.execute()
        ]);

        if (!periodo) {
            throw new PeriodoNoEncontradoError(id);
        }

        return toPeriodoDTO(periodo, {
            idPeriodoVigenteEfectivo: periodoVigente ? periodoVigente.Id_Periodo : null
        });
    }
}

module.exports = ObtenerPeriodoPorIdUseCase;
