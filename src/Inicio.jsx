import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Monitoreo from './Monitoreo'
import MisApoyos from './MisApoyos'
import MiSemana from './MiSemana'
import PanelJefe from './PanelJefe'
import SemanaEquipo from './SemanaEquipo'
import PanelRH from './PanelRH'
import MetricasImpacto from './MetricasImpacto'

const etiquetaRol = { empleado: 'Empleado', jefe: 'Jefe de área', rh: 'Recursos Humanos' }
const etiquetaNivel = { basico: 'Básico', intermedio: 'Intermedio', avanzado: 'Avanzado' }

function Inicio({ usuario }) {
  const [perfil, setPerfil] = useState(null)
  const [habilidades, setHabilidades] = useState([])
  const [agenteActivo, setAgenteActivo] = useState(false)
  const [toast, setToast] = useState('')
  const [problema, setProblema] = useState('')
  const [tab, setTab] = useState('principal')

  function mostrarToast(msg) {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }

  async function cargarHabilidades() {
    const { data: lista } = await supabase.from('perfil_habilidades').select('nivel, habilidades(nombre)').eq('perfil_id', usuario.id)
    setHabilidades(lista ?? [])
    mostrarToast('✓ Nueva habilidad añadida a tu perfil')
  }

  useEffect(() => {
    let activo = true
    async function cargar() {
      const { data, error } = await supabase.from('perfiles').select('nombre, cargo, rol, es_pasante, areas(nombre)').eq('id', usuario.id).single()
      if (!activo) return
      if (error) { setProblema('No pudimos cargar tu perfil.'); return }
      setPerfil(data)

      const hoy = new Date().toISOString().slice(0, 10)
      const [habRes, actRes] = await Promise.all([
        supabase.from('perfil_habilidades').select('nivel, habilidades(nombre)').eq('perfil_id', usuario.id),
        supabase.from('actividad_diaria').select('minutos_activos').eq('perfil_id', usuario.id).eq('fecha', hoy).maybeSingle(),
      ])
      if (!activo) return
      setHabilidades(habRes.data ?? [])
      setAgenteActivo((actRes.data?.minutos_activos ?? 0) > 0)
    }
    cargar()
    return () => { activo = false }
  }, [usuario.id])

  if (problema) return <p className="cargando">{problema}</p>
  if (!perfil) return <p className="cargando">Cargando…</p>

  const primerNombre = perfil.nombre.split(' ')[0]
  const pestanasPorRol = {
    empleado: [{ id: 'principal', label: 'Mis apoyos' }, { id: 'semana', label: 'Mi semana' }, { id: 'perfil', label: 'Mi perfil' }, { id: 'monitoreo', label: 'Monitoreo' }],
    jefe: [{ id: 'principal', label: 'Gestión de apoyos' }, { id: 'semana', label: 'Semana del equipo' }, { id: 'perfil', label: 'Mi perfil' }, { id: 'monitoreo', label: 'Monitoreo' }],
    rh: [{ id: 'principal', label: 'Panel de carga' }, { id: 'ia', label: 'Asistente IA' }, { id: 'impacto', label: 'Impacto' }, { id: 'perfil', label: 'Mi perfil' }, { id: 'monitoreo', label: 'Monitoreo' }],
  }
  const pestanas = pestanasPorRol[perfil.rol] ?? []

  return (
    <main className="inicio">
      <section className="inicio-saludo-compacto">
        <div>
          <h1>Hola, {primerNombre}</h1>
          <p>{perfil.cargo} · {perfil.areas?.nombre}</p>
        </div>
        <div className="encabezado-badges">
          <span className={`badge-agente ${agenteActivo ? 'activo' : ''}`} title="Estado del agente de monitoreo hoy">
            <span className="punto-agente" />
            {agenteActivo ? 'Agente activo hoy' : 'Sin actividad hoy'}
          </span>
          <span className="etiqueta-rol">{etiquetaRol[perfil.rol]}</span>
        </div>
      </section>

      <nav className="pestanas-nav" aria-label="Navegación principal">
        {pestanas.map((p) => (
          <button key={p.id} type="button" className={`pestana-btn ${tab === p.id ? 'activa' : ''}`} onClick={() => setTab(p.id)}>
            {p.label}
          </button>
        ))}
      </nav>

      {tab === 'principal' && (
        <>
          {perfil.rol === 'empleado' && <MisApoyos usuario={usuario} />}
          {perfil.rol === 'jefe' && <PanelJefe usuario={usuario} />}
          {perfil.rol === 'rh' && <PanelRH seccion="panel" onNotificar={mostrarToast} />}
        </>
      )}

      {tab === 'ia' && perfil.rol === 'rh' && <PanelRH seccion="ia" onNotificar={mostrarToast} />}

      {tab === 'semana' && (
        <>
          {perfil.rol === 'empleado' && <MiSemana usuario={usuario} onHabilidadGanada={cargarHabilidades} />}
          {perfil.rol === 'jefe' && <SemanaEquipo />}
        </>
      )}

      {tab === 'impacto' && perfil.rol === 'rh' && <MetricasImpacto />}

      {tab === 'perfil' && (
        <section className="inicio-bloque">
          <h2>Tus habilidades</h2>
          {habilidades.length === 0 ? <p className="texto-suave">Aún no hay habilidades registradas.</p> : (
            <ul className="habilidades">
              {habilidades.map((h) => <li key={h.habilidades.nombre}>{h.habilidades.nombre}<span>{etiquetaNivel[h.nivel]}</span></li>)}
            </ul>
          )}
        </section>
      )}

      {tab === 'monitoreo' && <Monitoreo usuario={usuario} />}

      {toast && <div className="toast-flotante" role="status">{toast}</div>}
    </main>
  )
}

export default Inicio
