'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import {
  COLUMNS,
  edgeKey,
  EDGES,
  type Highlight,
  journeyHighlight,
  JOURNEYS,
  type MapNode,
  neighborhoodHighlight,
  NODE_BY_ID,
  NODE_HEIGHT,
  NODES,
  VIEW,
} from '@/lib/data-map/graph';
import { type Finding, formatCount, type Scan, summarizeGroups } from '@/lib/data-map/scan';

type Props = { scan: Scan; findings: Finding[] };

/** نص الوصف الفرعي الحي لعقدة (أرقام القياس) أو الثابت إن لم يكن لها قياس. */
function nodeSub(node: MapNode, scan: Scan, groups: ReturnType<typeof summarizeGroups>): string {
  if (node.id === 'a-postgrest') {
    return `${formatCount(scan.db.policies)} سياسة · RLS على ${formatCount(scan.db.rls_tables)}/${formatCount(scan.db.tables)}`;
  }
  if (node.id === 'a-storage') {
    return `${formatCount(scan.db.buckets)} حاوية · ${formatCount(scan.db.objects)} ملفًّا`;
  }
  const g = groups.find((x) => x.id === node.id);
  return g ? `${formatCount(g.rows)} صفًّا · ${formatCount(g.tables)} جدولًا` : node.sub;
}

function edgePath(from: MapNode, to: MapNode): string {
  const a = COLUMNS[from.column];
  const b = COLUMNS[to.column];
  const sy = from.y + NODE_HEIGHT / 2;
  const ty = to.y + NODE_HEIGHT / 2;
  if (from.column === to.column) {
    // اتصال داخل عمود واحد: قوس صغير على الجانب الأيمن.
    const x = a.x + a.w / 2;
    return `M ${x} ${sy} C ${x + 36} ${sy} ${x + 36} ${ty} ${x} ${ty}`;
  }
  const sx = a.x - a.w / 2;
  const tx = b.x + b.w / 2;
  const mid = (sx + tx) / 2;
  return `M ${sx} ${sy} C ${mid} ${sy} ${mid} ${ty} ${tx} ${ty}`;
}

