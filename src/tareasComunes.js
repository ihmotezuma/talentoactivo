export const SELECCION_TAREA =
  'id, titulo, descripcion, tipo, estado, horas_estimadas, minutos_invertidos, cronometro_inicio, ' +
  'proyecto_id, depende_de_tarea_id, creada_en, asignado_a_id:asignada_a, ' +
  'area:areas(nombre), ' +
  'creador:perfiles!tareas_creada_por_fkey(nombre), ' +
  'asignado:perfiles!tareas_asignada_a_fkey(nombre), ' +
  'proyecto:proyectos(id, nombre, cliente), ' +
  'dependencia:tareas!tareas_depende_de_tarea_id_fkey(id, titulo, estado), ' +
  'tarea_habilidades(habilidades(nombre))'

export const ETIQUETA_ESTADO = {
  publicada: 'Publicada',
  asignada: 'Por hacer',
  en_curso: 'En curso',
  en_revision: 'En revisión',
  aprobada: 'Terminada',
  cancelada: 'Cancelada',
}

// Escoge singular o plural según la cantidad: plural(1, 'tarea', 'tareas') → 'tarea'
export function plural(n, singular, plurales) {
  return n === 1 ? singular : plurales
}