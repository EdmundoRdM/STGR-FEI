import React, { Suspense, lazy } from 'react';
import { FolderGit2, Users, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useMaestroLandingController } from '@/controllers/useMaestroLandingController';
import { ConfirmDialog } from '@/presentation/components/ConfirmDialog';
import { MaestroLandingHeader } from './components/MaestroLandingHeader';
import { TrabajosToolbar } from './components/TrabajosToolbar';
import { TrabajosTable } from './components/table';

const CoordinadorGruposView = lazy(() =>
  import('./components/coordinador/CoordinadorGruposView').then((m) => ({
    default: m.CoordinadorGruposView,
  }))
);
const TrabajoModalForm = lazy(() =>
  import('./TrabajoModalForm').then((m) => ({ default: m.TrabajoModalForm }))
);
const TrabajoDetalleModal = lazy(() =>
  import('./TrabajoDetalleModal').then((m) => ({ default: m.TrabajoDetalleModal }))
);
const VerMotivoRechazoModal = lazy(() =>
  import('./VerMotivoRechazoModal').then((m) => ({ default: m.VerMotivoRechazoModal }))
);
const RecepcionDocumentosModal = lazy(() =>
  import('../secretaria/RecepcionDocumentosModal').then((m) => ({
    default: m.RecepcionDocumentosModal,
  }))
);
const FinalizarTrabajoModal = lazy(() =>
  import('../secretaria/FinalizarTrabajoModal').then((m) => ({
    default: m.FinalizarTrabajoModal,
  }))
);
const GenerarActaModal = lazy(() =>
  import('../secretaria/GenerarActaModal').then((m) => ({ default: m.GenerarActaModal }))
);
const AsignarFolioModal = lazy(() =>
  import('../secretaria/AsignarFolioModal').then((m) => ({ default: m.AsignarFolioModal }))
);
const RechazarTrabajoModal = lazy(() =>
  import('../secretaria/RechazarTrabajoModal').then((m) => ({
    default: m.RechazarTrabajoModal,
  }))
);

const ModalLoadingFallback: React.FC = () => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs">
    <div className="bg-white rounded-2xl px-6 py-4 shadow-xl flex items-center gap-3">
      <Loader2 className="w-5 h-5 text-[#003882] animate-spin" />
      <span className="text-sm font-semibold text-slate-700">Cargando módulo...</span>
    </div>
  </div>
);

const TabLoadingFallback: React.FC = () => (
  <div className="bg-white rounded-2xl border border-slate-200 p-12 flex flex-col items-center justify-center gap-3">
    <Loader2 className="w-7 h-7 text-[#003882] animate-spin" />
    <span className="text-sm font-medium text-slate-600">Cargando grupos de la carrera...</span>
  </div>
);

