const {
    validarIdPeriodoEntero,
    validarDatosActualizacion,
    toPeriodoDTO
} = require('../domain/PeriodoEscolar');
const { PeriodoNoEncontradoError, PeriodoDuplicadoError } = require('../domain/errors');

class ActualizarPeriodoUseCase {
    constructor({ periodoRepository, obtenerPeriodoVigenteUseCase, bitacoraService = null }) {
        this.periodoRepository = periodoRepository;
        this.obtenerPeriodoVigenteUseCase = obtenerPeriodoVigenteUseCase;
        this.bitacoraService = bitacoraService;
    }

    async execute(idPeriodo, datos, { numeroPersonal = null } = {}) {
        const id = validarIdPeriodoEntero(idPeriodo);
        const actual = await this.periodoRepository.findById(id);
        if (!actual) {
            throw new PeriodoNoEncontradoError(id);
        }

        const validado = validarDatosActualizacion(actual, datos);

        const duplicado = await this.periodoRepository.findByNomenclaturaInsensitive(validado.Nomenclatura, id);
        if (duplicado) {
            throw new PeriodoDuplicadoError(validado.Nomenclatura);
        }

        const actualizado = await this.periodoRepository.runInTransaction(async (transaction) => {
            return await this.periodoRepository.update(id, validado, { transaction });
        });

        if (this.bitacoraService?.registrarAccion) {
            await this.bitacoraService.registrarAccion({
                Nombreaccion: 'Actualización de Periodo Escolar',
                Numero_Personal: numeroPersonal,
                Detalles: `Se actualizó el periodo escolar ID ${id}: "${actualizado.Nomenclatura}" (${actualizado.Fecha_inicio} a ${actualizado.Fecha_fin}), Activo=${Boolean(actualizado.Activo)}.`
            });
        }

        const { periodo: periodoVigente } = await this.obtenerPeriodoVigenteUseCase.execute();
        const periodo = toPeriodoDTO(actualizado, {
            idPeriodoVigenteEfectivo: periodoVigente ? periodoVigente.Id_Periodo : null
        });

        return {
            mensaje: 'Periodo escolar actualizado con éxito',
            periodo,
            periodoVigente
        };
    }
}

module.exports = ActualizarPeriodoUseCase;
