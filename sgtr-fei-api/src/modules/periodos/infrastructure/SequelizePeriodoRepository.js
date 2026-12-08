const { Op, fn, col, where: sequelizeWhere } = require('sequelize');
const sequelize = require('../../../config/database');
const PeriodosEscolares = require('../../../models/Periodos_Escolares');
const CursoER = require('../../../models/CursoER');
const AcademicoCursoER = require('../../../models/AcademicoCursoER');
const CursoEREstudiante = require('../../../models/CursoEREstudiante');
const PeriodoRepository = require('../domain/PeriodoRepository');
const { asegurarEsquemaPeriodos } = require('./periodoSchemaMigration');

class SequelizePeriodoRepository extends PeriodoRepository {
    async ensureSchema() {
        await asegurarEsquemaPeriodos();
    }

    async _obtenerMapaConteoCursos(idsPeriodo = []) {
        const mapa = new Map();
        if (!idsPeriodo || idsPeriodo.length === 0) {
            return mapa;
        }

        const conteos = await CursoER.findAll({
            attributes: ['Id_Periodo', [fn('COUNT', col('Id_Curso')), 'totalCursos']],
            where: { Id_Periodo: { [Op.in]: idsPeriodo } },
            group: ['Id_Periodo'],
            raw: true
        });

        for (const fila of conteos) {
            mapa.set(Number(fila.Id_Periodo), Number(fila.totalCursos) || 0);
        }

        return mapa;
    }

    _toPlainWithCursos(instancia, totalCursos = 0) {
        if (!instancia) return null;
        const plain = typeof instancia.get === 'function' ? instancia.get({ plain: true }) : { ...instancia };
        return {
            ...plain,
            totalCursos: Number(totalCursos) || 0
        };
    }

    async findAll({ soloActivos = false, busqueda = '' } = {}) {
        await this.ensureSchema();

        const condiciones = [];
        if (soloActivos) {
            condiciones.push({ Activo: true });
        }

        const termino = typeof busqueda === 'string' ? busqueda.trim() : '';
        if (termino) {
            condiciones.push(
                sequelizeWhere(fn('LOWER', col('Nomenclatura')), {
                    [Op.like]: `%${termino.toLowerCase()}%`
                })
            );
        }

        const where = condiciones.length > 0 ? { [Op.and]: condiciones } : undefined;
        const registros = await PeriodosEscolares.findAll({
            where,
            order: [['Fecha_inicio', 'DESC'], ['Id_Periodo', 'DESC']]
        });

        const mapaCursos = await this._obtenerMapaConteoCursos(registros.map((r) => r.Id_Periodo));
        return registros.map((r) => this._toPlainWithCursos(r, mapaCursos.get(Number(r.Id_Periodo)) || 0));
    }

    async findById(idPeriodo, { transaction = null } = {}) {
        await this.ensureSchema();
        const opts = transaction ? { transaction } : {};
        const registro = await PeriodosEscolares.findByPk(idPeriodo, opts);
        if (!registro) return null;

        const totalCursos = await CursoER.count({
            where: { Id_Periodo: idPeriodo },
            ...opts
        });

        return this._toPlainWithCursos(registro, totalCursos);
    }

    async findByNomenclaturaInsensitive(nomenclatura, excludeId = null) {
        await this.ensureSchema();
        const normalizada = String(nomenclatura).trim().toLowerCase();
        const condiciones = [
            sequelizeWhere(fn('LOWER', fn('TRIM', col('Nomenclatura'))), normalizada)
        ];

        if (excludeId !== null && excludeId !== undefined) {
            condiciones.push({ Id_Periodo: { [Op.ne]: Number(excludeId) } });
        }

        const registro = await PeriodosEscolares.findOne({
            where: { [Op.and]: condiciones }
        });

        return registro ? this._toPlainWithCursos(registro, 0) : null;
    }

    async findVigenteExplicito() {
        await this.ensureSchema();
        const registro = await PeriodosEscolares.findOne({
            where: { Activo: true, Es_Vigente: true },
            order: [['Fecha_inicio', 'DESC'], ['Id_Periodo', 'DESC']]
        });
        if (!registro) return null;

        const totalCursos = await CursoER.count({ where: { Id_Periodo: registro.Id_Periodo } });
        return this._toPlainWithCursos(registro, totalCursos);
    }

    async findActiveByDate(fechaISO) {
        await this.ensureSchema();
        const registro = await PeriodosEscolares.findOne({
            where: {
                Activo: true,
                Fecha_inicio: { [Op.lte]: fechaISO },
                Fecha_fin: { [Op.gte]: fechaISO }
            },
            order: [['Fecha_inicio', 'DESC'], ['Id_Periodo', 'DESC']]
        });
        if (!registro) return null;

        const totalCursos = await CursoER.count({ where: { Id_Periodo: registro.Id_Periodo } });
        return this._toPlainWithCursos(registro, totalCursos);
    }

    async findMostRecentActive() {
        await this.ensureSchema();
        const registro = await PeriodosEscolares.findOne({
            where: { Activo: true },
            order: [['Fecha_fin', 'DESC'], ['Fecha_inicio', 'DESC'], ['Id_Periodo', 'DESC']]
        });
        if (!registro) return null;

        const totalCursos = await CursoER.count({ where: { Id_Periodo: registro.Id_Periodo } });
        return this._toPlainWithCursos(registro, totalCursos);
    }

    async countReferences(idPeriodo) {
        await this.ensureSchema();
        const [totalCursos, totalAcademicos, totalEstudiantes] = await Promise.all([
            CursoER.count({ where: { Id_Periodo: idPeriodo } }),
            AcademicoCursoER.count({ where: { Id_Periodo: idPeriodo } }),
            CursoEREstudiante.count({ where: { Id_Periodo: idPeriodo } })
        ]);

        return {
            totalCursos,
            totalAcademicos,
            totalEstudiantes,
            totalReferencias: totalCursos + totalAcademicos + totalEstudiantes
        };
    }

    async create(datos, { transaction = null } = {}) {
        await this.ensureSchema();
        const opts = transaction ? { transaction } : {};
        const creado = await PeriodosEscolares.create(datos, opts);
        return this._toPlainWithCursos(creado, 0);
    }

    async update(idPeriodo, datos, { transaction = null } = {}) {
        await this.ensureSchema();
        const opts = transaction ? { transaction } : {};
        await PeriodosEscolares.update(datos, {
            where: { Id_Periodo: idPeriodo },
            ...opts
        });
        return await this.findById(idPeriodo, opts);
    }

    async clearVigenciaExcept(excludeId = null, { transaction = null } = {}) {
        await this.ensureSchema();
        const opts = transaction ? { transaction } : {};
        const where = excludeId !== null && excludeId !== undefined
            ? { Id_Periodo: { [Op.ne]: Number(excludeId) }, Es_Vigente: true }
            : { Es_Vigente: true };

        await PeriodosEscolares.update({ Es_Vigente: false }, { where, ...opts });
    }

    async deleteById(idPeriodo, { transaction = null } = {}) {
        await this.ensureSchema();
        const opts = transaction ? { transaction } : {};
        return await PeriodosEscolares.destroy({
            where: { Id_Periodo: idPeriodo },
            ...opts
        });
    }

    async runInTransaction(work) {
        await this.ensureSchema();
        return await sequelize.transaction(work);
    }
}

module.exports = SequelizePeriodoRepository;
