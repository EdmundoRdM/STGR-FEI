const { useCases, asegurarEsquemaPeriodos } = require('../modules/periodos');

const asegurarEsquema = async () => {
    await asegurarEsquemaPeriodos();
};

const obtenerPeriodoActual = async () => {
    const { periodo } = await useCases.obtenerPeriodoVigenteUseCase.execute();
    return periodo;
};

const obtenerPeriodoVigenteConOrigen = async () => {
    return await useCases.obtenerPeriodoVigenteUseCase.execute();
};

const listarPeriodos = async (filtros = {}) => {
    const { periodos } = await useCases.listarPeriodosUseCase.execute(filtros);
    return periodos;
};

const obtenerPeriodoPorId = async (idPeriodo) => {
    return await useCases.obtenerPeriodoPorIdUseCase.execute(idPeriodo);
};

module.exports = {
    asegurarEsquema,
    obtenerPeriodoActual,
    obtenerPeriodoVigenteConOrigen,
    listarPeriodos,
    obtenerPeriodoPorId
};
