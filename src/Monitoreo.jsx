import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { VERSION_POLITICA } from './textoPolitica'
import Politica from './Politica'

const formatoFecha = new Intl.DateTimeFormat('es', {
  dateStyle: 'long',
})

function Monitoreo({ usuario }) {
  const [estado, setEstado] = useState('cargando')
  const [aceptadoEn, setAceptadoEn] = useState(null)
  const [leyendo, setLeyendo] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    async function cargar() {
      const { data, error: err } = await supabase
        .from('consentimientos')
        .select('aceptado_en')
        .eq('perfil_id', usuario.id)
        .eq('version', VERSION_POLITICA)
        .maybeSingle()
      if (!activo) return
      if (err) {
        setEstado('error')
      } else if (data) {
        setAceptadoEn(data.aceptado_en)
        setEstado('aceptado')
      } else {
        setEstado('pendiente')
      }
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
      setError('No pudimos guardar tu aceptación. Inténtalo de nuevo.')
      return
    }
    setAceptadoEn(new Date().toISOString())
    setEstado('aceptado')
    setLeyendo(false)
  }

  if (leyendo) {
    return (
      <section className="inicio-bloque">
        <Politica
          onAceptar={aceptar}
          onCancelar={() => setLeyendo(false)}
          guardando={guardando}
          error={error}
        />
      </section>
    )
  }

  return (
    <section className="inicio-bloque">
      <h2>Monitoreo de actividad</h2>

      {estado === 'cargando' && <p className="texto-suave">Cargando…</p>}

      {estado === 'error' && (
        <p className="texto-suave">No pudimos revisar tu consentimiento. Recarga la página.</p>
      )}

      {estado === 'pendiente' && (
        <>
          <p className="texto-suave">
            Mide únicamente tiempo activo e inactivo para equilibrar cargas. Nunca captura pantallas, teclas ni páginas web.
          </p>
          <button type="button" className="boton" onClick={() => setLeyendo(true)}>
            Leer y aceptar política
          </button>
        </>
      )}

      {estado === 'aceptado' && (
        <>
          <p className="monitoreo-ok">
            ✓ Política aceptada el {formatoFecha.format(new Date(aceptadoEn))}.
          </p>

          <div className="descargas-botones">
            <a className="boton" href="/TalentoActivo-Mac.zip" download>
              Descargar para Mac
            </a>
            <a className="boton" href="/TalentoActivo-Windows.zip" download>
              Descargar para Windows
            </a>
          </div>

          <details className="acordeon-instalacion">
            <summary>Ver instrucciones de instalación (Mac y Windows)</summary>
            <ol className="pasos-instalacion">
              <li>
                <b>Mac:</b> arrastra <b>TalentoActivo</b> a Aplicaciones, ábrelo (en Privacidad y seguridad pulsa «Abrir de todos modos») e inicia sesión.
              </li>
              <li>
                <b>Windows:</b> extrae el ZIP, abre <b>Iniciar-TalentoActivo.bat</b> para iniciar sesión y luego usa <b>Iniciar-Segundo-Plano.vbs</b> si deseas ejecutarlo oculto.
              </li>
            </ol>
          </details>
        </>
      )}
    </section>
  )
}

export default Monitoreo
