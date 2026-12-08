const {
    validarIdPeriodoEntero,
    parseBooleanStrict,
    toPeriodoDTO
} = require('../domain/PeriodoEscolar');
const { PeriodoNoEncontradoError } = require('../domain/errors');

class CambiarEstadoPeriodoUseCase {
    constructor({ periodoRepository, obtenerPeriodoVigenteUseCase, bitacoraService = null }) {
        this.periodoRepository = periodoRepository;
        this.obtenerPeriodoVigenteUseCase = obtenerPeriodoVigenteUseCase;
        this.bitacoraService = bitacoraService;
    }

    async execute(idPeriodo, datos = {}, { numeroPersonal = null } = {}) {
        const id = validarIdPeriodoEntero(idPeriodo);
        const Activo = parseBooleanStrict(datos?.Activo, 'Activo');

        const actual = await this.periodoRepository.findById(id);
        if (!actual) {
            throw new PeriodoNoEncontradoError(id);
        }

        const campos = Activo ? { Activo: true } : { Activo: false, Es_Vigente: false };

        const actualizado = await this.periodoRepository.runInTransaction(async (transaction) => {
            return await this.periodoRepository.update(id, campos, { transaction });
        });

        if (this.bitacoraService?.registrarAccion) {
            await this.bitacoraService.registrarAccion({
                Nombreaccion: Activo ? 'Activación de Periodo Escolar' : 'Desactivación de Periodo Escolar',
                Numero_Personal: numeroPersonal,
                Detalles: `Se cambió el estado de "${actualizado.Nomenclatura}" (ID: ${id}) a ${Activo ? 'Activo' : 'Inactivo'}.`
            });
        }

        const { periodo: periodoVigente } = await this.obtenerPeriodoVigenteUseCase.execute();
        const periodo = toPeriodoDTO(actualizado, {
            idPeriodoVigenteEfectivo: periodoVigente ? periodoVigente.Id_Periodo : null
        });

        return {
            mensaje: Activo ? 'Periodo escolar activado con éxito' : 'Periodo escolar desactivado con éxito',
            periodo,
            periodoVigente
        };
    }
}

module.exports = CambiarEstadoPeriodoUseCase;
