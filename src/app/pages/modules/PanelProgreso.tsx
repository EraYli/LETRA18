import { Link, useParams } from "react-router";
import { useAuth } from "../../contexts/AuthContext";
import { motion } from "motion/react";
import { useEffect, useState, useMemo } from "react";
import { supabase } from "../../../supabaseClient";
import DinoLettersBg from "../../components/DinoLettersBg";
import { getMondayString } from "../../utils/actividad";

interface Progreso {
  letras_dominadas: string[];
  nivel_actual: number;
  puntuacion_total: number;
  ultima_conexion: string;
  racha_dias: number;
  actividad_semanal: { day: string; completed: number; logs?: string[] }[];
  progreso_desafios?: number;
  nivel_actual_desafios?: number;
}

interface Logro {
  id: string;
  nombre_logro: string;
  icono: string;
  fecha_ganado: string;
}

interface Perfil {
  nombre_completo: string;
  fecha_registro?: string;
}

export default function PanelProgreso() {
  const { user } = useAuth();
  const { studentId } = useParams();
  const isTutorView = !!studentId;
  const targetId = studentId || user?.id;

  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [progreso, setProgreso] = useState<Progreso | null>(null);
  const [logros, setLogros] = useState<Logro[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<{ day: string; logs?: string[]; completed: number } | null>(null);
  const [semanasDesdeRegistro, setSemanasDesdeRegistro] = useState(1);
  const [viewingWeekOffset, setViewingWeekOffset] = useState(0);
  const [rawActividades, setRawActividades] = useState<any[]>([]);

  useEffect(() => {
    if (!targetId) return;

    const fetchData = async () => {
      const { data: perfilData } = await supabase
        .from('perfiles')
        .select('nombre_completo, fecha_registro')
        .eq('id', targetId)
        .single();

      if (perfilData) {
        setPerfil(perfilData);
        if (perfilData.fecha_registro) {
          const fechaReg = new Date(perfilData.fecha_registro);
          const ahora = new Date();
          
          const getMonday = (d: Date) => {
            const date = new Date(d);
            const day = date.getDay() || 7; 
            if (day !== 1) date.setHours(-24 * (day - 1));
            date.setHours(0, 0, 0, 0);
            return date;
          };

          const mondayReg = getMonday(fechaReg);
          const mondayNow = getMonday(ahora);
          
          const msPorSemana = 1000 * 60 * 60 * 24 * 7;
          const difMs = mondayNow.getTime() - mondayReg.getTime();
          const semanas = Math.round(difMs / msPorSemana) + 1;
          setSemanasDesdeRegistro(Math.max(1, semanas));
        }
      }

      const { data: modulos } = await supabase
        .from('modulos')
        .select('id, titulo');

      const { data: progresoData } = await supabase
        .from('progreso_usuarios')
        .select('modulo_id, letras_dominadas, nivel_actual, puntuacion_total, ultima_conexion, racha_dias, actividad_semanal')
        .eq('usuario_id', targetId);

      if (progresoData && progresoData.length > 0) {
        const todasLetras = [...new Set(progresoData.flatMap(p => p.letras_dominadas || []))];
        const puntuacionTotal = progresoData.reduce((sum, p) => sum + (p.puntuacion_total || 0), 0);
        const nivelMax = Math.max(...progresoData.map(p => p.nivel_actual || 1));
        const rachaMax = Math.max(...progresoData.map(p => p.racha_dias || 0));
        const ultimaConexion = progresoData.sort((a, b) =>
          new Date(b.ultima_conexion).getTime() - new Date(a.ultima_conexion).getTime()
        )[0].ultima_conexion;

        const desafiosModulo = modulos?.find(m => m.titulo === "Desafíos de Ortografía");
        const progDesafios = progresoData.find(p => p.modulo_id === desafiosModulo?.id);
        const nivelDesafios = progDesafios?.nivel_actual || 1;
        const completedLevelsDesafios = Math.max(0, nivelDesafios - 1);
        const porcentajeDesafios = Math.min(Math.round((completedLevelsDesafios / 3) * 100), 100);

        setRawActividades(progresoData.map(p => p.actividad_semanal));

        setProgreso({
          letras_dominadas: todasLetras,
          nivel_actual: nivelMax,
          puntuacion_total: puntuacionTotal,
          ultima_conexion: ultimaConexion,
          racha_dias: rachaMax,
          actividad_semanal: [],
          progreso_desafios: porcentajeDesafios,
          nivel_actual_desafios: nivelDesafios,
        });
      } else {
        setRawActividades([]);
        setProgreso({
          letras_dominadas: [],
          nivel_actual: 1,
          puntuacion_total: 0,
          ultima_conexion: new Date().toISOString(),
          racha_dias: 0,
          actividad_semanal: [],
          progreso_desafios: 0,
          nivel_actual_desafios: 1,
        });
      }

      const { data: logrosData } = await supabase
        .from('logros_medallas')
        .select('id, nombre_logro, icono, fecha_ganado')
        .eq('usuario_id', targetId)
        .order('fecha_ganado', { ascending: false });

      if (logrosData) setLogros(logrosData);

      setLoading(false);
    };

    fetchData();
  }, [targetId]);

  const visibleActivity = useMemo(() => {
    const base = [
      { day: "Lun", completed: 0, logs: [] as string[] },
      { day: "Mar", completed: 0, logs: [] as string[] },
      { day: "Mié", completed: 0, logs: [] as string[] },
      { day: "Jue", completed: 0, logs: [] as string[] },
      { day: "Vie", completed: 0, logs: [] as string[] },
    ];

    rawActividades.forEach(act_sem => {
      if (!act_sem) return;

      let weekArray: any[] = [];
      if (Array.isArray(act_sem)) {
        if (viewingWeekOffset === 0) {
          weekArray = act_sem;
        }
      } else if (act_sem.version === "v2" && act_sem.semanas) {
        const targetDate = new Date();
        targetDate.setDate(targetDate.getDate() - viewingWeekOffset * 7);
        const targetMonday = getMondayString(targetDate);
        weekArray = act_sem.semanas[targetMonday] || [];
      }

      weekArray.forEach((act: any, i: number) => {
        if (base[i]) {
          base[i].completed += act.completed || 0;
          if (act.logs && Array.isArray(act.logs)) {
            base[i].logs.push(...act.logs);
          }
        }
      });
    });

    return base;
  }, [rawActividades, viewingWeekOffset]);

  const dateRangeString = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - viewingWeekOffset * 7);
    
    const day = d.getDay() || 7;
    const monday = new Date(d);
    monday.setDate(d.getDate() - day + 1);
    
    const friday = new Date(monday);
    friday.setDate(monday.getDate() + 4);

    const formatOptions: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
    const strMonday = monday.toLocaleDateString('es-ES', formatOptions).replace('.', '');
    const strFriday = friday.toLocaleDateString('es-ES', formatOptions).replace('.', '');

    return `${strMonday} - ${strFriday}`;
  }, [viewingWeekOffset]);

  const alphabet = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ".split("");
  const learnedLetters = progreso?.letras_dominadas || [];
  const totalLetters = 27;

  const generalProgress = progreso
    ? Math.round(((learnedLetters.length / totalLetters) * 100 + (progreso.progreso_desafios || 0)) / 2)
    : 0;

  const getNivel = (progresoGen: number) => {
    if (progresoGen < 25) return "Explorador";
    if (progresoGen < 60) return "Aventurero";
    if (progresoGen < 90) return "Campeón";
    return "Maestro";
  };

  const maxActivity = Math.max(...visibleActivity.map(d => d.completed), 1);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#c7f2a4] via-[#bae6fd] to-[#e9d5ff] flex items-center justify-center">
        <p className="font-['Fredoka_One',cursive] text-[1.5rem] text-[#6B21A8]">Cargando progreso... 🦕</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#c7f2a4] via-[#bae6fd] to-[#e9d5ff] relative overflow-hidden">
      <DinoLettersBg />

      {/* Header */}
      <header className="bg-white shadow-[0_2px_12px_rgba(107,33,168,0.10)] px-3 sm:px-4 md:px-8 py-3 md:py-4 relative z-10">
        <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-y-2 gap-x-2 md:gap-3">
          <Link to={isTutorView ? "/dashboard/tutor" : "/dashboard/nino"} className="flex items-center gap-1.5 md:gap-2 no-underline shrink-0">
            <span className="text-[1.3rem] md:text-[2rem]">🦕</span>
            <span className="font-['Fredoka_One',cursive] text-[1.1rem] md:text-[1.5rem] text-[#6B21A8]">
              LETRA<span className="text-[#16A34A]">SAURIO</span>
            </span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3 md:gap-4 shrink-0">
            <Link
              to={isTutorView ? "/dashboard/tutor" : "/dashboard/nino"}
              className="flex items-center justify-center bg-white border-2 border-[#6B21A8] text-[#6B21A8] font-bold hover:bg-[#6B21A8] hover:text-white transition-colors no-underline text-[0.75rem] md:text-[0.9rem] px-3 py-1 md:px-4 md:py-1.5 rounded-full whitespace-nowrap"
            >
              Inicio
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-[1200px] mx-auto px-4 md:px-8 py-6 md:py-12 relative z-10">
        {/* Header Card */}
        <div className="bg-gradient-to-br from-[#F97316] to-[#FDE68A] text-gray-800 rounded-[20px] md:rounded-[28px] p-5 md:p-8 mb-6 md:mb-8 shadow-[0_8px_30px_rgba(249,115,22,0.2)]">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
            <div>
              <h1 className="font-['Fredoka_One',cursive] text-[1.6rem] md:text-[2.5rem] mb-1 md:mb-2 leading-tight">
                🏆 Panel de Progreso
              </h1>
              <p className="text-[0.95rem] md:text-[1.2rem] font-bold">
                {perfil?.nombre_completo || user?.name} • Nivel: {getNivel(generalProgress)}
              </p>
            </div>
            <div className="text-[3.5rem] md:text-[4rem] leading-none">🦖</div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4 mb-6 md:mb-8">
          <motion.div whileHover={{ scale: 1.05 }} className="bg-white rounded-[16px] md:rounded-[20px] p-3 md:p-5 shadow-[0_4px_20px_rgba(107,33,168,0.08)] text-center">
            <div className="text-[2rem] md:text-[2.5rem] mb-1 md:mb-2">📚</div>
            <p className="font-['Fredoka_One',cursive] text-[1.4rem] md:text-[1.8rem] text-[#6B21A8]">
              {learnedLetters.length}/{totalLetters}
            </p>
            <p className="font-bold text-gray-600 text-[0.7rem] md:text-sm leading-tight mt-1">Letras aprendidas</p>
          </motion.div>

          <motion.div whileHover={{ scale: 1.05 }} className="bg-white rounded-[16px] md:rounded-[20px] p-3 md:p-5 shadow-[0_4px_20px_rgba(107,33,168,0.08)] text-center">
            <div className="text-[2rem] md:text-[2.5rem] mb-1 md:mb-2">✍️</div>
            <p className="font-['Fredoka_One',cursive] text-[1.4rem] md:text-[1.8rem] text-[#16A34A]">
              {progreso?.progreso_desafios || 0}%
            </p>
            <p className="font-bold text-gray-600 text-[0.7rem] md:text-sm leading-tight mt-1">Desafíos Ortografía</p>
          </motion.div>

          <motion.div whileHover={{ scale: 1.05 }} className="bg-white rounded-[16px] md:rounded-[20px] p-3 md:p-5 shadow-[0_4px_20px_rgba(107,33,168,0.08)] text-center">
            <div className="text-[2rem] md:text-[2.5rem] mb-1 md:mb-2">🔥</div>
            <p className="font-['Fredoka_One',cursive] text-[1.4rem] md:text-[1.8rem] text-[#F97316]">
              {progreso?.racha_dias || 0}
            </p>
            <p className="font-bold text-gray-600 text-[0.7rem] md:text-sm leading-tight mt-1">Días consecutivos</p>
          </motion.div>

          <motion.div whileHover={{ scale: 1.05 }} className="bg-white rounded-[16px] md:rounded-[20px] p-3 md:p-5 shadow-[0_4px_20px_rgba(107,33,168,0.08)] text-center">
            <div className="text-[2rem] md:text-[2.5rem] mb-1 md:mb-2">⭐</div>
            <p className="font-['Fredoka_One',cursive] text-[1.4rem] md:text-[1.8rem] text-[#FACC15]">
              {progreso?.puntuacion_total || 0}
            </p>
            <p className="font-bold text-gray-600 text-[0.7rem] md:text-sm leading-tight mt-1">Puntos totales</p>
          </motion.div>

          <motion.div whileHover={{ scale: 1.05 }} className="col-span-2 sm:col-span-1 bg-white rounded-[16px] md:rounded-[20px] p-3 md:p-5 shadow-[0_4px_20px_rgba(107,33,168,0.08)] text-center">
            <div className="text-[2rem] md:text-[2.5rem] mb-1 md:mb-2">📈</div>
            <p className="font-['Fredoka_One',cursive] text-[1.4rem] md:text-[1.8rem] text-[#7C3AED]">
              {Math.round(((learnedLetters.length / totalLetters) * 100 + (progreso?.progreso_desafios || 0)) / 2)}%
            </p>
            <p className="font-bold text-gray-600 text-[0.7rem] md:text-sm leading-tight mt-1">Progreso General</p>
          </motion.div>
        </div>

        <div className="grid md:grid-cols-2 gap-6 md:gap-8 mb-6 md:mb-8">
          {/* Alphabet Progress */}
          <div className="bg-white rounded-[20px] md:rounded-[24px] p-4 md:p-5 shadow-[0_4px_20px_rgba(107,33,168,0.08)] flex flex-col h-full">
            <h2 className="font-['Fredoka_One',cursive] text-[1.4rem] md:text-[1.6rem] text-[#3B0764] mb-3 md:mb-4">
              🔤 Alfabeto
            </h2>
            <div className="grid grid-cols-5 sm:grid-cols-9 gap-1.5 md:gap-2 flex-1 place-content-center">
              {alphabet.map((letter) => {
                const isLearned = learnedLetters.includes(letter);
                return (
                  <motion.div
                    key={letter}
                    whileHover={{ scale: 1.1 }}
                    className={`aspect-square rounded-lg md:rounded-xl flex items-center justify-center font-['Fredoka_One',cursive] text-[1.2rem] md:text-[1.5rem] transition-all ${
                      isLearned ? "bg-[#16A34A] text-white shadow-md" : "bg-gray-200 text-gray-400"
                    }`}
                  >
                    {letter}
                  </motion.div>
                );
              })}
            </div>
            <p className="text-gray-600 font-semibold mt-4 text-[0.85rem] md:text-[1rem] text-center mt-auto">
              {learnedLetters.length} de {alphabet.length} letras dominadas
            </p>
          </div>

          {/* Desafíos de Ortografía Progress */}
          <div className="bg-white rounded-[20px] md:rounded-[24px] p-4 md:p-5 shadow-[0_4px_20px_rgba(107,33,168,0.08)] flex flex-col justify-between h-full">
            <div>
              <h2 className="font-['Fredoka_One',cursive] text-[1.4rem] md:text-[1.6rem] text-[#3B0764] mb-3 md:mb-4">
                ✍️ Desafíos de Ortografía
              </h2>
              <div className="flex flex-col gap-3 md:gap-4">
                {[
                  { name: "Fácil", emoji: "🌱", color: "from-[#16A34A] to-[#4ADE80]", level: 1, desc: "Completa 1 letra" },
                  { name: "Medio", emoji: "🔥", color: "from-[#F97316] to-[#FDE68A]", level: 2, desc: "Completa 2 o 3 letras" },
                  { name: "Difícil", emoji: "⚡", color: "from-[#7C3AED] to-[#A855F7]", level: 3, desc: "Ordena las letras" },
                ].map((lvl) => {
                  const nivelDesafios = progreso?.nivel_actual_desafios || 1;
                  const isCompleted = nivelDesafios > lvl.level;
                  const isUnlocked = nivelDesafios >= lvl.level;

                  return (
                    <motion.div
                      key={lvl.name}
                      whileHover={{ scale: isUnlocked ? 1.02 : 1 }}
                      className={`rounded-[16px] p-3 md:p-4 flex items-center justify-between border-2 transition-all ${
                        isCompleted
                          ? "bg-green-50 border-green-300 text-green-800"
                          : isUnlocked
                          ? "bg-[#FAF7F0] border-[#c4b5fd] text-gray-800"
                          : "bg-gray-50 border-gray-200 text-gray-400"
                      }`}
                    >
                      <div className="flex items-center gap-3 md:gap-4">
                        <div className={`w-10 h-10 md:w-12 md:h-12 rounded-xl flex items-center justify-center text-[1.4rem] md:text-[1.8rem] shrink-0 ${
                          isUnlocked ? `bg-gradient-to-br ${lvl.color} text-white shadow-sm` : "bg-gray-200"
                        }`}>
                          {lvl.emoji}
                        </div>
                        <div>
                          <h4 className="font-['Fredoka_One',cursive] text-[1rem] md:text-[1.15rem] leading-tight mb-0.5">{lvl.name}</h4>
                          <p className="text-[0.7rem] md:text-[0.8rem] font-semibold opacity-90 leading-tight">{lvl.desc}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-2">
                        {isCompleted ? (
                          <span className="bg-green-500 text-white rounded-full w-6 h-6 md:w-8 md:h-8 flex items-center justify-center font-bold shadow-md text-[0.8rem] md:text-[1rem]">✓</span>
                        ) : isUnlocked ? (
                          <span className="bg-[#FAF7F0] border-2 border-[#6B21A8] text-[#6B21A8] rounded-full px-2 py-0.5 md:px-3 md:py-1 text-[0.6rem] md:text-[0.75rem] font-extrabold animate-pulse">
                            JUGANDO
                          </span>
                        ) : (
                          <span className="text-[1rem] md:text-[1.2rem]">🔒</span>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
            <p className="text-gray-600 font-semibold mt-4 text-[0.85rem] md:text-[1rem] text-center">
              {Math.max(0, (progreso?.nivel_actual_desafios || 1) - 1)} de 3 niveles completados
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6 md:gap-8 mb-6 md:mb-8">
          {/* Weekly Activity */}
          <div className="bg-white rounded-[20px] md:rounded-[24px] p-4 md:p-5 shadow-[0_4px_20px_rgba(107,33,168,0.08)] flex flex-col h-full justify-between">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between mb-3 md:mb-4 gap-3">
              <h2 className="font-['Fredoka_One',cursive] text-[1.4rem] md:text-[1.6rem] text-[#3B0764] mb-0 text-center xl:text-left">
                📅 Actividad semanal
              </h2>
              <div className="flex items-center justify-between gap-1 bg-[#FAF7F0] border-2 border-[#6B21A8] rounded-[18px] px-2 py-1.5 shadow-sm w-full max-w-[220px] mx-auto xl:mx-0">
                <button 
                  onClick={() => setViewingWeekOffset(prev => Math.min(semanasDesdeRegistro - 1, prev + 1))}
                  disabled={viewingWeekOffset >= semanasDesdeRegistro - 1}
                  className="w-7 h-7 flex shrink-0 items-center justify-center rounded-full text-[#6B21A8] hover:bg-[#6B21A8] hover:text-white disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#6B21A8] transition-colors"
                >
                  ◀
                </button>
                <span className="text-[#6B21A8] font-bold text-[0.8rem] md:text-[0.9rem] px-1 w-full text-center flex flex-col justify-center">
                  <span>Semana {semanasDesdeRegistro - viewingWeekOffset} {viewingWeekOffset === 0 && "(Actual)"}</span>
                  <span className="text-[0.65rem] opacity-80 font-medium leading-tight mt-0.5">{dateRangeString}</span>
                </span>
                <button 
                  onClick={() => setViewingWeekOffset(prev => Math.max(0, prev - 1))}
                  disabled={viewingWeekOffset === 0}
                  className="w-7 h-7 flex shrink-0 items-center justify-center rounded-full text-[#6B21A8] hover:bg-[#6B21A8] hover:text-white disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#6B21A8] transition-colors"
                >
                  ▶
                </button>
              </div>
            </div>
            <div className="flex items-end justify-between gap-1 md:gap-2 h-[120px] md:h-[150px] mt-2">
              {visibleActivity.map((day, index) => (
                <div key={index} className="flex-1 flex flex-col items-center gap-1.5 md:gap-2 relative h-full justify-end">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${(day.completed / maxActivity) * 100}%` }}
                    transition={{ delay: index * 0.1 }}
                    className={`w-full rounded-t-lg transition-colors ${day.completed > 0 ? "bg-[#7C3AED] hover:bg-[#6D28D9] cursor-pointer shadow-md" : "bg-gray-200"}`}
                    style={{ minHeight: day.completed > 0 ? "16px" : "4px" }}
                    onClick={() => {
                      if (day.completed > 0) {
                        setSelectedDay(day);
                      }
                    }}
                  />
                  <span className="font-bold text-[0.75rem] md:text-[0.85rem] text-gray-600">{day.day.substring(0, 3)}</span>
                </div>
              ))}
            </div>
            <p className="text-gray-600 font-semibold mt-5 md:mt-6 text-[0.85rem] md:text-[1rem] text-center">
              Total de lecciones: {visibleActivity.reduce((sum, d) => sum + d.completed, 0)}
            </p>
          </div>

          {/* Logros */}
          <div className="bg-white rounded-[20px] md:rounded-[24px] p-4 md:p-5 shadow-[0_4px_20px_rgba(107,33,168,0.08)] flex flex-col h-full">
            <h2 className="font-['Fredoka_One',cursive] text-[1.4rem] md:text-[1.6rem] text-[#3B0764] mb-3 md:mb-4">
              🏅 Medallas y logros
            </h2>
            {logros.length === 0 ? (
              <div className="text-center py-6 md:py-8 flex-1 flex flex-col justify-center">
                <p className="text-[2.5rem] md:text-[3rem] mb-3 md:mb-4">🎯</p>
                <p className="font-bold text-gray-600 text-[0.95rem] md:text-[1rem]">Aún no hay logros</p>
                <p className="text-gray-500 mt-1 md:mt-2 text-[0.85rem] md:text-[1rem]">¡Sigue practicando para ganar medallas!</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 flex-1 overflow-y-auto pr-2" style={{ minHeight: '260px', maxHeight: '270px' }}>
                {logros.map((logro, index) => {
                  const LOGROS_MAP: Record<string, { title: string; icon: string }> = {
                    "¡Primera letra aprendida!": { title: "¡Cascarón Roto!", icon: "🥚" },
                    "¡Abecedario completo!": { title: "¡Rex del Abecedario!", icon: "🦖" },
                    "¡Nivel Fácil completado!": { title: "Brote Ortográfico", icon: "🌱" },
                    "¡Nivel Medio completado!": { title: "Escritura de Fuego", icon: "🔥" },
                    "¡Maestro de Ortografía!": { title: "Velocirráptor de Palabras", icon: "⚡" },
                  };
                  const mapped = LOGROS_MAP[logro.nombre_logro] || { title: logro.nombre_logro, icon: logro.icono };

                  return (
                    <motion.div
                      key={logro.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      whileHover={{ scale: 1.05 }}
                      className="bg-gradient-to-br from-[#FAF7F0] to-[#e9d5ff] rounded-[14px] p-2 text-center hover:shadow-md transition-all flex flex-col justify-center min-h-[75px]"
                    >
                      <div className="text-[1.5rem] md:text-[1.8rem] mb-0.5">{mapped.icon}</div>
                      <div className="font-bold text-[#6B21A8] text-[0.65rem] md:text-[0.7rem] leading-tight mb-0.5 break-words px-1">{mapped.title}</div>
                      <div className="text-[0.55rem] md:text-[0.6rem] text-gray-500 font-medium mt-auto">
                        {new Date(logro.fecha_ganado).toLocaleDateString('es-ES')}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Última conexión */}
        {progreso?.ultima_conexion && (
          <div className="bg-white rounded-[20px] md:rounded-[24px] p-5 md:p-6 shadow-[0_4px_20px_rgba(107,33,168,0.08)] mt-6 md:mt-8 text-center">
            <p className="text-gray-600 font-semibold text-[0.85rem] md:text-[1rem]">
              🕐 Última actividad: {new Date(progreso.ultima_conexion).toLocaleDateString('es-MX', {
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
              })}
            </p>
          </div>
        )}
      </div>

      {/* Modal de Registro de Actividad */}
      {selectedDay && (
        <div 
          className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4 backdrop-blur-sm" 
          onClick={() => setSelectedDay(null)}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-[24px] p-6 md:p-8 max-w-md w-full shadow-2xl relative"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedDay(null)}
              className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
            >
              ✕
            </button>
            <h3 className="font-['Fredoka_One',cursive] text-[1.5rem] text-[#3B0764] mb-2">
              Actividad del {selectedDay.day}
            </h3>
            <p className="text-[#16A34A] font-bold mb-4 text-[1.1rem]">
              {selectedDay.completed} {selectedDay.completed === 1 ? 'lección completada' : 'lecciones completadas'}
            </p>
            
            <div className="max-h-[300px] overflow-y-auto pr-2">
              {selectedDay.logs && selectedDay.logs.length > 0 ? (
                <ul className="space-y-2">
                  {selectedDay.logs.map((log, i) => (
                    <li key={i} className="flex items-start gap-2 text-gray-700 bg-gray-50 p-3 rounded-xl border border-gray-100 shadow-sm">
                      <span className="text-[#16A34A] shrink-0 text-[1.2rem]">✓</span>
                      <span className="text-[0.95rem] leading-tight mt-0.5">{log}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-center py-6 bg-gray-50 rounded-xl border border-gray-100">
                  <span className="text-[2rem] block mb-2">📝</span>
                  <p className="text-gray-500 italic">Actividad registrada previamente sin detalles adicionales.</p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}