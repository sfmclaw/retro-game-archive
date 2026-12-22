import { useRef, useState } from 'react';
import {
  Download,
  ImagePlus,
  Play,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ArchiveData, SceneType, ScreenshotFrame } from '../types/archive';
import { isSafeImageSrc, validateAndSanitizeArchive } from '../utils/archiveStorage';

interface ArchiveEditorProps {
  archive: ArchiveData;
  activeGameId: string | null;
  onUpdateArchive: (next: ArchiveData) => void;
  onResetDefault: () => void;
  onJumpToGameScene: (gameId: string, sceneId: string) => void;
}

const SCENE_TYPES: SceneType[] = ['오프닝', '명장면', '보스전', '엔딩'];

/**
 * 인라인 스크린샷 아카이브 편집기.
 * 이미지 URL 또는 로컬 사진 파일(DataURL 변환)로 나만의 추억 스크린샷을 추가·편집하고,
 * JSON 내보내기/가져오기 및 기본 원작 아카이브 복원을 지원합니다.
 */
export function ArchiveEditor({
  archive,
  activeGameId,
  onUpdateArchive,
  onResetDefault,
  onJumpToGameScene,
}: ArchiveEditorProps) {
  const initialGameId =
    activeGameId && archive.games.some((g) => g.gameId === activeGameId)
      ? activeGameId
      : (archive.games[0]?.gameId ?? '');

  const [selectedGameId, setSelectedGameId] = useState<string>(initialGameId);
  const selectedGame =
    archive.games.find((g) => g.gameId === selectedGameId) ?? archive.games[0] ?? null;

  const [selectedSceneId, setSelectedSceneId] = useState<string>(
    selectedGame?.scenes[0]?.sceneId ?? '',
  );
  const selectedScene =
    selectedGame?.scenes.find((s) => s.sceneId === selectedSceneId) ??
    selectedGame?.scenes[0] ??
    null;

  const [newImgSrc, setNewImgSrc] = useState('');
  const [newMomentTag, setNewMomentTag] = useState('');
  const [newCaption, setNewCaption] = useState('');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const jsonImportInputRef = useRef<HTMLInputElement | null>(null);
  const photoUploadInputRef = useRef<HTMLInputElement | null>(null);

  const handleSelectGameChange = (nextGameId: string) => {
    setSelectedGameId(nextGameId);
    const nextGame = archive.games.find((g) => g.gameId === nextGameId);
    setSelectedSceneId(nextGame?.scenes[0]?.sceneId ?? '');
    setStatusMessage(null);
  };

  const updateCurrentScene = (
    updater: (scene: ArchiveData['games'][number]['scenes'][number]) => ArchiveData['games'][number]['scenes'][number],
  ) => {
    if (!selectedGame || !selectedScene) return;
    const nextArchive: ArchiveData = {
      ...archive,
      games: archive.games.map((g) => {
        if (g.gameId !== selectedGame.gameId) return g;
        return {
          ...g,
          scenes: g.scenes.map((s) => (s.sceneId === selectedScene.sceneId ? updater(s) : s)),
        };
      }),
    };
    onUpdateArchive(nextArchive);
  };

  const handleAddFrame = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGame || !selectedScene) return;
    if (!isSafeImageSrc(newImgSrc)) {
      setStatusMessage({
        type: 'err',
        text: '올바른 이미지 주소(https://, ./screenshots/...) 또는 사진 파일을 선택해 주세요.',
      });
      return;
    }
    const nextId = `custom-${Date.now().toString(36)}`;
    const nextFrame: ScreenshotFrame = {
      id: nextId,
      src: newImgSrc.trim(),
      width: 640,
      height: 480,
      caption: newCaption.trim() || `${selectedGame.title} — ${selectedScene.sceneTitle}`,
      ...(newMomentTag.trim() ? { momentTag: newMomentTag.trim() } : {}),
    };
    updateCurrentScene((sc) => ({
      ...sc,
      frames: [...sc.frames, nextFrame],
    }));
    setNewImgSrc('');
    setNewMomentTag('');
    setNewCaption('');
    setStatusMessage({ type: 'ok', text: '새 스크린샷 프레임을 추가하고 저장했습니다.' });
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatusMessage({ type: 'err', text: '이미지 파일(PNG, JPG, WebP, GIF)만 업로드할 수 있습니다.' });
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setStatusMessage({ type: 'err', text: '로컬 저장 공간 보호를 위해 2.5MB 이하 이미지를 사용해 주세요.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewImgSrc(reader.result);
        setStatusMessage({ type: 'ok', text: `'${file.name}' 이미지를 불러왔습니다. 추가 버튼을 눌러 반영하세요.` });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDeleteFrame = (frameId: string) => {
    if (!selectedScene) return;
    if (selectedScene.frames.length <= 1) {
      setStatusMessage({ type: 'err', text: '각 장면에는 최소 1장 이상의 스크린샷이 필요합니다.' });
      return;
    }
    updateCurrentScene((sc) => ({
      ...sc,
      frames: sc.frames.filter((fr) => fr.id !== frameId),
    }));
    setStatusMessage({ type: 'ok', text: '선택한 스크린샷 프레임을 삭제했습니다.' });
  };

  const handleUpdateFrameCaption = (frameId: string, caption: string) => {
    updateCurrentScene((sc) => ({
      ...sc,
      frames: sc.frames.map((fr) => (fr.id === frameId ? { ...fr, caption } : fr)),
    }));
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'retro-game-screenshot-archive.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage({ type: 'ok', text: '현재 스크린샷 아카이브를 JSON 파일로 내보냈습니다.' });
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const { data, error } = validateAndSanitizeArchive(parsed);
        if (error || !data) {
          setStatusMessage({ type: 'err', text: error ?? '유효하지 않은 아카이브 JSON입니다.' });
          return;
        }
        onUpdateArchive(data);
        setStatusMessage({
          type: 'ok',
          text: `${data.games.length}편의 커스텀 아카이브를 검증 후 불러왔습니다.`,
        });
      } catch {
        setStatusMessage({ type: 'err', text: 'JSON 문법 오류로 파일을 읽지 못했습니다.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  if (!selectedGame || !selectedScene) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3.5 text-xs">
      {/* 상단 JSON 백업 / 복원 바 */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          id="btn-export-json"
          type="button"
          onClick={handleExportJson}
          className="inline-flex items-center gap-1 rounded border border-[#3a332a] bg-[#211e19] px-2.5 py-1.5 text-[11px] font-medium text-[#efe8dc] hover:border-[#d49b35]"
        >
          <Download className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
          JSON 내보내기
        </button>

        <button
          id="btn-import-json"
          type="button"
          onClick={() => jsonImportInputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded border border-[#3a332a] bg-[#211e19] px-2.5 py-1.5 text-[11px] font-medium text-[#efe8dc] hover:border-[#6f9469]"
        >
          <Upload className="h-3.5 w-3.5 text-[#6f9469]" aria-hidden="true" />
          JSON 가져오기
        </button>
        <input
          ref={jsonImportInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImportJson}
          className="hidden"
        />

        <button
          id="btn-reset-archive"
          type="button"
          onClick={() => {
            onResetDefault();
            setStatusMessage({ type: 'ok', text: '기본 원작 스크린샷 아카이브로 복원했습니다.' });
          }}
          className="inline-flex items-center gap-1 rounded border border-[#3a332a] bg-[#211e19] px-2.5 py-1.5 text-[11px] text-[#b4aa99] hover:border-[#c94a2f] hover:text-[#f5b4a6]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          기본값 복원
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`rounded border px-3 py-2 text-[11px] ${
            statusMessage.type === 'ok'
              ? 'border-[#6f9469]/50 bg-[#182317] text-[#b8dfb2]'
              : 'border-[#c94a2f]/60 bg-[#2a1714] text-[#f7b1a1]'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* 편집 대상 게임 및 장면 선택 */}
      <div className="archive-inset flex flex-col gap-2.5 rounded-md p-3">
        <div>
          <label htmlFor="editor-game-select" className="block text-[11px] font-medium text-[#b4aa99]">
            편집할 작품
          </label>
          <select
            id="editor-game-select"
            value={selectedGame.gameId}
            onChange={(e) => handleSelectGameChange(e.target.value)}
            className="mt-1 w-full rounded border border-[#38322a] bg-[#141210] px-2.5 py-1.5 text-xs text-[#efe8dc] focus:border-[#d49b35] focus:outline-none"
          >
            {archive.games.map((g) => (
              <option key={g.gameId} value={g.gameId}>
                [{g.year}] {g.title} ({g.scenes.reduce((s, sc) => s + sc.frames.length, 0)}장)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="editor-scene-select" className="block text-[11px] font-medium text-[#b4aa99]">
            편집할 막(장면)
          </label>
          <div className="mt-1 flex gap-1.5">
            <select
              id="editor-scene-select"
              value={selectedScene.sceneId}
              onChange={(e) => setSelectedSceneId(e.target.value)}
              className="flex-1 rounded border border-[#38322a] bg-[#141210] px-2.5 py-1.5 text-xs text-[#efe8dc] focus:border-[#d49b35] focus:outline-none"
            >
              {selectedGame.scenes.map((sc) => (
                <option key={sc.sceneId} value={sc.sceneId}>
                  [{sc.sceneType}] {sc.sceneTitle} ({sc.frames.length}장)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onJumpToGameScene(selectedGame.gameId, selectedScene.sceneId)}
              title="이 장면 바로 감상하기"
              className="inline-flex items-center gap-1 rounded bg-[#c94a2f] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#df5b3f]"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              보기
            </button>
          </div>
        </div>

        {/* 장면 유형 & 추억 해설 편집 */}
        <div className="grid grid-cols-1 gap-2">
          <div>
            <label htmlFor="editor-scene-type" className="block text-[11px] text-[#82796b]">
              장면 분류
            </label>
            <select
              id="editor-scene-type"
              value={selectedScene.sceneType}
              onChange={(e) =>
                updateCurrentScene((sc) => ({ ...sc, sceneType: e.target.value as SceneType }))
              }
              className="mt-1 w-full rounded border border-[#38322a] bg-[#141210] px-2 py-1.5 text-xs text-[#efe8dc]"
            >
              {SCENE_TYPES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="editor-scene-note" className="block text-[11px] text-[#82796b]">
              추억 해설 문구
            </label>
            <textarea
              id="editor-scene-note"
              rows={3}
              value={selectedScene.nostalgiaNote}
              onChange={(e) =>
                updateCurrentScene((sc) => ({ ...sc, nostalgiaNote: e.target.value }))
              }
              className="mt-1 w-full rounded border border-[#38322a] bg-[#141210] p-2 text-xs leading-5 text-[#efe8dc] focus:border-[#d49b35] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* 현재 장면의 스크린샷 프레임 목록 */}
      <div className="archive-scroll flex max-h-[240px] flex-col gap-2 overflow-y-auto pr-1">
        {selectedScene.frames.map((fr, idx) => (
          <div
            key={fr.id}
            className="flex items-start gap-2 rounded border border-[#2d2923] bg-[#151310] p-2"
          >
            <img
              src={fr.src}
              alt=""
              className="h-11 w-14 shrink-0 rounded border border-[#332e27] bg-black object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-code text-[10px] text-[#d49b35]">
                  #{String(idx + 1).padStart(2, '0')} · {fr.momentTag ?? fr.id}
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteFrame(fr.id)}
                  aria-label="프레임 삭제"
                  className="rounded p-1 text-[#82796b] hover:bg-[#2a1714] hover:text-[#f5b4a6]"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
              <input
                type="text"
                value={fr.caption}
                onChange={(e) => handleUpdateFrameCaption(fr.id, e.target.value)}
                aria-label={`프레임 ${idx + 1} 캡션`}
                className="mt-1 w-full rounded border border-[#2f2a24] bg-[#1d1a16] px-2 py-1 text-[11px] text-[#efe8dc] focus:border-[#d49b35] focus:outline-none"
              />
            </div>
          </div>
        ))}
      </div>

      {/* 새 추억 스크린샷 추가 폼 */}
      <form onSubmit={handleAddFrame} className="archive-inset flex flex-col gap-2 rounded-md p-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 font-semibold text-[#e7be6d]">
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            새 스크린샷 추가
          </span>
          <button
            type="button"
            onClick={() => photoUploadInputRef.current?.click()}
            className="rounded border border-[#3a332a] bg-[#1a1815] px-2 py-1 text-[10px] text-[#cfc6b7] hover:border-[#d49b35]"
          >
            내 사진 파일 불러오기
          </button>
          <input
            ref={photoUploadInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoFileChange}
            className="hidden"
          />
        </div>

        <input
          id="editor-new-src"
          type="text"
          value={newImgSrc}
          onChange={(e) => setNewImgSrc(e.target.value)}
          placeholder="이미지 URL(https://...) 또는 위 버튼으로 파일 선택"
          className="rounded border border-[#38322a] bg-[#141210] px-2.5 py-1.5 text-[11px] text-[#efe8dc] placeholder-[#6e6659] focus:border-[#d49b35] focus:outline-none"
        />

        <div className="grid grid-cols-2 gap-1.5">
          <input
            id="editor-new-tag"
            type="text"
            value={newMomentTag}
            onChange={(e) => setNewMomentTag(e.target.value)}
            placeholder="짧은 태그 (예: 명장면)"
            className="rounded border border-[#38322a] bg-[#141210] px-2 py-1.5 text-[11px] text-[#efe8dc] placeholder-[#6e6659]"
          />
          <input
            id="editor-new-caption"
            type="text"
            value={newCaption}
            onChange={(e) => setNewCaption(e.target.value)}
            placeholder="장면 설명 캡션"
            className="rounded border border-[#38322a] bg-[#141210] px-2 py-1.5 text-[11px] text-[#efe8dc] placeholder-[#6e6659]"
          />
        </div>

        <button
          id="btn-add-frame"
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded bg-[#c94a2f] py-2 text-xs font-semibold text-white hover:bg-[#df5b3f]"
        >
          <Save className="h-3.5 w-3.5" aria-hidden="true" />
          이 장면에 스크린샷 추가
        </button>
      </form>
    </div>
  );
}
