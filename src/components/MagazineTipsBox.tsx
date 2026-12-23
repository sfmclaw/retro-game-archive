import { useState } from 'react';
import { Check, Copy, Lightbulb } from 'lucide-react';

interface MagazineTipsBoxProps {
  id?: string;
  gameTitle: string;
  tips: string[];
  compact?: boolean;
  onOpenHandbook?: () => void;
}

const SINGLE_KEY_IGNORE = /^(Shift|Ctrl|Alt|Tab|Enter|Space|Esc|F\d+|WASD)$/i;

async function copyCheatText(code: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(code);
      return true;
    }
  } catch {
    // 구형 모바일 웹뷰/JSDOM 폴백
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = code;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/**
 * 팁 본문 내 작은따옴표로 감싼 치트 코드·콘솔 명령어(예: 'show me the money', 'rosebud')를
 * 원탭으로 클립보드에 복사할 수 있는 레트로 키캡 버튼으로 렌더링합니다.
 */
export function TipBodyWithCopyChips({ text }: { text: string }) {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const parts: Array<{ type: 'text' | 'code'; value: string }> = [];
  const regex = /'([A-Za-z0-9!;:_+\-./\s]{3,36})'/g;
  let lastIdx = 0;
  let match = regex.exec(text);

  while (match !== null) {
    const candidate = match[1].trim();
    const isCopyableCode = /[A-Za-z!]/.test(candidate) && !SINGLE_KEY_IGNORE.test(candidate);
    if (isCopyableCode) {
      if (match.index > lastIdx) {
        parts.push({ type: 'text', value: text.slice(lastIdx, match.index) });
      }
      parts.push({ type: 'code', value: candidate });
      lastIdx = match.index + match[0].length;
    }
    match = regex.exec(text);
  }
  if (lastIdx < text.length) {
    parts.push({ type: 'text', value: text.slice(lastIdx) });
  }

  if (parts.length === 1 && parts[0].type === 'text') {
    return <span className="break-keep">{text}</span>;
  }

  const handleCopy = async (code: string) => {
    await copyCheatText(code);
    setCopiedCode(code);
    window.setTimeout(() => {
      setCopiedCode((curr) => (curr === code ? null : curr));
    }, 1800);
  };

  return (
    <span className="break-keep">
      {parts.map((part, idx) => {
        if (part.type === 'text') {
          return <span key={idx}>{part.value}</span>;
        }
        const isCopied = copiedCode === part.value;
        return (
          <button
            key={`${idx}-${part.value}`}
            type="button"
            onClick={() => {
              void handleCopy(part.value);
            }}
            title={`치트/명령어 복사: ${part.value}`}
            aria-label={`치트 코드 ${part.value} 복사`}
            className={`font-mono-code mx-0.5 inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold transition-colors ${
              isCopied
                ? 'border-[#6f9469] bg-[#1e2d1c] text-[#b9e6b2]'
                : 'border-[#d49b35]/55 bg-[#2a2113] text-[#f8d78e] hover:border-[#f3ca78] hover:bg-[#382c19]'
            }`}
          >
            <span>{part.value}</span>
            {isCopied ? (
              <span className="inline-flex items-center gap-0.5 text-[10px] text-[#b9e6b2]">
                <Check className="h-2.5 w-2.5" aria-hidden="true" />
                복사됨
              </span>
            ) : (
              <Copy className="h-2.5 w-2.5 opacity-75" aria-hidden="true" />
            )}
          </button>
        );
      })}
    </span>
  );
}

/**
 * 1990년대 말~2000년대 초 한국 PC 게임 잡지(PC파워진·게임챔프·PC플레이어)
 * 공략 부록 박스 감성으로 작품별 핵심 게임팁·비기를 보여 주는 컴포넌트.
 */
export function MagazineTipsBox({
  id,
  gameTitle,
  tips,
  compact = false,
  onOpenHandbook,
}: MagazineTipsBoxProps) {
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
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-[#e7be6d]">
            편집부 공략 팁 · 비기 노트 ({tips.length})
          </span>
          {onOpenHandbook && (
            <button
              type="button"
              onClick={onOpenHandbook}
              className="rounded border border-[#d49b35]/40 bg-[#272013] px-1.5 py-0.5 text-[10px] font-semibold text-[#f3ca78] hover:border-[#f3ca78] hover:text-white"
            >
              별책부록 전체 →
            </button>
          )}
        </div>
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
              <TipBodyWithCopyChips text={body} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
