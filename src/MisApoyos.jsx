import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { SELECCION_TAREA } from './tareasComunes'

const COLUMNAS = [
  { id: 'asignada', titulo: 'Por hacer', desc: 'Nuevas o esperando inicio' },
  { id: 'en_curso', titulo: 'En curso', desc: 'Trabajando actualmente' },
  { id: 'en_revision', titulo: 'En revisión', desc: 'Enviadas para aprobación' },
  { id: 'aprobada', titulo: 'Terminadas', desc: 'Aprobadas y completadas' },
]

function formatearMinutos(min) {
  if (!min || min <= 0) return '0 min'
  const h = Math.floor(min / 60)
  const m = min % 60
  return h > 0 ? `${h} h ${m} min` : `${m} min`
}

function MisApoyos({
  usuario,
  onActualizarNotificaciones,
  busquedaTarea,
  onBusquedaTareaChange,
}) {
  const [disp, setDisp] = useState(null)
  const [tareas, setTareas] = useState(null)
  const [rechazando, setRechazando] = useState(null)
  const [motivo, setMotivo] = useState('')
  const [trabajando, setTrabajando] = useState(false)
  const [arrastradaId, setArrastradaId] = useState(null)
  const [columnaHover, setColumnaHover] = useState(null)
  const [filtroTipo, setFiltroTipo] = useState('todas')
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    const [d, t] = await Promise.all([
      supabase.rpc('mi_disponibilidad').maybeSingle(),
      supabase
        .from('tareas')
        .select(SELECCION_TAREA)
        .eq('asignada_a', usuario.id)
        .in('estado', ['asignada', 'en_curso', 'en_revision', 'aprobada'])
        .order('creada_en', { ascending: false }),
    ])
    setDisp(d.data ?? { disponible: false, porcentaje: null })
    if (t.error) {
      setError('No pudimos cargar tu tablero. Recarga la página en un momento.')
      setTareas([])
      return
    }
    setTareas(t.data ?? [])
  }, [usuario.id])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function ejecutar(llamada) {
    setTrabajando(true)
    setError('')
    const { error: err } = await llamada
    setTrabajando(false)
    if (err) {
      setError(err.message)
    } else {
      setRechazando(null)
      setMotivo('')
      if (onActualizarNotificaciones) onActualizarNotificaciones()
    }
    cargar()
  }

  async function moverAColumna(tarea, destino) {
    if (tarea.estado === destino) return
    if (tarea.estado === 'aprobada') {
      setError('Esta tarea ya fue aprobada por el jefe y no puede retrocederse.')
      return
    }
    if (destino === 'aprobada') {
      setError('Para completar una tarea, muévela primero a "En revisión" para que el jefe la apruebe.')
      return
    }
    await ejecutar(supabase.rpc('mover_tarea_kanban', { p_tarea: tarea.id, p_nuevo_estado: destino }))
  }

  if (tareas === null) return <p className="cargando">Cargando tablero…</p>

  const terminoBusqueda = busquedaTarea.trim().toLowerCase()
  const filtradas = tareas.filter((t) => {
    const coincideTipo = filtroTipo === 'todas' || t.tipo === filtroTipo
    const coincideNombre = (t.titulo ?? '').toLowerCase().includes(terminoBusqueda)
    return coincideTipo && coincideNombre
  })

  return (
    <section className="inicio-bloque">
      <div className="kanban-cabecera">
        <div>
          <h2>Mi tablero Kanban de tareas</h2>
          <p className="texto-suave">Arrastra las tarjetas entre columnas o usa los botones para avanzar tu trabajo.</p>
        </div>
        <div className="filtros-kanban">
          <button
            type="button"
            className={`chip-filtro ${filtroTipo === 'todas' ? 'activo' : ''}`}
            onClick={() => setFiltroTipo('todas')}
          >
            Todas ({tareas.length})
          </button>
          <button
            type="button"
            className={`chip-filtro ${filtroTipo === 'apoyo' ? 'activo' : ''}`}
            onClick={() => setFiltroTipo('apoyo')}
          >
            Apoyos ({tareas.filter((x) => x.tipo === 'apoyo').length})
          </button>
          <button
            type="button"
            className={`chip-filtro ${filtroTipo === 'regular' ? 'activo' : ''}`}
            onClick={() => setFiltroTipo('regular')}
          >
            Propias ({tareas.filter((x) => x.tipo === 'regular').length})
          </button>
        </div>
      </div>

      {disp?.disponible ? (
        <p className="estado-disp estado-disp-si">
          ● Esta semana apareces como <b>disponible</b> para recibir apoyos ({disp.porcentaje} % de actividad reciente; solo tú ves esto).
        </p>
      ) : (
        <p className="estado-disp">
          ● Carga habitual esta semana: <b>no apareces como disponible</b> para nuevos apoyos externos.
        </p>
      )}

      {error && <p className="aviso-error">{error}</p>}

      <div className="busqueda-kanban">
        <label htmlFor="busqueda-tarea">Buscar tarea</label>
        <input
          id="busqueda-tarea"
          type="search"
          placeholder="Escribe el nombre de una tarea..."
          value={busquedaTarea}
          onChange={(e) => onBusquedaTareaChange(e.target.value)}
        />
      </div>

      <div className="kanban-tablero">
        {COLUMNAS.map((col) => {
          const items = filtradas.filter((t) => t.estado === col.id)
          return (
            <div
              key={col.id}
              className={`kanban-columna ${columnaHover === col.id ? 'drop-activo' : ''}`}
              onDragOver={(e) => {
                e.preventDefault()
                setColumnaHover(col.id)
              }}
              onDragLeave={() => setColumnaHover(null)}
              onDrop={(e) => {
                e.preventDefault()
                setColumnaHover(null)
                const tarea = tareas.find((x) => x.id === arrastradaId)
                if (tarea) moverAColumna(tarea, col.id)
                setArrastradaId(null)
              }}
            >
              <div className="kanban-col-titulo">
                <div>
                  <strong>{col.titulo}</strong>
                  <span>{col.desc}</span>
                </div>
                <span className="kanban-contador">{items.length}</span>
              </div>

              <div className="kanban-lista">
                {items.length === 0 ? (
                  <p className="kanban-vacio">Sin tareas aquí</p>
                ) : (
                  items.map((t) => {
                    const bloqueada =
                      t.dependencia && !['en_revision', 'aprobada'].includes(t.dependencia.estado)
                    return (
                      <article
                        key={t.id}
                        className={`kanban-tarjeta ${bloqueada ? 'tarjeta-bloqueada' : ''}`}
                        draggable={t.estado !== 'aprobada'}
                        onDragStart={() => setArrastradaId(t.id)}
                        onDragEnd={() => {
                          setArrastradaId(null)
                          setColumnaHover(null)
                        }}
                      >
                        <div className="kanban-badges">
                          <span className={`badge-tipo ${t.tipo === 'apoyo' ? 'apoyo' : 'regular'}`}>
                            {t.tipo === 'apoyo' ? 'Apoyo' : 'Área'}
                          </span>
                          {t.proyecto?.nombre && (
                            <span className="badge-proyecto" title={t.proyecto.nombre}>
                              📁 {t.proyecto.nombre}
                            </span>
                          )}
                        </div>

                        <h3 className="kanban-card-titulo">{t.titulo}</h3>

                        {bloqueada && (
                          <div className="alerta-dependencia">
                            🔒 Esperando: <b>{t.dependencia.titulo}</b>
                          </div>
                        )}

                        {t.dependencia && !bloqueada && (
                          <div className="dependencia-lista">
                            ✓ Previa lista: {t.dependencia.titulo}
                          </div>
                        )}

                        <p className="kanban-meta">
                          {t.area?.nombre} · Est. {t.horas_estimadas} h · Invertido:{' '}
                          <b>{formatearMinutos(t.minutos_invertidos)}</b>
                          {t.cronometro_inicio && <span className="crono-vivo"> ● En curso</span>}
                        </p>

                        {/* Controles rápidos según columna */}
                        {t.estado === 'asignada' && rechazando !== t.id && (
                          <div className="kanban-acciones">
                            <button
                              type="button"
                              className="boton boton-chico"
                              disabled={trabajando || bloqueada}
                              onClick={() => moverAColumna(t, 'en_curso')}
                            >
                              {bloqueada ? 'Bloqueada' : 'Iniciar →'}
                            </button>
                            {t.tipo === 'apoyo' && (
                              <button
                                type="button"
                                className="boton-secundario"
                                disabled={trabajando}
                                onClick={() => setRechazando(t.id)}
                              >
                                Rechazar
                              </button>
                            )}
                          </div>
                        )}

                        {t.estado === 'asignada' && rechazando === t.id && (
                          <div className="rechazo">
                            <label htmlFor={`motivo-${t.id}`}>Motivo (opcional):</label>
                            <textarea
                              id={`motivo-${t.id}`}
                              value={motivo}
                              maxLength={300}
                              onChange={(e) => setMotivo(e.target.value)}
                            />
                            <div className="acciones">
                              <button
                                type="button"
                                className="boton boton-chico"
                                disabled={trabajando}
                                onClick={() =>
                                  ejecutar(
                                    supabase.rpc('responder_apoyo', {
                                      p_tarea: t.id,
                                      p_acepta: false,
                                      p_motivo: motivo,
                                    }),
                                  )
                                }
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                className="boton-secundario"
                                onClick={() => setRechazando(null)}
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        )}

                        {t.estado === 'en_curso' && (
                          <div className="kanban-acciones">
                            <button
                              type="button"
                              className={`boton-crono ${t.cronometro_inicio ? 'activo' : ''}`}
                              disabled={trabajando}
                              onClick={() =>
                                ejecutar(supabase.rpc('alternar_cronometro_tarea', { p_tarea: t.id }))
                              }
                            >
                              {t.cronometro_inicio ? '⏸ Pausar tiempo' : '▶ Medir tiempo'}
                            </button>
                            <button
                              type="button"
                              className="boton boton-chico"
                              disabled={trabajando}
                              onClick={() => moverAColumna(t, 'en_revision')}
                            >
                              Enviar a revisión →
                            </button>
                          </div>
                        )}

                        {t.estado === 'en_revision' && (
                          <p className="texto-suave kanban-nota">Esperando aprobación del jefe</p>
                        )}
                      </article>
                    )
                  })
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default MisApoyos