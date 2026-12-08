const { validarDatosCreacion, toPeriodoDTO } = require('../domain/PeriodoEscolar');
const { PeriodoDuplicadoError } = require('../domain/errors');

class CrearPeriodoUseCase {
    constructor({ periodoRepository, obtenerPeriodoVigenteUseCase, bitacoraService = null }) {
        this.periodoRepository = periodoRepository;
        this.obtenerPeriodoVigenteUseCase = obtenerPeriodoVigenteUseCase;
        this.bitacoraService = bitacoraService;
    }

    async execute(datos, { numeroPersonal = null } = {}) {
        const validado = validarDatosCreacion(datos);

        const existente = await this.periodoRepository.findByNomenclaturaInsensitive(validado.Nomenclatura);
        if (existente) {
            throw new PeriodoDuplicadoError(validado.Nomenclatura);
        }

        const creado = await this.periodoRepository.runInTransaction(async (transaction) => {
            return await this.periodoRepository.create(validado, { transaction });
        });

        if (this.bitacoraService?.registrarAccion) {
            await this.bitacoraService.registrarAccion({
                Nombreaccion: 'Creación de Periodo Escolar',
                Numero_Personal: numeroPersonal,
                Detalles: `Se creó el periodo escolar "${creado.Nomenclatura}" (${creado.Fecha_inicio} a ${creado.Fecha_fin}), Activo=${Boolean(creado.Activo)}.`
            });
        }

        const { periodo: periodoVigente } = await this.obtenerPeriodoVigenteUseCase.execute();
        const periodo = toPeriodoDTO(creado, {
            idPeriodoVigenteEfectivo: periodoVigente ? periodoVigente.Id_Periodo : null
        });

        return {
            mensaje: 'Periodo escolar creado con éxito',
            periodo,
            periodoVigente
        };
    }
}

module.exports = CrearPeriodoUseCase;
