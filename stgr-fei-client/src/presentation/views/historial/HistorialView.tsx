import React, { Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, History, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useHistorialController } from '@/controllers/useHistorialController';
import { ConfirmDialog } from '@/presentation/components/ConfirmDialog';
import { MaestroLandingHeader } from '@/presentation/views/profesor/components/MaestroLandingHeader';
import { TrabajosTable } from '@/presentation/views/profesor/components/table';
import { HistorialFiltersSidebar } from './components/HistorialFiltersSidebar';
import { HistorialToolbar } from './components/HistorialToolbar';

const TrabajoDetalleModal = lazy(() =>
  import('@/presentation/views/profesor/TrabajoDetalleModal').then((m) => ({
    default: m.TrabajoDetalleModal,
  }))
);
const VerMotivoRechazoModal = lazy(() =>
  import('@/presentation/views/profesor/VerMotivoRechazoModal').then((m) => ({
    default: m.VerMotivoRechazoModal,
  }))
);
const RecepcionDocumentosModal = lazy(() =>
  import('@/presentation/views/secretaria/RecepcionDocumentosModal').then((m) => ({
    default: m.RecepcionDocumentosModal,
  }))
);

const ModalLoadingFallback: React.FC = () => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs">
    <div className="bg-white rounded-2xl px-6 py-4 shadow-xl flex items-center gap-3">
      <Loader2 className="w-5 h-5 text-[#003882] animate-spin" />
      <span className="text-sm font-semibold text-slate-700">Cargando detalle...</span>
    </div>
  </div>
);

