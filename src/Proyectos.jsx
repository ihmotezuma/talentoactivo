import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { ETIQUETA_ESTADO, SELECCION_TAREA } from './tareasComunes'

function Proyectos({ perfil }) {
  const [proyectos, setProyectos] = useState(null)
  const [tareas, setTareas] = useState([])
  const [seleccionado, setSeleccionado] = useState(null)
  const [creando, setCreando] = useState(false)
  const [nombre, setNombre] = useState('')
  const [cliente, setCliente] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [fechaEntrega, setFechaEntrega] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    const [pRes, tRes] = await Promise.all([
      supabase
        .from('proyectos')
        .select('id, nombre, descripcion, cliente, estado, fecha_entrega, area:areas(nombre), lider:perfiles!proyectos_lider_id_fkey(nombre)')
        .order('creado_en', { ascending: false }),
      supabase
        .from('tareas')
        .select(SELECCION_TAREA)
        .not('proyecto_id', 'is', null)
        .neq('estado', 'cancelada')
        .order('id', { ascending: true }),
    ])

    if (pRes.error) {
      setError('No pudimos cargar los proyectos.')
      setProyectos([])
      return
    }
    setProyectos(pRes.data ?? [])
    setTareas(tRes.data ?? [])
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function crearProyecto(e) {
    e.preventDefault()
    setGuardando(true)
    setError('')
    const { error: err } = await supabase.rpc('crear_proyecto', {
      p_nombre: nombre,
      p_descripcion: descripcion,
      p_cliente: cliente,
      p_fecha_entrega: fechaEntrega || null,
    })
    setGuardando(false)
    if (err) {
      setError(err.message)
      return
    }
    setNombre('')
    setCliente('')
    setDescripcion('')
    setFechaEntrega('')
    setCreando(false)
    cargar()
  }

  if (proyectos === null) return <p className="cargando">Cargando proyectos…</p>

  const puedeCrear = perfil.rol === 'jefe' || perfil.rol === 'rh'

  return (
    <section className="inicio-bloque">
      <div className="kanban-cabecera">
        <div>
          <h2>Módulo de Proyectos</h2>
          <p className="texto-suave">
            Avance consolidado por proyecto, tareas vinculadas y cadena de dependencias entre áreas.
          </p>
        </div>
        {puedeCrear && !creando && (
          <button type="button" className="boton boton-chico" onClick={() => setCreando(true)}>
            + Nuevo proyecto
          </button>
        )}
      </div>

      {error && <p className="aviso-error">{error}</p>}

      {creando && (
        <form className="formulario-apoyo" onSubmit={crearProyecto}>
          <label htmlFor="proy-nombre">Nombre del proyecto</label>
          <input
            id="proy-nombre"
            value={nombre}
            maxLength={120}
            placeholder="Ej. Estudio de Satisfacción Cliente Bancario"
            onChange={(e) => setNombre(e.target.value)}
            required
          />

          <label htmlFor="proy-cliente">Cliente o área patrocinadora</label>
          <input
            id="proy-cliente"
            value={cliente}
            maxLength={100}
            placeholder="Ej. Banco Mercantil / Interno"
            onChange={(e) => setCliente(e.target.value)}
          />

          <label htmlFor="proy-desc">Objetivo y alcance</label>
          <textarea
            id="proy-desc"
            value={descripcion}
            maxLength={400}
            onChange={(e) => setDescripcion(e.target.value)}
          />

          <label htmlFor="proy-fecha">Fecha objetivo de entrega</label>
          <input
            id="proy-fecha"
            type="date"
            value={fechaEntrega}
            onChange={(e) => setFechaEntrega(e.target.value)}
          />

          <div className="acciones">
            <button type="submit" className="boton boton-chico" disabled={guardando}>
              {guardando ? 'Creando…' : 'Guardar proyecto'}
            </button>
            <button type="button" className="boton-secundario" onClick={() => setCreando(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {proyectos.length === 0 ? (
        <p className="texto-suave">Aún no hay proyectos registrados.</p>
      ) : (
        <div className="proyectos-grid">
          {proyectos.map((p) => {
            const tareasProy = tareas.filter((t) => t.proyecto_id === p.id)
            const completadas = tareasProy.filter((t) => t.estado === 'aprobada').length
            const enRevision = tareasProy.filter((t) => t.estado === 'en_revision').length
            const total = tareasProy.length
            const porcentaje = total > 0 ? Math.round(((completadas + enRevision * 0.5) / total) * 100) : 0
            const horasTotales = tareasProy.reduce((acc, t) => acc + Number(t.horas_estimadas || 0), 0)
            const abierto = seleccionado === p.id

            return (
              <article key={p.id} className="proyecto-card">
                <div className="tarea-cabeza">
                  <div>
                    <span className="badge-area-proy">{p.area?.nombre}</span>
                    {p.cliente && <span className="texto-suave"> · Cliente: {p.cliente}</span>}
                    <h3 className="proyecto-titulo">{p.nombre}</h3>
                  </div>
                  <span className="proyecto-pct">{porcentaje}%</span>
                </div>

                {p.descripcion && <p className="texto-suave">{p.descripcion}</p>}

                <div className="barra-progreso-fondo" role="progressbar" aria-valuenow={porcentaje} aria-valuemin={0} aria-valuemax={100}>
                  <div className="barra-progreso-relleno" style={{ width: `${porcentaje}%` }} />
                </div>

                <div className="proyecto-metricas">
                  <span><b>{completadas}/{total}</b> tareas aprobadas</span>
                  <span><b>{horasTotales} h</b> planificadas</span>
                  <span>Líder: {p.lider?.nombre}</span>
                  {p.fecha_entrega && <span>Entrega: {p.fecha_entrega}</span>}
                </div>

                <div className="acciones">
                  <button
                    type="button"
                    className="boton-secundario"
                    onClick={() => setSeleccionado(abierto ? null : p.id)}
                  >
                    {abierto ? 'Ocultar actividades' : `Ver ${total} actividades del proyecto`}
                  </button>
                </div>

                {abierto && (
                  <div className="proyecto-detalle">
                    {tareasProy.length === 0 ? (
                      <p className="texto-suave">Este proyecto aún no tiene tareas asociadas.</p>
                    ) : (
                      <ul className="lista-actividades-proy">
                        {tareasProy.map((t) => (
                          <li key={t.id} className="actividad-proy-item">
                            <div>
                              <strong>{t.titulo}</strong>
                              <span className="texto-suave">
                                {' '}· {t.tipo === 'apoyo' ? 'Apoyo externo' : 'Equipo interno'}
                                {t.asignado?.nombre ? ` (${t.asignado.nombre})` : ' (Sin asignar)'}
                                {' '}· {t.horas_estimadas} h
                              </span>
                              {t.dependencia && (
                                <div className="dep-tag">
                                  🔗 Depende de: <b>{t.dependencia.titulo}</b> ({ETIQUETA_ESTADO[t.dependencia.estado]})
                                </div>
                              )}
                            </div>
                            <span className={`etiqueta-estado estado-${t.estado}`}>
                              {ETIQUETA_ESTADO[t.estado]}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default Proyectos