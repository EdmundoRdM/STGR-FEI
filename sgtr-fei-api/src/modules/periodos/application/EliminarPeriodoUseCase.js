const { validarIdPeriodoEntero, toPeriodoDTO } = require('../domain/PeriodoEscolar');
const { PeriodoNoEncontradoError, PeriodoEnUsoError } = require('../domain/errors');

class EliminarPeriodoUseCase {
    constructor({ periodoRepository, obtenerPeriodoVigenteUseCase, bitacoraService = null }) {
        this.periodoRepository = periodoRepository;
        this.obtenerPeriodoVigenteUseCase = obtenerPeriodoVigenteUseCase;
        this.bitacoraService = bitacoraService;
    }

    async execute(idPeriodo, { desactivarSiReferenciado = false, numeroPersonal = null } = {}) {
        const id = validarIdPeriodoEntero(idPeriodo);
        const actual = await this.periodoRepository.findById(id);
        if (!actual) {
            throw new PeriodoNoEncontradoError(id);
        }

        const refs = await this.periodoRepository.countReferences(id);
        if (refs.totalReferencias > 0) {
            if (!desactivarSiReferenciado) {
                throw new PeriodoEnUsoError(id, refs.totalCursos, refs.totalReferencias);
            }

            const desactivado = await this.periodoRepository.runInTransaction(async (transaction) => {
                return await this.periodoRepository.update(
                    id,
                    { Activo: false, Es_Vigente: false },
                    { transaction }
                );
            });

            if (this.bitacoraService?.registrarAccion) {
                await this.bitacoraService.registrarAccion({
                    Nombreaccion: 'Desactivación de Periodo Escolar',
                    Numero_Personal: numeroPersonal,
                    Detalles: `Se desactivó el periodo escolar "${desactivado.Nomenclatura}" (ID: ${id}) por tener ${refs.totalCursos} curso(s) y ${refs.totalReferencias} referencia(s) asociada(s).`
                });
            }

            const { periodo: periodoVigente } = await this.obtenerPeriodoVigenteUseCase.execute();
            const periodo = toPeriodoDTO(desactivado, {
                idPeriodoVigenteEfectivo: periodoVigente ? periodoVigente.Id_Periodo : null
            });

            return {
                mensaje: 'El periodo escolar tiene grupos o registros asociados, por lo que fue desactivado correctamente.',
                modo: 'desactivado',
                periodo,
                periodoVigente
            };
        }

        await this.periodoRepository.runInTransaction(async (transaction) => {
            await this.periodoRepository.deleteById(id, { transaction });
        });

        if (this.bitacoraService?.registrarAccion) {
            await this.bitacoraService.registrarAccion({
                Nombreaccion: 'Eliminación de Periodo Escolar',
                Numero_Personal: numeroPersonal,
                Detalles: `Se eliminó físicamente el periodo escolar "${actual.Nomenclatura}" (ID: ${id}).`
            });
        }

        const { periodo: periodoVigente } = await this.obtenerPeriodoVigenteUseCase.execute();

        return {
            mensaje: 'Periodo escolar eliminado correctamente',
            modo: 'eliminado',
            idPeriodoEliminado: id,
            periodoVigente
        };
    }
}

module.exports = EliminarPeriodoUseCase;
