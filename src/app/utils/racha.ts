export function calcularNuevaRacha(ultimaConexionIso: string | null, rachaActual: number = 0): number {
  if (!ultimaConexionIso) return 1;

  const hoy = new Date();
  const diaSemanaHoy = hoy.getDay(); // 0 = Domingo, 1 = Lunes, ..., 6 = Sábado

  // Si hoy es fin de semana (sábado o domingo), la racha no se incrementa ni se rompe.
  if (diaSemanaHoy === 0 || diaSemanaHoy === 6) {
    return Math.max(rachaActual, 0);
  }

  const normalizeDate = (d: Date) => {
    const nd = new Date(d);
    nd.setHours(0, 0, 0, 0);
    return nd;
  };

  const hoyNorm = normalizeDate(hoy);
  const ultimaNorm = normalizeDate(new Date(ultimaConexionIso));
  const diffDaysExact = Math.round((hoyNorm.getTime() - ultimaNorm.getTime()) / (1000 * 60 * 60 * 24));

  // Si ya se conectó hoy, la racha se mantiene igual (mínimo 1)
  if (diffDaysExact === 0) {
    return Math.max(rachaActual, 1);
  }

  // Si hoy es Lunes (1), el día hábil anterior fue el Viernes (hace 3 días).
  // Si jugó el sábado o domingo, diffDaysExact será 1 o 2, lo cual también es válido.
  let diasValidosParaContinuar = 1;
  if (diaSemanaHoy === 1) {
    diasValidosParaContinuar = 3; 
  }

  if (diffDaysExact > 0 && diffDaysExact <= diasValidosParaContinuar) {
    return rachaActual + 1;
  }

  // Si pasó más tiempo, la racha se reinicia a 1
  return 1;
}
