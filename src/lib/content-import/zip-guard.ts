/**
 * حارس ضد «قنبلة الضغط»: يقرأ فهرس ملف ZIP (xlsx) دون فك شيء ويرفض ما يتضخم عند الفك.
 * الملف المرفوع من إداري موثوق، لكن حساب مخترق أو ملف خاطئ لا يجب أن يستهلك ذاكرة الخادم.
 */
const MAX_UNCOMPRESSED_BYTES = 60 * 1024 * 1024;
const MAX_ENTRIES = 400;

export type ZipCheck = { ok: true } | { ok: false; message: string };

export function checkZip(buf: Uint8Array): ZipCheck {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  // سجل نهاية الفهرس (EOCD) يقع في آخر 66KB.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65_535); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return { ok: false, message: 'الملف ليس مصنف Excel (xlsx) سليمًا.' };
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  if (count > MAX_ENTRIES)
    return { ok: false, message: 'المصنف يحوي ملفات داخلية أكثر من المعقول.' };
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (offset + 46 > buf.length || view.getUint32(offset, true) !== 0x02014b50) {
      return { ok: false, message: 'بنية المصنف تالفة.' };
    }
    total += view.getUint32(offset + 24, true);
    if (total > MAX_UNCOMPRESSED_BYTES)
      return { ok: false, message: 'المصنف يتضخم عند الفك أكثر من المسموح.' };
    const name = view.getUint16(offset + 28, true);
    const extra = view.getUint16(offset + 30, true);
    const comment = view.getUint16(offset + 32, true);
    offset += 46 + name + extra + comment;
  }
  return { ok: true };
}
