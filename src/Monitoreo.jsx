import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { VERSION_POLITICA } from './textoPolitica'
import { ETIQUETA_ESTADO } from './tareasComunes'
import Politica from './Politica'

const formatoFecha = new Intl.DateTimeFormat('es', { dateStyle: 'long' })

function formatearHorasMin(min) {
  if (!min || min <= 0) return '0 min'
  const h = Math.floor(min / 60)
  const m = min % 60
  return h > 0 ? `${h} h ${m} min` : `${m} min`
}

function Monitoreo({ usuario }) {
  const [estado, setEstado] = useState('cargando')
  const [aceptadoEn, setAceptadoEn] = useState(null)
  const [metricas, setMetricas] = useState(null)
  const [leyendo, setLeyendo] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    async function cargar() {
      const [consRes, metRes] = await Promise.all([
        supabase
          .from('consentimientos')
          .select('aceptado_en')
          .eq('perfil_id', usuario.id)
          .eq('version', VERSION_POLITICA)
          .maybeSingle(),
        supabase.rpc('resumen_monitoreo_usuario'),
      ])
      if (!activo) return
      if (consRes.error) {
        setEstado('error')
      } else if (consRes.data) {
        setAceptadoEn(consRes.data.aceptado_en)
        setEstado('aceptado')
      } else {
        setEstado('pendiente')
      }
      if (metRes.data) setMetricas(metRes.data)
    }
    cargar()
    return () => {
      activo = false
    }
  }, [usuario.id])

  async function aceptar() {
    setGuardando(true)
    setError('')
    const { error: err } = await supabase
      .from('consentimientos')
      .insert({ perfil_id: usuario.id, version: VERSION_POLITICA })
    setGuardando(false)
    if (err && err.code !== '23505') {
      setError('No pudimos guardar tu aceptación.')
      return
    }
    setAceptadoEn(new Date().toISOString())
    setEstado('aceptado')
    setLeyendo(false)
  }

  if (leyendo) {
    return (
      <section className="inicio-bloque">
        <Politica onAceptar={aceptar} onCancelar={() => setLeyendo(false)} guardando={guardando} error={error} />
      </section>
    )
  }

  return (
    <>
      {metricas && (
        <section className="inicio-bloque">
          <h2>Tu monitoreo de tiempos y actividad</h2>
          <p className="texto-suave">
            Registro transparente de tu tiempo activo en el sistema y horas ejecutadas en tareas (solo tú y RR.HH. ven estas métricas).
          </p>

          <div className="resumen-tiempos-grid">
            <div className="tarjeta-tiempo">
              <span>Activo hoy en sistema</span>
              <strong>{formatearHorasMin(metricas.minutos_hoy)}</strong>
            </div>
            <div className="tarjeta-tiempo">
              <span>Activo esta semana</span>
              <strong>{formatearHorasMin(metricas.minutos_semana)}</strong>
            </div>
            <div className="tarjeta-tiempo">
              <span>Invertido en tareas</span>
              <strong>{formatearHorasMin(metricas.minutos_tareas)}</strong>
            </div>
          </div>

          {metricas.ultimos_dias?.length > 0 && (
            <div className="grafico-dias-bloque">
              <h3>Actividad diaria reciente (base 8 h laborales)</h3>
              <div className="barras-dias">
                {metricas.ultimos_dias.map((d) => (
                  <div key={d.dia} className="barra-dia-col">
                    <span className="barra-pct">{d.porcentaje_activo}%</span>
                    <div className="barra-tubo">
                      <div
                        className="barra-valor"
                        style={{ height: `${Math.min(100, d.porcentaje_activo)}%` }}
                      />
                    </div>
                    <span className="barra-fecha">{d.dia.slice(5)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {metricas.tareas?.length > 0 && (
            <div className="tabla-tiempos-bloque">
              <h3>Tiempo registrado por tarea asignada</h3>
              <div className="tabla-envoltorio">
                <table className="tabla-carga">
                  <thead>
                    <tr>
                      <th>Tarea</th>
                      <th>Tipo</th>
                      <th>Estado</th>
                      <th>Estimado</th>
                      <th>Tiempo real</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metricas.tareas.map((t) => (
                      <tr key={t.id}>
                        <td>{t.titulo}</td>
                        <td>{t.tipo === 'apoyo' ? 'Apoyo' : 'Propia'}</td>
                        <td>{ETIQUETA_ESTADO[t.estado]}</td>
                        <td>{t.horas_estimadas} h</td>
                        <td>
                          <b>{formatearHorasMin(t.minutos_invertidos)}</b>
                          {t.en_marcha && <span className="crono-vivo"> ● Corriendo</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      <section className="inicio-bloque">
        <h2>Agente de escritorio y política de privacidad</h2>
        {estado === 'cargando' && <p className="texto-suave">Cargando…</p>}
        {estado === 'error' && <p className="texto-suave">Recarga la página.</p>}
        {estado === 'pendiente' && (
          <>
            <p className="texto-suave">Mide solo tiempo activo e inactivo para equilibrar cargas. Nunca captura pantallas ni teclas.</p>
            <button type="button" className="boton" onClick={() => setLeyendo(true)}>Leer y aceptar política</button>
          </>
        )}
        {estado === 'aceptado' && (
          <>
            <p className="monitoreo-ok">✓ Política aceptada el {formatoFecha.format(new Date(aceptadoEn))}.</p>
            <div className="descargas-botones">
              <a className="boton" href="/TalentoActivo-Mac.zip" download>Descargar para Mac</a>
              <a className="boton" href="/TalentoActivo-Windows.zip" download>Descargar para Windows</a>
            </div>
            <details className="acordeon-instalacion">
              <summary>Ver instrucciones de instalación (Mac y Windows)</summary>
              <ol className="pasos-instalacion">
                <li><b>Mac:</b> arrastra <b>TalentoActivo</b> a Aplicaciones, ábrelo (Privacidad y seguridad → «Abrir de todos modos») e inicia sesión.</li>
                <li><b>Windows:</b> extrae el ZIP, abre <b>Iniciar-TalentoActivo.bat</b> para iniciar sesión y usa <b>Iniciar-Segundo-Plano.vbs</b> para ejecutarlo oculto.</li>
              </ol>
            </details>
          </>
        )}
      </section>
    </>
  )
}

export default Monitoreo