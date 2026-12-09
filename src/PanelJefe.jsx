import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { ETIQUETA_ESTADO, SELECCION_TAREA } from './tareasComunes'

function PanelJefe({ usuario }) {
  const [tareas, setTareas] = useState(null)
  const [habilidades, setHabilidades] = useState([])
  const [proyectos, setProyectos] = useState([])
  const [escribiendo, setEscribiendo] = useState(false)
  const [recomendando, setRecomendando] = useState(null)
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    const [tRes, pRes] = await Promise.all([
      supabase
        .from('tareas')
        .select(SELECCION_TAREA)
        .eq('creada_por', usuario.id)
        .in('estado', ['publicada', 'asignada', 'en_curso', 'en_revision'])
        .order('creada_en', { ascending: false }),
      supabase
        .from('proyectos')
        .select('id, nombre')
        .neq('estado', 'completado')
        .order('nombre'),
    ])
    if (tRes.error) {
      setError('No pudimos cargar tus tareas. Recarga la página en un momento.')
      setTareas([])
      return
    }
    setTareas(tRes.data ?? [])
    setProyectos(pRes.data ?? [])
  }, [usuario.id])

  useEffect(() => {
    cargar()
    supabase
      .from('habilidades')
      .select('id, nombre')
      .order('nombre')
      .then(({ data }) => setHabilidades(data ?? []))
  }, [cargar])

  async function ejecutar(llamada) {
    setTrabajando(true)
    setError('')
    const { error: err } = await llamada
    setTrabajando(false)
    if (err) setError(err.message)
    setRecomendando(null)
    await cargar()
  }

  async function verRecomendaciones(id) {
    setError('')
    setRecomendando({ id, cargando: true })
    const { data, error: err } = await supabase.rpc('recomendar_candidatos', { p_tarea: id })
    if (err) {
      setError(err.message)
      setRecomendando(null)
      return
    }
    setRecomendando({ id, lista: data ?? [] })
  }

  if (tareas === null) return null

  const porAprobar = tareas.filter((t) => t.estado === 'en_revision' && t.asignado_a_id !== usuario.id)
  const apoyos = tareas.filter((t) => t.tipo === 'apoyo' && t.estado !== 'en_revision')

  return (
    <>
      {porAprobar.length > 0 && (
        <section className="inicio-bloque">
          <h2>Tareas por aprobar</h2>
          <ul className="tareas">
            {porAprobar.map((t) => (
              <li key={t.id} className="tarea">
                <div className="tarea-cabeza">
                  <b>{t.titulo}</b>
                  <span>
                    {t.tipo === 'apoyo' && <span className="etiqueta-estado etiqueta-apoyo">Apoyo de otra área</span>}{' '}
                    <span className="etiqueta-estado estado-en_revision">En revisión</span>
                  </span>
                </div>
                <p className="texto-suave">
                  Hecha por {t.asignado?.nombre} · {t.horas_estimadas} h estimadas
                  {t.proyecto?.nombre && <> · Proyecto: <b>{t.proyecto.nombre}</b></>}
                </p>
                <div className="acciones">
                  <button
                    type="button"
                    className="boton boton-chico"
                    disabled={trabajando}
                    onClick={() => ejecutar(supabase.rpc('aprobar_tarea', { p_tarea: t.id }))}
                  >
                    Aprobar entrega
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="inicio-bloque">
        <h2>Tareas de apoyo que pediste</h2>
        {error && <p className="aviso-error">{error}</p>}

        {!escribiendo && (
          <button type="button" className="boton boton-chico" onClick={() => setEscribiendo(true)}>
            + Publicar tarea de apoyo
          </button>
        )}
        {escribiendo && (
          <FormularioApoyo
            habilidades={habilidades}
            proyectos={proyectos}
            tareasPrevias={tareas}
            onCancelar={() => setEscribiendo(false)}
            onPublicada={async () => {
              setEscribiendo(false)
              await cargar()
            }}
          />
        )}

        {apoyos.length === 0 ? (
          <p className="texto-suave">No tienes tareas de apoyo abiertas.</p>
        ) : (
          <ul className="tareas">
            {apoyos.map((t) => (
              <li key={t.id} className="tarea">
                <div className="tarea-cabeza">
                  <b>{t.titulo}</b>
                  <span className={`etiqueta-estado estado-${t.estado}`}>{ETIQUETA_ESTADO[t.estado]}</span>
                </div>
                <p className="texto-suave">
                  {t.horas_estimadas} h estimadas
                  {t.asignado && <> · Asignada a {t.asignado.nombre}</>}
                  {t.proyecto?.nombre && <> · Proyecto: <b>{t.proyecto.nombre}</b></>}
                </p>
                {t.dependencia && (
                  <p className="texto-suave">
                    🔗 Depende de: <b>{t.dependencia.titulo}</b> ({ETIQUETA_ESTADO[t.dependencia.estado]})
                  </p>
                )}
                {t.tarea_habilidades.length > 0 && (
                  <p className="texto-suave">
                    Pide: {t.tarea_habilidades.map((x) => x.habilidades.nombre).join(', ')}
                  </p>
                )}

                {t.estado === 'publicada' && recomendando?.id !== t.id && (
                  <div className="acciones">
                    <button
                      type="button"
                      className="boton boton-chico"
                      onClick={() => verRecomendaciones(t.id)}
                    >
                      Ver recomendaciones
                    </button>
                    <button
                      type="button"
                      className="boton-secundario"
                      disabled={trabajando}
                      onClick={() => ejecutar(supabase.rpc('cancelar_apoyo', { p_tarea: t.id }))}
                    >
                      Cancelar tarea
                    </button>
                  </div>
                )}

                {t.estado === 'asignada' && (
                  <div className="acciones">
                    <button
                      type="button"
                      className="boton-secundario"
                      disabled={trabajando}
                      onClick={() => ejecutar(supabase.rpc('cancelar_apoyo', { p_tarea: t.id }))}
                    >
                      Cancelar tarea
                    </button>
                  </div>
                )}

                {recomendando?.id === t.id && (
                  <div className="recomendaciones">
                    {recomendando.cargando ? (
                      <p className="texto-suave">Buscando a las mejores personas…</p>
                    ) : recomendando.lista.length === 0 ? (
                      <p className="texto-suave">
                        Hoy no hay nadie disponible con esas habilidades en otras áreas.
                      </p>
                    ) : (
                      <ol>
                        {recomendando.lista.map((c) => (
                          <li key={c.perfil_id} className="candidato">
                            <div className="tarea-cabeza">
                              <b>{c.nombre}</b>
                              <span className="puntaje">{c.puntaje}/100</span>
                            </div>
                            <p className="texto-suave">
                              {c.cargo} · {c.area}
                            </p>
                            <ul className="motivos">
                              {c.motivos.map((m) => (
                                <li key={m}>{m}</li>
                              ))}
                            </ul>
                            <button
                              type="button"
                              className="boton boton-chico"
                              disabled={trabajando}
                              onClick={() =>
                                ejecutar(
                                  supabase.rpc('asignar_apoyo', { p_tarea: t.id, p_perfil: c.perfil_id }),
                                )
                              }
                            >
                              Asignar a {c.nombre.split(' ')[0]}
                            </button>
                          </li>
                        ))}
                      </ol>
                    )}
                    <button type="button" className="boton-secundario" onClick={() => setRecomendando(null)}>
                      Cerrar
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

function FormularioApoyo({ habilidades, proyectos, tareasPrevias, onCancelar, onPublicada }) {
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [horas, setHoras] = useState('4')
  const [proyectoId, setProyectoId] = useState('')
  const [dependeDe, setDependeDe] = useState('')
  const [elegidas, setElegidas] = useState([])
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  function alternar(id) {
    setElegidas((actual) => (actual.includes(id) ? actual.filter((x) => x !== id) : [...actual, id]))
  }

  async function enviar(e) {
    e.preventDefault()
    setEnviando(true)
    setError('')
    const { error: err } = await supabase.rpc('publicar_apoyo', {
      p_titulo: titulo,
      p_descripcion: descripcion,
      p_horas: Number(horas.replace(',', '.')),
      p_habilidades: elegidas,
      p_proyecto_id: proyectoId ? Number(proyectoId) : null,
      p_depende_de: dependeDe ? Number(dependeDe) : null,
    })
    setEnviando(false)
    if (err) {
      setError(err.message)
      return
    }
    onPublicada()
  }

  return (
    <form className="formulario-apoyo" onSubmit={enviar}>
      <label htmlFor="ap-titulo">Título</label>
      <input id="ap-titulo" value={titulo} maxLength={120} onChange={(e) => setTitulo(e.target.value)} required />

      <label htmlFor="ap-desc">Qué hay que hacer</label>
      <textarea id="ap-desc" value={descripcion} maxLength={500} onChange={(e) => setDescripcion(e.target.value)} />

      <div className="form-doble">
        <div>
          <label htmlFor="ap-horas">Horas estimadas</label>
          <input
            id="ap-horas"
            inputMode="decimal"
            value={horas}
            onChange={(e) => setHoras(e.target.value)}
            required
          />
        </div>
        <div>
          <label htmlFor="ap-proy">Proyecto asociado (opcional)</label>
          <select id="ap-proy" value={proyectoId} onChange={(e) => setProyectoId(e.target.value)}>
            <option value="">Sin proyecto específico</option>
            {proyectos.map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </div>
      </div>

      <label htmlFor="ap-dep">Depende de actividad previa (opcional — notificará al completarse)</label>
      <select id="ap-dep" value={dependeDe} onChange={(e) => setDependeDe(e.target.value)}>
        <option value="">Ninguna (puede iniciarse de inmediato)</option>
        {tareasPrevias.map((tp) => (
          <option key={tp.id} value={tp.id}>{tp.titulo}</option>
        ))}
      </select>

      <fieldset>
        <legend>Habilidades que se necesitan</legend>
        <div className="habilidades-elegir">
          {habilidades.map((h) => (
            <label key={h.id} className="casilla">
              <input type="checkbox" checked={elegidas.includes(h.id)} onChange={() => alternar(h.id)} />
              {h.nombre}
            </label>
          ))}
        </div>
      </fieldset>

      {error && <p className="aviso-error">{error}</p>}
      <div className="acciones">
        <button type="submit" className="boton boton-chico" disabled={enviando}>
          {enviando ? 'Publicando…' : 'Publicar'}
        </button>
        <button type="button" className="boton-secundario" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

export default PanelJefe