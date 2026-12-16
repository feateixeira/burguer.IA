/**
 * Utilitários para cálculo de horário de funcionamento
 * Suporta múltiplos intervalos por dia, cruzamento de meia-noite, e exceções
 */

export interface BusinessInterval {
  open: string; // formato "HH:mm"
  close: string; // formato "HH:mm"
}

export interface WeeklyHours {
  estab_id: string;
  day_of_week: number; // 0=domingo, 6=sábado
  enabled: boolean;
  intervals: BusinessInterval[];
}

export interface HoursOverride {
  estab_id: string;
  date: string; // formato "YYYY-MM-DD" (data local)
  is_closed: boolean;
  intervals: BusinessInterval[] | null;
  note?: string | null;
}

export interface EstablishmentSettings {
  timezone: string;
  allow_orders_when_closed: boolean;
  show_schedule_on_menu: boolean;
}

export interface DayStatus {
  isOpen: boolean;
  nextOpenAt?: Date;
  nextCloseAt?: Date;
  reason?: 'weekly' | 'override';
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Data local "YYYY-MM-DD" no fuso do estabelecimento. */
export function localDate(date: Date, timezone: string): string {
  return date.toLocaleDateString('en-CA', { timeZone: timezone });
}

function addDays(dateLocal: string, days: number): string {
  return new Date(Date.parse(`${dateLocal}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Dia da semana (0=domingo) de uma data "YYYY-MM-DD". */
function weekdayOf(dateLocal: string): number {
  return new Date(`${dateLocal}T00:00:00Z`).getUTCDay();
}

/** Instante em que o relógio do estabelecimento marca essa data e hora. */
function zonedTime(dateLocal: string, time: string, timezone: string): Date {
  const asUtc = Date.parse(`${dateLocal}T${time}:00Z`);
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: timezone, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(new Date(asUtc)).map((x) => [x.type, x.value])
  );
  const shown = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
  return new Date(asUtc - (shown - asUtc));
}

/** Intervalos que valem numa data: exceção do dia ou, sem ela, o horário semanal. */
export function intervalsForDate(
  dateLocal: string,
  weekly: WeeklyHours[],
  overrides: HoursOverride[]
): BusinessInterval[] {
  const override = overrides.find(o => o.date === dateLocal);
  if (override?.is_closed) return [];
  if (override?.intervals?.length) return override.intervals;
  return weekly.find(w => w.day_of_week === weekdayOf(dateLocal) && w.enabled)?.intervals ?? [];
}

/** Converte "HH:mm" em instantes. Fechamento menor que a abertura = dia seguinte (18:00-02:00). */
export function parseIntervals(
  intervals: BusinessInterval[],
  timezone: string,
  dateLocal: string
): Array<{ start: Date; end: Date }> {
  return intervals
    .filter(i => i.open && i.close)
    .map(i => ({
      start: zonedTime(dateLocal, i.open, timezone),
      end: zonedTime(i.close < i.open ? addDays(dateLocal, 1) : dateLocal, i.close, timezone),
    }))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

/**
 * Status do estabelecimento (aberto/fechado), com próxima abertura e fechamento.
 * Olha também o turno de ontem, que pode passar da meia-noite.
 */
export function getTodayStatus(
  now: Date,
  timezone: string,
  weekly: WeeklyHours[],
  overrides: HoursOverride[]
): DayStatus {
  const today = localDate(now, timezone);
  for (const date of [addDays(today, -1), today]) {
    const current = parseIntervals(intervalsForDate(date, weekly, overrides), timezone, date)
      .find(i => now >= i.start && now < i.end);
    if (current) {
      return {
        isOpen: true,
        nextCloseAt: current.end,
        reason: overrides.some(o => o.date === date) ? 'override' : 'weekly',
      };
    }
  }
  return {
    isOpen: false,
    nextOpenAt: getNextOpen(now, timezone, weekly, overrides) || undefined,
    reason: overrides.some(o => o.date === today) ? 'override' : 'weekly',
  };
}

/** Próxima abertura nos próximos 14 dias. */
export function getNextOpen(
  now: Date,
  timezone: string,
  weekly: WeeklyHours[],
  overrides: HoursOverride[]
): Date | null {
  const today = localDate(now, timezone);
  for (let i = 0; i < 14; i++) {
    const date = addDays(today, i);
    const next = parseIntervals(intervalsForDate(date, weekly, overrides), timezone, date).find(x => x.start > now);
    if (next) return next.start;
  }
  return null;
}

/** "hoje às 18:00", "amanhã às 18:00", "sexta-feira às 18:00" ou "dia 25/12 às 18:00". */
export function describeOpening(openAt: Date, now: Date, timezone: string): string {
  const date = localDate(openAt, timezone);
  const days = Math.round((Date.parse(date) - Date.parse(localDate(now, timezone))) / DAY_MS);
  const day =
    days === 0 ? 'hoje'
    : days === 1 ? 'amanhã'
    : days < 7 ? getDayName(weekdayOf(date)).toLowerCase()
    : `dia ${date.slice(8)}/${date.slice(5, 7)}`;
  return `${day} às ${formatTime(openAt, timezone)}`;
}

/**
 * Formata data/hora no timezone especificado
 */
export function formatDateTime(
  date: Date,
  timezone: string,
  locale: string = 'pt-BR'
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    dateStyle: 'short',
    timeStyle: 'short'
  }).format(date);
}

/**
 * Formata apenas hora no timezone especificado
 */
export function formatTime(
  date: Date,
  timezone: string,
  locale: string = 'pt-BR'
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

/**
 * Formata apenas data no timezone especificado
 */
export function formatDate(
  date: Date,
  timezone: string,
  locale: string = 'pt-BR'
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    dateStyle: 'short'
  }).format(date);
}

/**
 * Obtém o nome do dia da semana em português
 */
export function getDayName(dayOfWeek: number, locale: string = 'pt-BR'): string {
  const days = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  return days[dayOfWeek] || '';
}

