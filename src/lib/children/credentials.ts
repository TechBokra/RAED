import { randomInt } from 'node:crypto';

/**
 * بيانات دخول حساب الطفل (يولّدها الخادم فقط).
 * - اسم الدخول والسر من أحرف واضحة (بلا 0/O و1/l/I) ليسهل على الطفل ووليّه كتابتهما.
 * - الطفل بلا بريد: نشتق بريدًا اصطناعيًا من اسم الدخول لا يُرسَل إليه شيء (البريد يُؤكَّد من الخادم).
 */

const USERNAME_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

/** نطاق البريد الاصطناعي لحسابات الأطفال. لا بريد حقيقي عليه. */
export const STUDENT_EMAIL_DOMAIN = 'students.raed.app';

function pick(alphabet: string, length: number, rand: (max: number) => number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += alphabet[rand(alphabet.length)];
  return out;
}

export function generateUsername(rand: (max: number) => number = randomInt): string {
  return `raed-${pick(USERNAME_ALPHABET, 6, rand)}`;
}

export function generatePassword(rand: (max: number) => number = randomInt): string {
  return pick(PASSWORD_ALPHABET, 12, rand);
}

export function studentEmail(username: string): string {
  return `${username.toLowerCase()}@${STUDENT_EMAIL_DOMAIN}`;
}

/** يقبل في خانة الدخول بريدًا أو اسم دخول طفل، ويرجع البريد الفعلي الذي يُرسَل إلى Supabase. */
export function loginIdentifierToEmail(input: string): string {
  const v = input.trim().toLowerCase();
  return v.includes('@') ? v : studentEmail(v);
}
