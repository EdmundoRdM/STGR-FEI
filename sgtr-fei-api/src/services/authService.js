const Academico = require("../models/Academico");
const RolDirectivo = require("../models/RolDirectivo");
const Carrera = require("../models/Carrera");
const TituloEstudio = require("../models/TituloEstudio");
const SecretariaGrupo = require("../models/SecretariaGrupo");
const bcrypt = require("bcrypt");
const { firmarToken, JWT_EXPIRES_IN } = require("../utils/jwt");
const { normalizarRol } = require("../utils/roles");
const { AppError } = require("../utils/errorHandler");

const construirSesion = (usuario) => {
    const payload = {
        sub: usuario.numeroPersonal,
        numeroPersonal: usuario.numeroPersonal,
        rol: usuario.rol,
        rolNormalizado: usuario.rolNormalizado,
        tipoUsuario: usuario.tipoUsuario,
        idRol: usuario.idRol ?? null,
        idCarrera: usuario.idCarrera ?? null
    };

    const token = firmarToken(payload);
    return {
        token,
        expiresIn: JWT_EXPIRES_IN,
        usuario
    };
};

const autenticarUsuario = async (correo, contrasenia) => {
    if (!correo || typeof correo !== "string" || !contrasenia || typeof contrasenia !== "string") {
        throw new AppError("Credenciales inválidas", 401);
    }

    const correoNormalizado = correo.trim().toLowerCase();

    const academico = await Academico.findOne({
        where: { CorreoInstitucional: correoNormalizado },
        include: [
            { model: RolDirectivo, attributes: ["Id_Rol", "Nombre_Rol"] },
            { model: Carrera, attributes: ["Id_Carrera", "NombreCarrera"] },
            { model: TituloEstudio, attributes: ["Id_Titulo", "NombreTitulo", "Abreviatura"] }
        ]
    });

    if (academico && academico.Contrasenia) {
        const esPasswordValida = await bcrypt.compare(contrasenia, academico.Contrasenia);
        if (!esPasswordValida) {
            throw new AppError("Credenciales inválidas", 401);
        }

        const rolObj = academico.RolDirectivo || academico.Rol_Directivo || null;
        const rolNombre = (rolObj && rolObj.Nombre_Rol) || "Profesor";
        const idRol = academico.Id_Rol || (rolObj ? rolObj.Id_Rol : null) || null;
        const tituloObj = academico.TituloEstudio || academico.Titulo_Estudio || null;

        return construirSesion({
            numeroPersonal: academico.Numero_Personal,
            nombre: `${academico.Nombre} ${academico.ApellidoP}`.trim(),
            correo: academico.CorreoInstitucional,
            rol: rolNombre,
            rolNormalizado: normalizarRol(rolNombre, idRol, "Academico"),
            tipoUsuario: "Academico",
            idRol,
            idCarrera: academico.Id_Carrera || null,
            carrera: academico.Carrera ? academico.Carrera.NombreCarrera : null,
            idTitulo: academico.Id_Titulo || null,
            tituloEstudio: tituloObj ? tituloObj.NombreTitulo : null,
            abreviaturaTitulo: tituloObj ? tituloObj.Abreviatura : null
        });
    }

    const secretaria = await SecretariaGrupo.findOne({
        where: { CorreoInstitucional: correoNormalizado }
    });

    if (secretaria && secretaria.Contrasenia) {
        const esPasswordValida = await bcrypt.compare(contrasenia, secretaria.Contrasenia);
        if (!esPasswordValida) {
            throw new AppError("Credenciales inválidas", 401);
        }

        const rolNombre = secretaria.Rol || "Secretaria de Grupo";
        return construirSesion({
            numeroPersonal: secretaria.Numero_Personal,
            nombre: `${secretaria.Nombre} ${secretaria.ApellidoP}`.trim(),
            correo: secretaria.CorreoInstitucional,
            rol: rolNombre,
            rolNormalizado: normalizarRol(rolNombre, null, "SecretariaGrupo"),
            tipoUsuario: "SecretariaGrupo",
            idRol: null,
            idCarrera: null
        });
    }

    throw new AppError("Credenciales inválidas", 401);
};

module.exports = { autenticarUsuario };
