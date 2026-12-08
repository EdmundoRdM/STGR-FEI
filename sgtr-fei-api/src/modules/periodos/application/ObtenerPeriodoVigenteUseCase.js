const { ORIGEN_VIGENCIA, obtenerFechaHoyISO, toPeriodoDTO } = require('../domain/PeriodoEscolar');

class ObtenerPeriodoVigenteUseCase {
    constructor({ periodoRepository }) {
        this.periodoRepository = periodoRepository;
    }

    async execute({ fechaReferencia = obtenerFechaHoyISO() } = {}) {
        const enRango = await this.periodoRepository.findActiveByDate(fechaReferencia);
        if (enRango) {
            return {
                periodo: toPeriodoDTO(enRango, { idPeriodoVigenteEfectivo: enRango.Id_Periodo }),
                origen: ORIGEN_VIGENCIA.RANGO_FECHAS
            };
        }

        const masReciente = await this.periodoRepository.findMostRecentActive();
        if (masReciente) {
            return {
                periodo: toPeriodoDTO(masReciente, { idPeriodoVigenteEfectivo: masReciente.Id_Periodo }),
                origen: ORIGEN_VIGENCIA.MAS_RECIENTE
            };
        }

        return {
            periodo: null,
            origen: null
        };
    }
}

module.exports = ObtenerPeriodoVigenteUseCase;
