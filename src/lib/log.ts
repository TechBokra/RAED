/**
 * مسجّل منظّم للخادم: سطر JSON واحد لكل حدث (مستوى، رسالة، وقت، سياق) يسهل فلترته في سجلات Vercel.
 *
 * - السياق رموز وأرقام فقط (رمز خطأ القاعدة، حالة HTTP). لا بيانات أطفال ولا أسرار.
 * - كخط دفاع أخير، أي مفتاح يشبه بيانات شخصية أو سرًا يُستبدل بـ«[محجوب]» ولا يصل إلى السجل.
 * - هو المكان الوحيد المسموح فيه باستعمال console (تفرضه قاعدة lint)، فيسهل لاحقًا تحويله إلى أداة مراقبة.
 */
type LogLevel = 'warn' | 'error';
export type LogContext = Record<string, unknown>;

const SENSITIVE_KEY =
  /pass(word)?|secret|token|authorization|cookie|email|phone|mobile|whatsapp|name|birth|address|receipt|api.?key|service.?role/i;
const REDACTED = '[محجوب]';

function redact(context: LogContext): LogContext {
  const safe: LogContext = {};
  for (const [key, value] of Object.entries(context)) {
    if (SENSITIVE_KEY.test(key)) safe[key] = REDACTED;
    else if (value instanceof Error) safe[key] = { name: value.name, message: value.message };
    else safe[key] = value;
  }
  return safe;
}

function write(level: LogLevel, message: string, context?: LogContext): void {
  const entry = {
    level,
    msg: message,
    time: new Date().toISOString(),
    ...(context ? { ctx: redact(context) } : {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else console.warn(line);
}

export const log = {
  warn: (message: string, context?: LogContext) => write('warn', message, context),
  error: (message: string, context?: LogContext) => write('error', message, context),
};
