-- Migración 07: Agregar rol Administrador (Id_Rol = 5) y usuario administrador de prueba
-- Script idempotente: no elimina ni sobrescribe registros existentes de otros roles o usuarios.

INSERT INTO Rol_Directivo (Id_Rol, Nombre_Rol)
VALUES (5, 'Administrador')
ON DUPLICATE KEY UPDATE Nombre_Rol = 'Administrador';

-- Usuario Administrador de prueba (contraseña por defecto: Password123!)
INSERT IGNORE INTO Academico (
    Numero_Personal,
    Nombre,
    ApellidoP,
    ApellidoM,
    CorreoInstitucional,
    Contrasenia,
    Id_Rol,
    Id_Carrera,
    Id_Titulo
) VALUES (
    'ADMIN01',
    'Administrador',
    'Sistema',
    'FEI',
    'admin.sgtr@uv.mx',
    '$2b$10$xkQcoBtmKYAHWtA7P7m0IOkvTBCbMDUP8t7QOs7SDkF7asZON.bHe',
    5,
    NULL,
    3
);
