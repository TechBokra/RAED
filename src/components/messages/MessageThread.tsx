import type { ThreadMessage } from '@/data/messages/messages';
import { formatCairoDateTime } from '@/lib/format';
import { MESSAGE_KIND_LABELS } from '@/lib/messages/schemas';

type Props = {
  messages: ThreadMessage[];
  /** من يشاهد: رسائله تظهر على جهة «أنا». */
  viewer: 'guardian' | 'instructor';
};

/** محادثة ولي الأمر والمدرب: فقاعات بالأقدم أولًا، وطلبات اللقاء بوسم واضح. */
export function MessageThread({ messages, viewer }: Props) {
  if (messages.length === 0) {
    return (
      <p className="rounded-xl bg-white px-4 py-6 text-center text-sm text-raed-green/70">
        لا رسائل بعد. ابدأ المحادثة بالأسفل.
      </p>
    );
  }
  return (
    <ol className="space-y-3" aria-label="الرسائل">
      {messages.map((m) => {
        const mine = m.sender === viewer;
        return (
          <li key={m.id} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                mine ? 'bg-raed-green text-white' : 'border border-raed-green/10 bg-white'
              }`}
            >
              {m.kind === 'meeting_request' ? (
                <span className="mb-1 inline-block rounded-full bg-raed-orange px-2 py-0.5 text-xs font-bold text-raed-green">
                  {MESSAGE_KIND_LABELS.meeting_request}
                </span>
              ) : null}
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className={`mt-1 text-xs ${mine ? 'text-white/70' : 'text-raed-green/70'}`}>
                {formatCairoDateTime(m.createdAt)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
