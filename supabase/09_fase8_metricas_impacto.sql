-- TalentoActivo · Fase 8: Indicadores de impacto para RR.HH.
create or replace function public.metricas_impacto()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_horas_redistribuidas numeric;
  v_apoyos_aprobados integer;
  v_apoyos_totales integer;
  v_habilidades_ganadas integer;
  v_personas_apoyando integer;
  v_areas_beneficiadas integer;
begin
  if public.mi_rol() is distinct from 'rh' then
    raise exception 'Solo disponible para Recursos Humanos.';
  end if;

  select
    coalesce(sum(horas_estimadas) filter (where estado = 'aprobada'), 0),
    count(*) filter (where estado = 'aprobada'),
    count(*) filter (where estado <> 'cancelada'),
    count(distinct asignada_a) filter (where estado = 'aprobada'),
    count(distinct area_id) filter (where estado = 'aprobada')
  into
    v_horas_redistribuidas,
    v_apoyos_aprobados,
    v_apoyos_totales,
    v_personas_apoyando,
    v_areas_beneficiadas
  from public.tareas
  where tipo = 'apoyo';

  select count(*)
  into v_habilidades_ganadas
  from public.tareas t
  join public.tarea_habilidades th on th.tarea_id = t.id
  where t.tipo = 'apoyo'
    and t.estado = 'aprobada';

  return jsonb_build_object(
    'horas_redistribuidas', v_horas_redistribuidas,
    'apoyos_aprobados', v_apoyos_aprobados,
    'apoyos_totales', v_apoyos_totales,
    'habilidades_ganadas', v_habilidades_ganadas,
    'personas_apoyando', v_personas_apoyando,
    'areas_beneficiadas', v_areas_beneficiadas
  );
end;
$$;