export function DataMapExplorer({ scan, findings }: Props) {
  const [journeyId, setJourneyId] = useState('all');
  const [focus, setFocus] = useState<string | null>(null);
  const groups = useMemo(() => summarizeGroups(scan), [scan]);

  const severityByNode = useMemo(() => {
    const map = new Map<string, 'warn' | 'info'>();
    for (const f of findings) {
      if (map.get(f.node) !== 'warn') map.set(f.node, f.severity);
    }
    return map;
  }, [findings]);

  const highlight = useMemo<Highlight | null>(() => {
    if (focus) return neighborhoodHighlight(focus);
    const journey = JOURNEYS.find((j) => j.id === journeyId);
    return journey ? journeyHighlight(journey) : null;
  }, [focus, journeyId]);

  const warnCount = findings.filter((f) => f.severity === 'warn').length;
  const infoFindings = findings.filter((f) => f.severity === 'info');
  const warnFindings = findings.filter((f) => f.severity === 'warn');

  const toggleFocus = (id: string) => {
    setJourneyId('all');
    setFocus((cur) => (cur === id ? null : id));
  };

  return (
    <div className="space-y-4">
      <div role="group" aria-label="تصفية حسب الرحلة" className="flex flex-wrap gap-2">
        {[{ id: 'all', label: 'الكل' }, ...JOURNEYS].map((j) => (
          <button
            key={j.id}
            type="button"
            aria-pressed={journeyId === j.id && !focus}
            onClick={() => {
              setFocus(null);
              setJourneyId(j.id);
            }}
            className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
              journeyId === j.id && !focus
                ? 'border-raed-green bg-raed-green text-white'
                : 'border-raed-green/20 bg-white hover:border-raed-orange'
            }`}
          >
            {j.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <section
          aria-label="رسم مسار البيانات"
          className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white p-3"
        >
          <svg
            viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
            role="img"
            aria-label="رسم يوضح مسار البيانات من الناس إلى الموقع ثم قاعدة البيانات والخدمات الخارجية"
            className="h-auto min-w-[56rem] w-full"
          >
            <defs>
              <marker id="dm-dot" markerWidth="6" markerHeight="6" refX="3" refY="3">
                <circle cx="3" cy="3" r="2.5" className="fill-raed-green/40" />
              </marker>
              <marker id="dm-dot-on" markerWidth="6" markerHeight="6" refX="3" refY="3">
                <circle cx="3" cy="3" r="2.5" className="fill-raed-orange" />
              </marker>
            </defs>

            {(Object.keys(COLUMNS) as (keyof typeof COLUMNS)[]).map((c) => (
              <text
                key={c}
                x={COLUMNS[c].x}
                y={44}
                textAnchor="middle"
                className="fill-raed-green/60 text-[13px] font-semibold"
              >
                {COLUMNS[c].label}
              </text>
            ))}

            {EDGES.map(([a, b]) => {
              const from = NODE_BY_ID.get(a);
              const to = NODE_BY_ID.get(b);
              if (!from || !to) return null;
              const key = edgeKey(a, b);
              const on = highlight?.edges.has(key) ?? false;
              const dim = highlight !== null && !on;
              return (
                <path
                  key={key}
                  d={edgePath(from, to)}
                  fill="none"
                  strokeWidth={on ? 2.2 : 1.2}
                  markerEnd={on ? 'url(#dm-dot-on)' : 'url(#dm-dot)'}
                  className={`transition-opacity ${
                    on ? 'stroke-raed-orange' : 'stroke-raed-green/30'
                  } ${dim ? 'opacity-20' : ''}`}
                />
              );
            })}

            {NODES.map((node) => {
              const col = COLUMNS[node.column];
              const x = col.x - col.w / 2;
              const severity = severityByNode.get(node.id);
              const dim = highlight !== null && !highlight.nodes.has(node.id);
              const selected = focus === node.id;
              const tone =
                severity === 'warn'
                  ? 'fill-amber-50 stroke-amber-500'
                  : severity === 'info'
                    ? 'fill-white stroke-raed-orange'
                    : 'fill-white stroke-raed-green/25';
              return (
                <g
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected}
                  aria-label={`${node.title}: ${nodeSub(node, scan, groups)}`}
                  onClick={() => toggleFocus(node.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleFocus(node.id);
                    }
                  }}
                  className={`cursor-pointer outline-none transition-opacity focus-visible:[&>rect]:stroke-raed-orange ${
                    dim ? 'opacity-25' : ''
                  }`}
                >
                  <rect
                    x={x}
                    y={node.y}
                    width={col.w}
                    height={NODE_HEIGHT}
                    rx={12}
                    strokeWidth={selected ? 3 : 1.5}
                    strokeDasharray={node.planned ? '5 4' : undefined}
                    className={tone}
                  />
                  <text
                    x={col.x}
                    y={node.y + 22}
                    textAnchor="middle"
                    className="fill-raed-green text-[13px] font-bold"
                  >
                    {node.title}
                  </text>
                  <text
                    x={col.x}
                    y={node.y + 40}
                    textAnchor="middle"
                    className="fill-raed-green/70 text-[11px]"
                  >
                    {nodeSub(node, scan, groups)}
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="mt-2 px-2 text-xs text-raed-green/70">
            اضغط أي عقدة لترى ما يتصل بها، أو اختر رحلة من الأعلى. العقد البرتقالية والصفراء فيها ما
            يستحق نظرك. الأرقام داخل الجداول صفوف فعلية الآن.
          </p>
        </section>

        <aside
          aria-label="نتيجة الفحص"
          className="order-first space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5 lg:order-last"
        >
          <p className="text-xs text-raed-green/70">نتيجة الفحص</p>
          <h2 className="text-xl font-bold">
            {warnCount > 0 ? `${formatCount(warnCount)} نقطة تحتاج انتباه` : 'لا شيء عاجل الآن'}
          </h2>
          {warnFindings.length === 0 ? (
            <p className="text-sm text-raed-green/70">
              لا طلب تأخّر عن حدّه ولا مؤشر خطر في القاعدة.
            </p>
          ) : (
            <p className="text-sm text-raed-green/70">
              اضغط أي نقطة لتظليل مسارها على الرسم، ثم افتح صفحة المعالجة.
            </p>
          )}
          <FindingList items={warnFindings} focus={focus} onPick={toggleFocus} tone="warn" />
          {infoFindings.length > 0 ? (
            <>
              <h3 className="pt-2 text-sm font-bold text-raed-green/80">للعلم</h3>
              <FindingList items={infoFindings} focus={focus} onPick={toggleFocus} tone="info" />
            </>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function FindingList({
  items,
  focus,
  onPick,
  tone,
}: {
  items: Finding[];
  focus: string | null;
  onPick: (node: string) => void;
  tone: 'warn' | 'info';
}) {
  if (items.length === 0) return null;
  return (
    <ol className="space-y-2">
      {items.map((f, i) => (
        <li
          key={f.key}
          className={`rounded-xl px-4 py-3 text-sm ${
            tone === 'warn' ? 'bg-amber-50' : 'bg-raed-sand/40'
          } ${focus === f.node ? 'ring-2 ring-raed-orange' : ''}`}
        >
          <button type="button" onClick={() => onPick(f.node)} className="block w-full text-start">
            <span className="font-bold">
              {formatCount(i + 1)}. {f.title}
            </span>
            <span className="mt-0.5 block text-raed-green/70">{f.detail}</span>
          </button>
          <p className="mt-1 text-xs text-raed-green/70">{f.fix}</p>
          {f.href ? (
            <Link
              href={f.href}
              className="mt-1 inline-block py-1 text-xs font-bold text-raed-orange-deep hover:underline"
            >
              افتح صفحة المعالجة ←
            </Link>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
