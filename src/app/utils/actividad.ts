export interface DiaActividad {
  day: string;
  completed: number;
  logs?: string[];
}

export interface HistorialActividad {
  version: "v2";
  semanas: Record<string, DiaActividad[]>;
}

// Función para obtener la fecha del lunes de una semana en formato YYYY-MM-DD
export function getMondayString(d: Date | string): string {
  const date = new Date(d);
  const day = date.getDay() || 7; 
  if (day !== 1) date.setHours(-24 * (day - 1));
  
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const dom = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${dom}`;
}

export function actualizarActividadSemanal(
  actividadAnterior: any, 
  ultimaConexionISO: string | null,
  nuevoLog?: string
): HistorialActividad {
  const hoy = new Date();
  const dayIndex = hoy.getDay() === 0 ? 6 : hoy.getDay() - 1;

  const defaultSemana = (): DiaActividad[] => [
    { day: "Lun", completed: 0, logs: [] },
    { day: "Mar", completed: 0, logs: [] },
    { day: "Mié", completed: 0, logs: [] },
    { day: "Jue", completed: 0, logs: [] },
    { day: "Vie", completed: 0, logs: [] },
    { day: "Sáb", completed: 0, logs: [] },
    { day: "Dom", completed: 0, logs: [] },
  ];

  const mondayStr = getMondayString(hoy);

  let historial: HistorialActividad;

  // Migración o inicialización
  if (!actividadAnterior || !actividadAnterior.version || actividadAnterior.version !== "v2") {
    historial = {
      version: "v2",
      semanas: {}
    };
    
    // Si había datos viejos (v1), los guardamos en la semana de su última conexión
    if (Array.isArray(actividadAnterior) && actividadAnterior.length === 7 && ultimaConexionISO) {
      const ultimaMonday = getMondayString(ultimaConexionISO);
      historial.semanas[ultimaMonday] = [...actividadAnterior.map((d: any) => ({ ...d }))];
    }
  } else {
    // Clonación profunda básica
    historial = JSON.parse(JSON.stringify(actividadAnterior));
  }

  // Asegurarnos de que la semana actual exista
  if (!historial.semanas[mondayStr]) {
    historial.semanas[mondayStr] = defaultSemana();
  }

  // Modificamos el día de hoy
  const semanaActual = historial.semanas[mondayStr];
  semanaActual[dayIndex].completed += 1;
  
  if (!semanaActual[dayIndex].logs) {
    semanaActual[dayIndex].logs = [];
  }
  
  if (nuevoLog) {
    semanaActual[dayIndex].logs!.push(nuevoLog);
    if (semanaActual[dayIndex].logs!.length > 15) {
      semanaActual[dayIndex].logs!.shift();
    }
  }

  return historial;
}

