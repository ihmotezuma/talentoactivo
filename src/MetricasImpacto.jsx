import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

function MetricasImpacto() {
  const [m, setM] = useState(null)

  useEffect(() => {
    let activo = true
    async function cargar() {
      const { data, error } = await supabase.rpc('metricas_impacto')
      if (!activo || error) return
      setM(data)
    }
    cargar()
    return () => {
      activo = false
    }
  }, [])

  if (!m) return null

  const tasaCierre =
    m.apoyos_totales > 0 ? Math.round((m.apoyos_aprobados * 100) / m.apoyos_totales) : 0

  return (
    <section className="inicio-bloque">
      <h2>Impacto de TalentoActivo</h2>
      <p className="texto-suave">
        Indicadores acumulados de redistribución de carga y desarrollo de talento entre áreas.
      </p>

      <div className="semana-metricas">
        <div className="semana-tarjeta">
          <span className="texto-suave">Horas redistribuidas</span>
          <span className="semana-tarjeta-valor">{m.horas_redistribuidas} h</span>
        </div>
        <div className="semana-tarjeta">
          <span className="texto-suave">Apoyos completados</span>
          <span className="semana-tarjeta-valor">
            {m.apoyos_aprobados} / {m.apoyos_totales} ({tasaCierre} %)
          </span>
        </div>
        <div className="semana-tarjeta">
          <span className="texto-suave">Habilidades desarrolladas</span>
          <span className="semana-tarjeta-valor">{m.habilidades_ganadas}</span>
        </div>
        <div className="semana-tarjeta">
          <span className="texto-suave">Colaboración interáreas</span>
          <span className="semana-tarjeta-valor">
            {m.personas_apoyando} pers. · {m.areas_beneficiadas} áreas
          </span>
        </div>
      </div>
    </section>
  )
}

export default MetricasImpacto