export const HistorialView: React.FC = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const {
    user,
    subtituloHistorial,
    isDocenteUser,
    isJefeCarreraUser,
    jefeCarreraNombre,
    isCoordinadorUser,
    coordinadorCarreraNombre,
    isSecretariaGrupoUser,
    canSeeBorradores,
    userCanGenerarConstancia,
    opcionesFiltros,
    gruposDisponibles,
    carreraRestringidaId,
    carreraRestringidaNombre,
    trabajos,
    isLoading,
    isError,
    refetch,
    searchTerm,
    setSearchTerm,
    statusFilter,
    setStatusFilter,
    statusCounts,
    sortField,
    sortOrder,
    handleSort,
    rangoFechaModo,
    handleRangoFechaModoChange,
    anioInicioInput,
    anioFinInput,
    anioError,
    handleAnioInicioChange,
    handleAnioFinChange,
    handleValidarAniosEnBlur,
    selectedPeriodos,
    togglePeriodo,
    soloOtrosPeriodos,
    setSoloOtrosPeriodos,
    selectedGrupoId,
    setSelectedGrupoId,
    selectedProfesor,
    handleProfesorChange,
    selectedRolParticipacion,
    setSelectedRolParticipacion,
    selectedCarreras,
    toggleCarrera,
    selectedModalidades,
    toggleModalidad,
    activeFiltersCount,
    handleAplicarBusqueda,
    handleLimpiarFiltros,
    isDetalleModalOpen,
    trabajoParaDetalle,
    handleAbrirDetalle,
    handleCerrarDetalle,
    isDocumentosModalOpen,
    trabajoParaDocumentos,
    handleAbrirDocumentos,
    handleCerrarDocumentos,
    isVerMotivoModalOpen,
    trabajoParaVerMotivo,
    handleAbrirVerMotivo,
    handleCerrarVerMotivo,
    confirmDialog,
    handleCloseConfirmDialog,
    handleSolicitarConstancia,
    canVerMotivoRechazo,
    noop,
  } = useHistorialController();

  const falsePermission = () => false;

  return (
    <div className="min-h-screen bg-white flex flex-col justify-between selection:bg-[#003882] selection:text-white relative">
      <MaestroLandingHeader
        user={user}
        logout={logout}
        isJefeCarreraUser={isJefeCarreraUser}
        jefeCarreraNombre={jefeCarreraNombre}
        isCoordinadorUser={isCoordinadorUser}
        coordinadorCarreraNombre={coordinadorCarreraNombre}
      />

      <main className="flex-1 w-full max-w-[1800px] mx-auto px-4 sm:px-5 lg:px-6 py-6 flex flex-col">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div className="text-left space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#003882] text-[11px] font-extrabold uppercase tracking-wide">
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Módulo de Historial</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold text-slate-900 tracking-tight">
              Sistema de gestión de trabajos recepcionales
            </h1>
            <p className="text-xs sm:text-sm font-medium text-slate-500">
              {subtituloHistorial}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center self-start sm:self-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold border border-slate-300/80 transition-all cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#003882]" aria-hidden="true" />
            <span>Volver a vista principal</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)] gap-4 xl:gap-5 items-start [&_table]:w-full [&_table_th]:px-3 [&_table_td]:px-3 [&_table_th]:w-auto [&_table_th]:min-w-0">
          <HistorialFiltersSidebar
            opcionesFiltros={opcionesFiltros}
            gruposDisponibles={gruposDisponibles}
            carreraRestringidaId={carreraRestringidaId}
            carreraRestringidaNombre={carreraRestringidaNombre}
            rangoFechaModo={rangoFechaModo}
            onRangoFechaModoChange={handleRangoFechaModoChange}
            anioInicioInput={anioInicioInput}
            anioFinInput={anioFinInput}
            anioError={anioError}
            onAnioInicioChange={handleAnioInicioChange}
            onAnioFinChange={handleAnioFinChange}
            onValidarAniosBlur={handleValidarAniosEnBlur}
            selectedPeriodos={selectedPeriodos}
            onTogglePeriodo={togglePeriodo}
            soloOtrosPeriodos={soloOtrosPeriodos}
            onToggleSoloOtrosPeriodos={setSoloOtrosPeriodos}
            selectedGrupoId={selectedGrupoId}
            onGrupoChange={setSelectedGrupoId}
            selectedProfesor={selectedProfesor}
            onProfesorChange={handleProfesorChange}
            selectedRolParticipacion={selectedRolParticipacion}
            onRolParticipacionChange={setSelectedRolParticipacion}
            selectedCarreras={selectedCarreras}
            onToggleCarrera={toggleCarrera}
            selectedModalidades={selectedModalidades}
            onToggleModalidad={toggleModalidad}
            activeFiltersCount={activeFiltersCount}
            onAplicarBusqueda={handleAplicarBusqueda}
            onLimpiarFiltros={handleLimpiarFiltros}
          />

          <div className="space-y-4 min-w-0">
            <HistorialToolbar
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              statusCounts={statusCounts}
              canSeeBorradores={canSeeBorradores}
              totalMostrados={trabajos.length}
              onRefresh={() => refetch()}
              ocultarBusquedaProfesor={
                isDocenteUser || opcionesFiltros?.alcanceRol.alcanceTipo === 'PROFESOR'
              }
            />

            <TrabajosTable
              trabajos={trabajos}
              isLoading={isLoading}
              isError={isError}
              searchTerm={searchTerm}
              statusFilter={statusFilter}
              sortField={sortField}
              sortOrder={sortOrder}
              onSort={handleSort}
              onRefetch={() => refetch()}
              onAbrirDetalle={handleAbrirDetalle}
              canVerMotivoRechazo={canVerMotivoRechazo}
              userCanRegistrar={false}
              emptySubtitle="Ajuste o restablezca los filtros seleccionados para consultar otros periodos o criterios del historial."
            />
          </div>
        </div>
      </main>

      {isDetalleModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <TrabajoDetalleModal
            isOpen={isDetalleModalOpen}
            onClose={handleCerrarDetalle}
            trabajo={trabajoParaDetalle}
            openedFromTab={statusFilter}
            isSecretariaGrupoUser={isSecretariaGrupoUser}
            userCanRecibirDocumentos={false}
            userCanValidarTrabajo={false}
            userCanFinalizarTrabajo={false}
            userCanGenerarConstancia={userCanGenerarConstancia}
            canEditarTrabajo={falsePermission}
            canEliminarTrabajo={falsePermission}
            canEnviarTrabajo={falsePermission}
            canRechazarTrabajo={falsePermission}
            canVerMotivoRechazo={canVerMotivoRechazo}
            estaEnviadoAFacultad={falsePermission}
            onSolicitarConstancia={handleSolicitarConstancia}
            onAbrirVerMotivo={handleAbrirVerMotivo}
            onAbrirDocumentos={handleAbrirDocumentos}
            onEditar={noop}
            onEliminar={noop}
            onEnviar={noop}
            onEnviarAFacultad={noop}
            onAceptar={noop}
            onAbrirRechazar={noop}
            onAbrirFinalizar={noop}
          />
        </Suspense>
      )}

      {isVerMotivoModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <VerMotivoRechazoModal
            isOpen={isVerMotivoModalOpen}
            onClose={handleCerrarVerMotivo}
            trabajo={trabajoParaVerMotivo}
            canVerMotivoRechazo={canVerMotivoRechazo}
          />
        </Suspense>
      )}

      {isDocumentosModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <RecepcionDocumentosModal
            isOpen={isDocumentosModalOpen}
            onClose={handleCerrarDocumentos}
            trabajo={trabajoParaDocumentos}
            numeroPersonal={user?.numeroPersonal}
            readOnly={true}
          />
        </Suspense>
      )}

      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmText={confirmDialog.confirmText}
        cancelText={confirmDialog.cancelText}
        variant={confirmDialog.variant}
        onConfirm={confirmDialog.onConfirm}
        onCancel={handleCloseConfirmDialog}
      />

      <div className="w-full relative mt-6 select-none shrink-0">
        <div className="w-full h-4 sm:h-5 bg-[#003882]" />
        <div className="w-full h-1 sm:h-1.5 bg-white" />
        <div className="w-full h-10 sm:h-14 bg-[#22a353]" />
      </div>
    </div>
  );
};
