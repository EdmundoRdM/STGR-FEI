const { toPeriodoDTO } = require('../domain/PeriodoEscolar');

class ListarPeriodosUseCase {
    constructor({ periodoRepository, obtenerPeriodoVigenteUseCase }) {
        this.periodoRepository = periodoRepository;
        this.obtenerPeriodoVigenteUseCase = obtenerPeriodoVigenteUseCase;
    }

    async execute({ soloActivos = false, busqueda = '' } = {}) {
        const [{ periodo: periodoVigente }, registros] = await Promise.all([
            this.obtenerPeriodoVigenteUseCase.execute(),
            this.periodoRepository.findAll({
                soloActivos: Boolean(soloActivos),
                busqueda: typeof busqueda === 'string' ? busqueda.trim() : ''
            })
        ]);

        const idEfectivo = periodoVigente ? periodoVigente.Id_Periodo : null;
        const periodos = registros.map((p) =>
            toPeriodoDTO(p, { idPeriodoVigenteEfectivo: idEfectivo })
        );

        return {
            periodos,
            periodoVigente
        };
    }
}

module.exports = ListarPeriodosUseCase;