export const MaestroLandingView: React.FC = () => {
  const { user, logout } = useAuth();
  const {
    trabajos,
    rawTrabajos,
    totalCount,
    isLoading,
    isError,
    searchTerm,
    setSearchTerm,
    statusFilter,
    setStatusFilter,
    statusCounts,
    carreraFilter,
    setCarreraFilter,
    carreraOptions,
    grupoFilter,
    setGrupoFilter,
    grupoOptions,
    totalCarreraCount,
    turnoFilter,
    setTurnoFilter,
    turnoOptions,
    totalRoleCount,
    isDocenteUser,
    isSecretariaUser,
    sortField,
    sortOrder,
    handleSort,
    isDetalleModalOpen,
    trabajoParaDetalle,
    handleAbrirDetalle,
    handleCerrarDetalle,
    handleEnviar,
    handleEliminar,
    handleEditar,
    handleRegistrar,
    handleAceptar,
    handleAbrirDocumentos,
    handleCerrarDocumentos,
    handleAbrirFinalizar,
    handleCerrarFinalizar,
    handleFinalizarSubmit,
    isSending,
    isDeleting,
    isValidating,
    isRejecting,
    isGenerandoActa,
    isFinalizando,
    refetch,

    activeTab,
    setActiveTab,
    isCoordinadorUser,
    coordinadorCarreraNombre,
    totalGruposCarrera,

    isModalOpen,
    trabajoToEdit,
    handleCloseModal,
    handleSaveTrabajo,
    isSaving,

    isFinalizarModalOpen,
    trabajoParaFinalizar,

    isRechazarModalOpen,
    trabajoParaRechazar,
    handleAbrirRechazar,
    handleCerrarRechazar,
    handleSolicitarConfirmacionRechazo,

    isVerMotivoModalOpen,
    trabajoParaVerMotivo,
    handleAbrirVerMotivo,
    handleCerrarVerMotivo,

    isGenerarActaModalOpen,
    trabajoParaActa,
    handleCerrarGenerarActa,
    handleGenerarActaSubmit,

    isAsignarFolioModalOpen,
    trabajoParaAsignarFolio,
    handleAbrirAsignarFolio,
    handleCerrarAsignarFolio,
    handleAsignarFolioSubmit,
    isAsignandoFolio,

    isDocumentosModalOpen,
    trabajoParaDocumentos,

    confirmDialog,
    handleCloseConfirmDialog,
    userIsDirectivo,
    isJefeCarreraUser,
    isSecretariaGrupoUser,

    jefeCarreraNombre,
    userNumeroPersonal,
    canSeeBorradores,
    userCanRegistrar,
    userCanRecibirDocumentos,
    canAdministrarDocumentosTrabajo,
    userCanFinalizarTrabajo,
    userCanValidarTrabajo,
    handleEnviarAFacultad,
    estaEnviadoAFacultad,
    userCanGenerarConstancia,
    handleSolicitarConstancia,
    canEditarTrabajo,
    canEliminarTrabajo,
    canEnviarTrabajo,
    canRechazarTrabajo,
    canVerMotivoRechazo,
    subtituloVista,
  } = useMaestroLandingController();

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

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 flex flex-col">
        <div className="text-left space-y-1 mb-6">
          <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold text-slate-900 tracking-tight">
            Sistema de gestión de trabajos recepcionales
          </h1>
          <p className="text-xs sm:text-sm font-medium text-slate-500">
            {subtituloVista}
          </p>
        </div>

        {isCoordinadorUser && (
          <div className="flex items-center justify-start mb-5 animate-fadeIn">
            <div className="inline-flex p-1 bg-slate-100 border border-slate-300/80 rounded-2xl shadow-xs">
              <button
                type="button"
                onClick={() => setActiveTab('trabajos')}
                className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  activeTab === 'trabajos'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                }`}
              >
                <FolderGit2 className="w-4 h-4 text-[#00873e]" />
                <span>Trabajos Recepcionales</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold ${
                    activeTab === 'trabajos'
                      ? 'bg-emerald-100 text-[#00873e]'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {totalCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('grupos')}
                className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  activeTab === 'grupos'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                }`}
              >
                <Users className="w-4 h-4 text-[#003882]" />
                <span>Grupos de la Carrera</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold ${
                    activeTab === 'grupos'
                      ? 'bg-blue-100 text-[#003882]'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {totalGruposCarrera}
                </span>
              </button>
            </div>
          </div>
        )}

        {isCoordinadorUser && activeTab === 'grupos' ? (
          <div className="animate-fadeIn">
            <Suspense fallback={<TabLoadingFallback />}>
              <CoordinadorGruposView />
            </Suspense>
          </div>
        ) : (
          <div className="space-y-4 animate-fadeIn">
            <TrabajosToolbar
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              statusCounts={statusCounts}
              carreraFilter={carreraFilter}
              onCarreraFilterChange={setCarreraFilter}
              carreraOptions={carreraOptions}
              isDocenteUser={isDocenteUser}
              grupoFilter={grupoFilter}
              onGrupoFilterChange={setGrupoFilter}
              grupoOptions={grupoOptions}
              totalCarreraCount={totalCarreraCount}
              showGrupoFilter={isDocenteUser || isCoordinadorUser}
              turnoFilter={turnoFilter}
              onTurnoFilterChange={setTurnoFilter}
              turnoOptions={turnoOptions}
              showTurnoFilter={isSecretariaUser || isSecretariaGrupoUser}
              totalRoleCount={totalRoleCount}
              hideCarreraFilter={isJefeCarreraUser || isCoordinadorUser}
              isPersonalAdmin={userIsDirectivo || isSecretariaGrupoUser}
              canSeeBorradores={canSeeBorradores}
              onRefresh={() => refetch()}
              userCanRegistrar={userCanRegistrar}
              onRegistrar={handleRegistrar}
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
              userCanRegistrar={userCanRegistrar}
            />
          </div>
        )}
      </main>

      {isDetalleModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <TrabajoDetalleModal
            isOpen={isDetalleModalOpen}
            onClose={handleCerrarDetalle}
            trabajo={trabajoParaDetalle}
            openedFromTab={statusFilter}
            isSecretariaGrupoUser={isSecretariaGrupoUser}
            userCanRecibirDocumentos={userCanRecibirDocumentos}
            userCanValidarTrabajo={userCanValidarTrabajo}
            userCanFinalizarTrabajo={userCanFinalizarTrabajo}
            userCanGenerarConstancia={userCanGenerarConstancia}
            canEditarTrabajo={canEditarTrabajo}
            canEliminarTrabajo={canEliminarTrabajo}
            canEnviarTrabajo={canEnviarTrabajo}
            canRechazarTrabajo={canRechazarTrabajo}
            canVerMotivoRechazo={canVerMotivoRechazo}
            estaEnviadoAFacultad={estaEnviadoAFacultad}
            onSolicitarConstancia={handleSolicitarConstancia}
            onAbrirVerMotivo={handleAbrirVerMotivo}
            onAbrirDocumentos={handleAbrirDocumentos}
            onEditar={handleEditar}
            onEliminar={handleEliminar}
            onEnviar={handleEnviar}
            onEnviarAFacultad={handleEnviarAFacultad}
            onAceptar={handleAceptar}
            onAbrirRechazar={handleAbrirRechazar}
            onAbrirFinalizar={handleAbrirFinalizar}
            onAbrirAsignarFolio={handleAbrirAsignarFolio}
          />
        </Suspense>
      )}

      {isModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <TrabajoModalForm
            isOpen={isModalOpen}
            onClose={handleCloseModal}
            onSave={handleSaveTrabajo}
            trabajoToEdit={trabajoToEdit}
            existingTrabajos={rawTrabajos}
            isLoading={isSaving}
          />
        </Suspense>
      )}

      {isGenerarActaModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <GenerarActaModal
            isOpen={isGenerarActaModalOpen}
            onClose={handleCerrarGenerarActa}
            trabajo={trabajoParaActa}
            onGenerar={handleGenerarActaSubmit}
            isLoading={isGenerandoActa}
          />
        </Suspense>
      )}

      {isAsignarFolioModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <AsignarFolioModal
            isOpen={isAsignarFolioModalOpen}
            onClose={handleCerrarAsignarFolio}
            trabajo={trabajoParaAsignarFolio}
            onGuardarFolio={handleAsignarFolioSubmit}
            isLoading={isAsignandoFolio}
          />
        </Suspense>
      )}

      {isFinalizarModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <FinalizarTrabajoModal
            isOpen={isFinalizarModalOpen}
            onClose={handleCerrarFinalizar}
            trabajo={trabajoParaFinalizar}
            onFinalizar={handleFinalizarSubmit}
            isLoading={isFinalizando}
          />
        </Suspense>
      )}

      {isRechazarModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <RechazarTrabajoModal
            isOpen={isRechazarModalOpen}
            onClose={handleCerrarRechazar}
            trabajo={trabajoParaRechazar}
            onSolicitarConfirmacion={handleSolicitarConfirmacionRechazo}
            isLoading={isRejecting}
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
            numeroPersonal={userNumeroPersonal}
            readOnly={!canAdministrarDocumentosTrabajo(trabajoParaDocumentos)}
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
        isLoading={isSending || isDeleting || isValidating || isRejecting || isGenerandoActa || isFinalizando}
      />

      <div className="w-full relative mt-6 select-none shrink-0">
        <div className="w-full h-4 sm:h-5 bg-[#003882]" />
        <div className="w-full h-1 sm:h-1.5 bg-white" />
        <div className="w-full h-10 sm:h-14 bg-[#22a353]" />
      </div>
    </div>
  );
};
