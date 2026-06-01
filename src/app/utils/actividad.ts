export interface DiaActividad {
  day: string;
  completed: number;
  logs?: string[];
}

export function actualizarActividadSemanal(
  actividadAnterior: any, 
  ultimaConexionISO: string | null,
  nuevoLog?: string
): DiaActividad[] {
  const hoy = new Date();
  // 0 = Dom, 1 = Lun, 2 = Mar, 3 = Mié, 4 = Jue, 5 = Vie, 6 = Sáb
  // Queremos el índice del arreglo: 0=Lun, 1=Mar, 2=Mié, 3=Jue, 4=Vie, 5=Sáb, 6=Dom
  const dayIndex = hoy.getDay() === 0 ? 6 : hoy.getDay() - 1;

  const defaultSemana: DiaActividad[] = [
    { day: "Lun", completed: 0, logs: [] },
    { day: "Mar", completed: 0, logs: [] },
    { day: "Mié", completed: 0, logs: [] },
    { day: "Jue", completed: 0, logs: [] },
    { day: "Vie", completed: 0, logs: [] },
    { day: "Sáb", completed: 0, logs: [] },
    { day: "Dom", completed: 0, logs: [] },
  ];

  // Comprobar si hay que resetear la semana (si la última conexión fue en una semana anterior)
  let esNuevaSemana = false;
  if (ultimaConexionISO) {
    const ultima = new Date(ultimaConexionISO);
    
    // Función para obtener el lunes de la semana de una fecha (a las 00:00:00)
    const getMonday = (d: Date) => {
      const copy = new Date(d);
      const day = copy.getDay() || 7; 
      if (day !== 1) copy.setHours(-24 * (day - 1));
      copy.setHours(0, 0, 0, 0);
      return copy.getTime();
    };
    
    if (getMonday(hoy) > getMonday(ultima)) {
      esNuevaSemana = true;
    }
  }

  // Validar si la actividad anterior es un arreglo válido de 7 elementos
  const esValida = Array.isArray(actividadAnterior) && actividadAnterior.length === 7;

  // Si es nueva semana o los datos no son válidos, empezamos de cero
  const nuevaActividad = (esNuevaSemana || !esValida) 
    ? [...defaultSemana.map(d => ({ ...d }))] 
    : [...actividadAnterior.map((d: any) => ({ ...d }))];

  // Incrementamos la lección en el día actual
  nuevaActividad[dayIndex].completed += 1;
  
  if (!nuevaActividad[dayIndex].logs) {
    nuevaActividad[dayIndex].logs = [];
  }
  
  if (nuevoLog) {
    nuevaActividad[dayIndex].logs!.push(nuevoLog);
    // Limitar a los últimos 15 para no saturar la base de datos
    if (nuevaActividad[dayIndex].logs!.length > 15) {
      nuevaActividad[dayIndex].logs!.shift();
    }
  }

  return nuevaActividad;
}
