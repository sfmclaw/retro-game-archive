import { Lightbulb } from 'lucide-react';

interface MagazineTipsBoxProps {
  id?: string;
  gameTitle: string;
  tips: string[];
  compact?: boolean;
}

/**
 * 1990년대 말~2000년대 초 한국 PC 게임 잡지(PC파워진·게임챔프·PC플레이어)
 * 공략 부록 박스 감성으로 작품별 핵심 게임팁·비기를 보여 주는 컴포넌트.
 */
export function MagazineTipsBox({ id, gameTitle, tips, compact = false }: MagazineTipsBoxProps) {
  if (!tips || tips.length === 0) return null;

  return (
    <section
      id={id}
      aria-label={`${gameTitle} 게임 잡지 공략 팁`}
      className={`rounded-md border border-[#d49b35]/35 bg-[#1b1710] ${
        compact ? 'px-3 py-2.5 sm:px-3.5 sm:py-3' : 'px-4 py-3.5 sm:px-5 sm:py-4'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#d49b35]/20 pb-2">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#d49b35]/20 text-[#f3ca78]">
            <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="font-mono-code text-[10px] font-bold tracking-wider text-[#d49b35]">
            MAGAZINE STRATEGY GUIDE
          </span>
        </div>
        <span className="text-[11px] font-semibold text-[#e7be6d]">
          편집부 공략 팁 · 비기 노트 ({tips.length})
        </span>
      </div>

      <ul className={`mt-2.5 flex flex-col ${compact ? 'gap-1.5' : 'gap-2'}`}>
        {tips.map((rawTip, idx) => {
          const match = rawTip.match(/^\[([^\]]+)\]\s*(.*)$/);
          const tag = match ? match[1] : `TIP ${idx + 1}`;
          const body = match ? match[2] : rawTip;

          return (
            <li
              key={`${idx}-${tag}`}
              className="flex items-start gap-2 text-xs leading-relaxed text-[#dfd8cb] sm:text-[13px]"
            >
              <span className="font-mono-code mt-0.5 shrink-0 rounded border border-[#d49b35]/40 bg-[#2a2214] px-1.5 py-0.5 text-[10px] font-bold text-[#f3ca78]">
                {tag}
              </span>
              <span className="break-keep">{body}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
