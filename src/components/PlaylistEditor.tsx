import { useRef, useState } from 'react';
import { Download, Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import type { ClipItem, GameEntry, PlaylistData, SceneType } from '../types/playlist';
import { validateAndSanitizePlaylist } from '../utils/storage';
import { extractYouTubeVideoId, formatTime, parseTimeInput } from '../utils/time';

interface PlaylistEditorProps {
  playlist: PlaylistData;
  activeGameId: string | null;
  onUpdatePlaylist: (next: PlaylistData) => void;
  onResetDefault: () => void;
  onPlayGameClip: (gameId: string, clipIndex: number) => void;
}

const SCENE_TYPES: SceneType[] = ['오프닝', '명장면', '보스전', '엔딩'];

/**
 * 플레이어 바깥에서 유튜브 URL과 MM:SS 구간을 즉시 수정·추가하고
 * JSON 파일 가져오기/내보내기를 수행하는 인라인 플레이리스트 편집기.
 */
export function PlaylistEditor({
  playlist,
  activeGameId,
  onUpdatePlaylist,
  onResetDefault,
  onPlayGameClip,
}: PlaylistEditorProps) {
  const [selectedGameId, setSelectedGameId] = useState<string>(
    activeGameId ?? playlist.games[0]?.gameId ?? '',
  );
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedGame =
    playlist.games.find((g) => g.gameId === selectedGameId) ?? playlist.games[0] ?? null;

  // 게임 단위 폼 입력 상태 (선택된 게임 변경 시 동기화)
  const [gameUrlInput, setGameUrlInput] = useState(selectedGame?.videoId ?? '');
  const [fallbackInput, setFallbackInput] = useState(
    selectedGame?.fallbackVideoIds.join(', ') ?? '',
  );

  // 새 클립 추가 폼 상태
  const [newSceneType, setNewSceneType] = useState<SceneType>('명장면');
  const [newStartStr, setNewStartStr] = useState('00:00');
  const [newEndStr, setNewEndStr] = useState('01:30');
  const [newClipTitle, setNewClipTitle] = useState('');
  const [newNostalgiaNote, setNewNostalgiaNote] = useState('');

  // 기존 클립 편집용 임시 시간 문자열 캐시
  const [timeDrafts, setTimeDrafts] = useState<Record<string, { start: string; end: string }>>({});

  const handleSelectGame = (gameId: string) => {
    setSelectedGameId(gameId);
    const target = playlist.games.find((g) => g.gameId === gameId);
    if (target) {
      setGameUrlInput(target.videoId);
      setFallbackInput(target.fallbackVideoIds.join(', '));
      setTimeDrafts({});
      setStatusMsg(null);
    }
  };

  const commitGameUpdate = (updater: (game: GameEntry) => GameEntry) => {
    if (!selectedGame) return;
    const nextGames = playlist.games.map((g) => (g.gameId === selectedGame.gameId ? updater(g) : g));
    onUpdatePlaylist({ ...playlist, games: nextGames });
  };

  const handleSaveVideoSource = () => {
    if (!selectedGame) return;
    const parsedPrimary = extractYouTubeVideoId(gameUrlInput);
    if (!parsedPrimary) {
      setStatusMsg({
        type: 'err',
        text: '올바른 유튜브 URL(watch, youtu.be) 또는 11자리 영상 ID를 입력해 주세요.',
      });
      return;
    }

    const parsedFallbacks = fallbackInput
      .split(/[,\s]+/)
      .map((token) => token.trim())
      .filter(Boolean)
      .map((token) => extractYouTubeVideoId(token))
      .filter((id): id is string => Boolean(id) && id !== parsedPrimary);

    commitGameUpdate((g) => ({
      ...g,
      videoId: parsedPrimary,
      fallbackVideoIds: Array.from(new Set(parsedFallbacks)),
    }));
    setGameUrlInput(parsedPrimary);
    setFallbackInput(Array.from(new Set(parsedFallbacks)).join(', '));
    setStatusMsg({
      type: 'ok',
      text: `'${selectedGame.title}' 주 영상(${parsedPrimary}) 및 예비 영상 목록을 저장했습니다.`,
    });
  };

  const handleApplyClipEdit = (clipIndex: number, patch: Partial<ClipItem>) => {
    commitGameUpdate((g) => ({
      ...g,
      clips: g.clips.map((c, idx) => (idx === clipIndex ? { ...c, ...patch } : c)),
    }));
  };

  const handleSaveClipTime = (clipIndex: number) => {
    if (!selectedGame) return;
    const clip = selectedGame.clips[clipIndex];
    if (!clip) return;
    const draftKey = `${selectedGame.gameId}-${clipIndex}`;
    const draft = timeDrafts[draftKey];
    const startSec = parseTimeInput(draft?.start ?? formatTime(clip.startSeconds));
    const endSec = parseTimeInput(draft?.end ?? formatTime(clip.endSeconds));
    if (startSec === null || endSec === null || endSec <= startSec) {
      setStatusMsg({
        type: 'err',
        text: '시작·종료 시각은 MM:SS 또는 H:MM:SS 형식이어야 하며, 종료 시각이 시작보다 커야 합니다.',
      });
      return;
    }
    handleApplyClipEdit(clipIndex, { startSeconds: startSec, endSeconds: endSec });
    setStatusMsg({
      type: 'ok',
      text: `장면 #${clipIndex + 1} 구간을 ${formatTime(startSec)}~${formatTime(endSec)}(으)로 반영했습니다.`,
    });
  };

  const handleDeleteClip = (clipIndex: number) => {
    if (!selectedGame || selectedGame.clips.length <= 1) {
      setStatusMsg({ type: 'err', text: '각 게임에는 최소 1개 이상의 장면이 남아 있어야 합니다.' });
      return;
    }
    commitGameUpdate((g) => ({
      ...g,
      clips: g.clips.filter((_, idx) => idx !== clipIndex),
    }));
    setStatusMsg({ type: 'ok', text: `장면 #${clipIndex + 1}을 삭제했습니다.` });
  };

  const handleAddClip = () => {
    if (!selectedGame) return;
    const startSec = parseTimeInput(newStartStr);
    const endSec = parseTimeInput(newEndStr);
    if (startSec === null || endSec === null || endSec <= startSec) {
      setStatusMsg({
        type: 'err',
        text: '새 장면의 시작/종료 시각(MM:SS)을 올바르게 입력해 주세요.',
      });
      return;
    }
    if (!newClipTitle.trim()) {
      setStatusMsg({ type: 'err', text: '새 장면 제목을 입력해 주세요.' });
      return;
    }
    const newClip: ClipItem = {
      startSeconds: startSec,
      endSeconds: endSec,
      sceneType: newSceneType,
      clipTitle: newClipTitle.trim(),
      nostalgiaNote:
        newNostalgiaNote.trim() ||
        `${selectedGame.year}년 ${selectedGame.title}의 추억을 되새기는 사용자 추가 명장면입니다.`,
    };
    const nextClipIndex = selectedGame.clips.length;
    commitGameUpdate((g) => ({
      ...g,
      clips: [...g.clips, newClip],
    }));
    setNewClipTitle('');
    setNewNostalgiaNote('');
    setStatusMsg({
      type: 'ok',
      text: `'${newClip.clipTitle}' 장면을 추가했습니다. 바로 재생 버튼으로 확인할 수 있습니다.`,
    });
    onPlayGameClip(selectedGame.gameId, nextClipIndex);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(playlist, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'retro-games-1996-2003-playlist.json';
    link.click();
    URL.revokeObjectURL(url);
    setStatusMsg({ type: 'ok', text: '현재 플레이리스트를 JSON 파일로 내보냈습니다.' });
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const { data, error } = validateAndSanitizePlaylist(parsed);
      if (error || !data) {
        setStatusMsg({ type: 'err', text: error ?? 'JSON 가져오기에 실패했습니다.' });
        return;
      }
      onUpdatePlaylist(data);
      const first = data.games[0];
      if (first) {
        setSelectedGameId(first.gameId);
        setGameUrlInput(first.videoId);
        setFallbackInput(first.fallbackVideoIds.join(', '));
      }
      setStatusMsg({
        type: 'ok',
        text: `JSON 가져오기 완료 (${data.games.length}편 적용, 통계 필드 자동 정화).`,
      });
    } catch {
      setStatusMsg({ type: 'err', text: '유효한 JSON 파일이 아닙니다. 파일 형식을 확인해 주세요.' });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* JSON 가져오기 / 내보내기 / 초기화 툴바 */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#2d2923] pb-3">
        <button
          id="editor-export-json-btn"
          type="button"
          onClick={handleExportJson}
          className="inline-flex items-center gap-1.5 rounded border border-[#3a332b] bg-[#211e19] px-2.5 py-1.5 text-xs font-medium text-[#efe8dc] transition-colors hover:bg-[#2d2821]"
        >
          <Download className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
          JSON 내보내기
        </button>

        <button
          id="editor-import-json-btn"
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded border border-[#3a332b] bg-[#211e19] px-2.5 py-1.5 text-xs font-medium text-[#efe8dc] transition-colors hover:bg-[#2d2821]"
        >
          <Upload className="h-3.5 w-3.5 text-[#6d8fa8]" aria-hidden="true" />
          JSON 가져오기
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImportJsonFile}
          className="hidden"
        />

        <button
          id="editor-reset-default-btn"
          type="button"
          onClick={() => {
            onResetDefault();
            setTimeDrafts({});
            setStatusMsg({ type: 'ok', text: '기본 1996~2003 검증 아카이브로 초기화했습니다.' });
          }}
          className="ml-auto inline-flex items-center gap-1 rounded border border-[#3a332b] bg-[#1a1714] px-2.5 py-1.5 text-xs text-[#b4aa99] transition-colors hover:border-[#c94a2f] hover:text-[#efe8dc]"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          초기화
        </button>
      </div>

      {statusMsg && (
        <div
          className={`rounded border px-3 py-2 text-xs ${
            statusMsg.type === 'ok'
              ? 'border-[#6f9469]/50 bg-[#192418] text-[#b4d6ae]'
              : 'border-[#c94a2f]/60 bg-[#2a1916] text-[#f5b4a6]'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* 편집 대상 게임 선택 */}
      <div>
        <label htmlFor="editor-game-select" className="mb-1 block text-xs font-medium text-[#b4aa99]">
          편집할 게임 선택
        </label>
        <select
          id="editor-game-select"
          value={selectedGame?.gameId ?? ''}
          onChange={(e) => handleSelectGame(e.target.value)}
          className="w-full rounded-md border border-[#3a332b] bg-[#141210] px-3 py-2 text-xs text-[#efe8dc] focus:border-[#d49b35] focus:outline-none"
        >
          {playlist.games.map((g) => (
            <option key={g.gameId} value={g.gameId}>
              [{g.year}] {g.title} ({g.clips.length}개 장면)
            </option>
          ))}
        </select>
      </div>

      {selectedGame && (
        <div className="archive-scroll flex max-h-[560px] flex-col gap-3.5 overflow-y-auto pr-1">
          {/* 유튜브 URL 및 예비 영상 수정 */}
          <div className="archive-inset rounded-md p-3">
            <h3 className="text-xs font-bold text-[#d49b35]">유튜브 영상 소스 설정</h3>
            <div className="mt-2.5 flex flex-col gap-2">
              <div>
                <label htmlFor="editor-primary-url" className="mb-1 block text-[11px] text-[#82796b]">
                  주 유튜브 URL 또는 videoId
                </label>
                <input
                  id="editor-primary-url"
                  type="text"
                  value={gameUrlInput}
                  onChange={(e) => setGameUrlInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... 또는 11자리 ID"
                  className="font-mono-code w-full rounded border border-[#3a332b] bg-[#141210] px-2.5 py-1.5 text-xs text-[#efe8dc] focus:border-[#d49b35] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="editor-fallback-urls" className="mb-1 block text-[11px] text-[#82796b]">
                  예비 영상 ID/URL (쉼표 구분)
                </label>
                <input
                  id="editor-fallback-urls"
                  type="text"
                  value={fallbackInput}
                  onChange={(e) => setFallbackInput(e.target.value)}
                  placeholder="예: vN9xBZQEjN8, LLyWJ0v4btw"
                  className="font-mono-code w-full rounded border border-[#3a332b] bg-[#141210] px-2.5 py-1.5 text-xs text-[#efe8dc] focus:border-[#d49b35] focus:outline-none"
                />
              </div>
              <button
                id="editor-save-video-btn"
                type="button"
                onClick={handleSaveVideoSource}
                className="mt-1 inline-flex items-center justify-center gap-1.5 rounded bg-[#c94a2f] px-3 py-1.5 text-xs font-semibold text-[#efe8dc] transition-colors hover:bg-[#df5b3f]"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                영상 주소 저장
              </button>
            </div>
          </div>

          {/* 기존 클립 목록 수정 */}
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-bold text-[#efe8dc]">등록된 구간 ({selectedGame.clips.length}개)</h3>
            {selectedGame.clips.map((clip, idx) => {
              const draftKey = `${selectedGame.gameId}-${idx}`;
              const startVal = timeDrafts[draftKey]?.start ?? formatTime(clip.startSeconds);
              const endVal = timeDrafts[draftKey]?.end ?? formatTime(clip.endSeconds);
              return (
                <div key={draftKey} className="archive-inset rounded-md p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <select
                      aria-label={`장면 ${idx + 1} 유형`}
                      value={clip.sceneType}
                      onChange={(e) =>
                        handleApplyClipEdit(idx, { sceneType: e.target.value as SceneType })
                      }
                      className="rounded border border-[#3a332b] bg-[#141210] px-2 py-1 text-[11px] text-[#e8ba62]"
                    >
                      {SCENE_TYPES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPlayGameClip(selectedGame.gameId, idx)}
                        className="rounded border border-[#3a332b] bg-[#1a1814] px-2 py-1 text-[11px] text-[#efe8dc] hover:border-[#d49b35]"
                      >
                        재생
                      </button>
                      <button
                        type="button"
                        aria-label={`장면 ${idx + 1} 삭제`}
                        onClick={() => handleDeleteClip(idx)}
                        className="rounded border border-[#3a332b] bg-[#1a1814] p-1 text-[#b4aa99] hover:border-[#c94a2f] hover:text-[#ef836b]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    aria-label={`장면 ${idx + 1} 제목`}
                    value={clip.clipTitle}
                    onChange={(e) => handleApplyClipEdit(idx, { clipTitle: e.target.value })}
                    className="mt-2 w-full rounded border border-[#3a332b] bg-[#141210] px-2.5 py-1.5 text-xs text-[#efe8dc]"
                  />

                  <div className="mt-2 grid grid-cols-[1fr_1fr_auto] items-center gap-1.5">
                    <input
                      type="text"
                      aria-label={`장면 ${idx + 1} 시작 시각`}
                      value={startVal}
                      onChange={(e) =>
                        setTimeDrafts((prev) => ({
                          ...prev,
                          [draftKey]: { start: e.target.value, end: endVal },
                        }))
                      }
                      placeholder="MM:SS"
                      className="font-mono-code rounded border border-[#3a332b] bg-[#141210] px-2 py-1 text-xs text-[#efe8dc]"
                    />
                    <input
                      type="text"
                      aria-label={`장면 ${idx + 1} 종료 시각`}
                      value={endVal}
                      onChange={(e) =>
                        setTimeDrafts((prev) => ({
                          ...prev,
                          [draftKey]: { start: startVal, end: e.target.value },
                        }))
                      }
                      placeholder="MM:SS"
                      className="font-mono-code rounded border border-[#3a332b] bg-[#141210] px-2 py-1 text-xs text-[#efe8dc]"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveClipTime(idx)}
                      className="rounded bg-[#2d2821] px-2.5 py-1 text-[11px] font-semibold text-[#e8ba62] hover:bg-[#3b342a]"
                    >
                      구간 적용
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 새 클립 구간 추가 */}
          <div className="archive-inset rounded-md border-dashed p-3">
            <h3 className="text-xs font-bold text-[#9bc494]">+ 새 구간(MM:SS) 추가</h3>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              <select
                aria-label="새 장면 유형"
                value={newSceneType}
                onChange={(e) => setNewSceneType(e.target.value as SceneType)}
                className="rounded border border-[#3a332b] bg-[#141210] px-2 py-1.5 text-xs text-[#efe8dc]"
              >
                {SCENE_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <input
                id="editor-new-start"
                type="text"
                value={newStartStr}
                onChange={(e) => setNewStartStr(e.target.value)}
                placeholder="시작 (MM:SS)"
                className="font-mono-code rounded border border-[#3a332b] bg-[#141210] px-2 py-1.5 text-xs text-[#efe8dc]"
              />
              <input
                id="editor-new-end"
                type="text"
                value={newEndStr}
                onChange={(e) => setNewEndStr(e.target.value)}
                placeholder="종료 (MM:SS)"
                className="font-mono-code rounded border border-[#3a332b] bg-[#141210] px-2 py-1.5 text-xs text-[#efe8dc]"
              />
            </div>
            <input
              id="editor-new-title"
              type="text"
              value={newClipTitle}
              onChange={(e) => setNewClipTitle(e.target.value)}
              placeholder="장면 제목 (예: 숨겨진 보스전 돌파)"
              className="mt-2 w-full rounded border border-[#3a332b] bg-[#141210] px-2.5 py-1.5 text-xs text-[#efe8dc]"
            />
            <textarea
              id="editor-new-note"
              rows={2}
              value={newNostalgiaNote}
              onChange={(e) => setNewNostalgiaNote(e.target.value)}
              placeholder="당시 게이머 감성의 짧은 추억 해설 (선택)"
              className="mt-2 w-full rounded border border-[#3a332b] bg-[#141210] px-2.5 py-1.5 text-xs text-[#efe8dc]"
            />
            <button
              id="editor-add-clip-btn"
              type="button"
              onClick={handleAddClip}
              className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#6f9469] px-3 py-2 text-xs font-bold text-[#111410] transition-colors hover:bg-[#82aa7c]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              새 장면 추가 및 재생
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
