import React from 'react';
import {
  AgendaRecintoFields,
  DatosBasicosFields,
} from './form';

interface DatosGeneralesFormSectionProps {
  isJefeCarrera?: boolean;
  carreraId: number;
  setCarreraId: (val: number) => void;
  carrerasOptions?: Array<{ id: number; nombre: string }>;
  fecha?: string;
  setFecha?: (val: string) => void;
  horaInicio?: string;
  setHoraInicio?: (val: string) => void;
  horaFin?: string;
  setHoraFin?: (val: string) => void;
  fechaHora?: string;
  setFechaHora?: (val: string) => void;
  lugarId: number;
  setLugarId: (val: number) => void;
  lugarConflictivo?: any;
  conflictoLugar?: any;
  conflictoCarrera?: any;
  modalidad: string;
  setModalidad: (val: string) => void;
  titulo: string;
  setTitulo: (val: string) => void;
  errors: { [key: string]: string };

  // Props legacy mantenidos opcionales para compatibilidad
  folio?: string;
  setFolio?: (val: string) => void;
  tomo?: number;
  setTomo?: (val: number | undefined) => void;
  numeroFolio?: number;
  setNumeroFolio?: (val: number | undefined) => void;
  handleTomoChange?: (val: number | undefined) => void;
  handleNumeroFolioChange?: (val: number | undefined) => void;
  isFolioResultadoLocked?: boolean;
  resultado?: string;
  setResultado?: (val: string) => void;
}

export const DatosGeneralesFormSection: React.FC<DatosGeneralesFormSectionProps> = ({
  isJefeCarrera = false,
  carreraId,
  setCarreraId,
  carrerasOptions,
  fecha,
  setFecha,
  horaInicio = '10:00',
  setHoraInicio,
  horaFin = '12:00',
  setHoraFin,
  fechaHora,
  setFechaHora,
  lugarId,
  setLugarId,
  lugarConflictivo,
  conflictoLugar,
  conflictoCarrera,
  modalidad,
  setModalidad,
  titulo,
  setTitulo,
  errors,
}) => {
  return (
    <div className="space-y-4">
      <DatosBasicosFields
        carreraId={carreraId}
        setCarreraId={setCarreraId}
        carrerasOptions={carrerasOptions}
        isJefeCarrera={isJefeCarrera}
        conflictoCarrera={conflictoCarrera}
        modalidad={modalidad}
        setModalidad={setModalidad}
        titulo={titulo}
        setTitulo={setTitulo}
        errors={errors}
      />

      <AgendaRecintoFields
        fecha={fecha}
        setFecha={setFecha}
        horaInicio={horaInicio}
        setHoraInicio={setHoraInicio}
        horaFin={horaFin}
        setHoraFin={setHoraFin}
        fechaHora={fechaHora}
        setFechaHora={setFechaHora}
        lugarId={lugarId}
        setLugarId={setLugarId}
        conflictoLugar={conflictoLugar}
        lugarConflictivo={lugarConflictivo}
        errors={errors}
      />
    </div>
  );
};
