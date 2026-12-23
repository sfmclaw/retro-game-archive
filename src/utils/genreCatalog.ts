import type { ArchiveGameEntry } from '../types/archive';

/**
 * 25개 이상의 세부 장르 표기를 탐색하기 쉬운 11개 대분류 장르로 묶어 주는 매핑 유틸리티.
 * 각 작품 카드에는 원작의 세부 장르(예: "잠입 액션", "인생 시뮬레이션")를 그대로 유지하고,
 * 상단 장르 필터 바에서는 파편화 없이 직관적인 대분류로 필터링합니다.
 */
export type MacroGenre =
  | 'RPG'
  | '액션 RPG'
  | 'SRPG'
  | 'MMORPG'
  | 'RTS'
  | '턴제·전술'
  | 'FPS'
  | '액션·잠입'
  | '시뮬레이션'
  | '어드벤처'
  | '스포츠·레이싱';

export const MACRO_GENRE_ORDER: MacroGenre[] = [
  'RPG',
  '액션 RPG',
  'SRPG',
  'MMORPG',
  'RTS',
  '턴제·전술',
  'FPS',
  '액션·잠입',
  '시뮬레이션',
  '어드벤처',
  '스포츠·레이싱',
];

export function getMacroGenre(rawGenre: string): MacroGenre {
  const g = rawGenre.trim();
  const upper = g.toUpperCase();

  if (upper.includes('MMORPG')) return 'MMORPG';
  if (upper.includes('SRPG') || g.includes('전략 RPG')) return 'SRPG';
  if (g.includes('액션 RPG')) return '액션 RPG';
  if (upper.includes('FPS')) return 'FPS';
  if (upper.includes('RTS') || g === '실시간 전략') return 'RTS';
  if (
    g.includes('턴제') ||
    g.includes('실시간 전술') ||
    g === '전략' ||
    g.includes('전술')
  ) {
    return '턴제·전술';
  }
  if (
    g.includes('시뮬레이션') ||
    g.includes('도시 건설') ||
    g.includes('건설') ||
    g.includes('경영') ||
    g.includes('갓 게임') ||
    g.includes('항해')
  ) {
    return '시뮬레이션';
  }
  if (g.includes('스포츠') || g.includes('레이싱')) return '스포츠·레이싱';
  if (g.includes('어드벤처')) return '어드벤처';
  if (g.includes('액션') || g.includes('잠입')) return '액션·잠입';
  if (upper.includes('RPG')) return 'RPG';
  return '액션·잠입';
}

export type CurationThemeId =
  | 'all'
  | 'korean-dev'
  | 'pcbang-legend'
  | 'magazine-korean'
  | 'cheat-included';

export interface CurationThemeMeta {
  id: CurationThemeId;
  label: string;
  shortLabel: string;
  description: string;
}

export const CURATION_THEMES: CurationThemeMeta[] = [
  {
    id: 'all',
    label: '전체 컬렉션',
    shortLabel: '전체',
    description: '1996~2003년 수록 명작 전체',
  },
  {
    id: 'korean-dev',
    label: '한국 개발 명작',
    shortLabel: '국산 명작',
    description: '소프트맥스·손노리·조이온·판타그램·넥슨·엔씨 등 한국 개발사의 전설',
  },
  {
    id: 'pcbang-legend',
    label: 'PC방 · 배틀넷 전설',
    shortLabel: 'PC방 전설',
    description: '1998~2003년 동네 PC방 야간 정액제와 멀티플레이를 달군 주역',
  },
  {
    id: 'magazine-korean',
    label: '잡지 부록 · 한글판 추억',
    shortLabel: '잡지부록·한글판',
    description: 'PC파워진·게임챔프 번들 CD와 정식 우리말 더빙/번역으로 기억되는 명작',
  },
  {
    id: 'cheat-included',
    label: '치트 · 콘솔 비기 수록',
    shortLabel: '치트 수록',
    description: '즉시 복사 가능한 치트 코드나 콘솔 비기가 수록된 작품',
  },
];

const KOREAN_DEV_GAME_IDS = new Set([
  'genesis-2',
  'kingdom-of-the-winds',
  'forgotten-saga',
  'hwanse-chwihojeon', // 주의: 컴파일 원작이나 한국 개발사는 아님 -> 아래 developer 검사에서도 분리
  'rhapsody-of-zephyr',
  'genesis-tempest',
  'lineage-1',
  'genesis-3',
  'chungmugongjeon-2',
  'imjinrok-2',
  'arcturus',
  'genesis-3-part-2',
  'cheonnyeon-sinhwa',
  'whiteday',
  'kingdom-under-fire',
  'astonishia-story-r',
  'narcillion',
  'maplestory-2003',
  'cheollang-yeoljeon',
]);
// 환세취호전은 일본 컴파일 개발(한국 삼성전자/잡지 정발 대히트)이므로 국산 개발사 목록에서 제외하고 잡지부록·한글판에 배치
KOREAN_DEV_GAME_IDS.delete('hwanse-chwihojeon');

const PCBANG_LEGEND_IDS = new Set([
  'kingdom-of-the-winds',
  'diablo-1',
  'warcraft-2',
  'quake-1996',
  'duke-nukem-3d',
  'cnc-red-alert',
  'age-of-empires-1',
  'quake-2',
  'atomic-bomberman',
  'nfs-2-se',
  'starcraft',
  'lineage-1',
  'half-life',
  'rainbow-six',
  'fifa-98',
  'age-of-empires-2',
  'quake-3-arena',
  'unreal-tournament',
  'worms-armageddon',
  'imjinrok-2',
  'diablo-2',
  'cnc-red-alert-2',
  'counter-strike',
  'nox',
  'cheonnyeon-sinhwa',
  'kingdom-under-fire',
  'rtcw',
  'warcraft-3',
  'battlefield-1942',
  'age-of-mythology',
  'mohaa',
  'dungeon-siege',
  'maplestory-2003',
  'call-of-duty',
  'cnc-generals',
  'nfs-underground',
]);

const MAGAZINE_KOREAN_MEMORIES_IDS = new Set([
  'farland-tactics-1',
  'homm-2',
  'civilization-2',
  'settlers-2',
  'farland-tactics-2',
  'hwanse-chwihojeon',
  'forgotten-saga',
  'total-annihilation',
  'dungeon-keeper',
  'theme-hospital',
  'curse-of-monkey-island',
  'baldurs-gate-1',
  'fallout-2',
  'commandos-1',
  'caesar-3',
  'samgukji-jojojeon',
  'uncharted-waters-4',
  'homm-3',
  'planescape-torment',
  'simcity-3000',
  'rollercoaster-tycoon',
  'pharaoh',
  'ys-2-eternal',
  'legend-of-heroes-5',
  'tiberian-sun',
  'the-sims',
  'shogun-total-war',
  'alice-2000',
  'zwei',
  'max-payne',
  'commandos-2',
  'black-and-white',
  'civilization-3',
  'tropico',
  'astonishia-story-r',
  'narcillion',
  'rollercoaster-tycoon-2',
  'neverwinter-nights',
  'stronghold-crusader',
  'syberia',
  'simcity-4',
  'prince-of-persia-sot',
  'ys-6-napishtim',
  'cheollang-yeoljeon',
]);

/** 팁 문자열 안에서 작은따옴표로 감싼 영문/숫자/특수기호 치트 코드 후보를 추출합니다. */
export function extractCheatCodesFromTip(tip: string): string[] {
  const codes: string[] = [];
  const regex = /'([A-Za-z0-9!;:_+\-./\s]{3,36})'/g;
  let match = regex.exec(tip);
  while (match !== null) {
    const candidate = match[1].trim();
    // 단순 일반 영단어/해상도/단축키 설명이 아닌 실제 콘솔·치트 명령어 판별
    if (
      /[A-Za-z!]/.test(candidate) &&
      !/^(Shift|Ctrl|Alt|Tab|Enter|Space|Esc|F\d+|WASD)$/i.test(candidate)
    ) {
      codes.push(candidate);
    }
    match = regex.exec(tip);
  }
  return codes;
}

export function gameHasCheatTip(game: ArchiveGameEntry): boolean {
  return game.dossier.magazineTips.some(
    (tip) =>
      /^\[(치트|콘솔)/.test(tip.trim()) ||
      (tip.includes('치트') && extractCheatCodesFromTip(tip).length > 0),
  );
}

export function matchesCurationTheme(
  game: ArchiveGameEntry,
  theme: CurationThemeId,
): boolean {
  if (theme === 'all') return true;
  if (theme === 'korean-dev') {
    if (game.curationTags?.includes('korean-dev')) return true;
    return KOREAN_DEV_GAME_IDS.has(game.gameId);
  }
  if (theme === 'pcbang-legend') {
    if (game.curationTags?.includes('pcbang-legend')) return true;
    return PCBANG_LEGEND_IDS.has(game.gameId);
  }
  if (theme === 'magazine-korean') {
    if (game.curationTags?.includes('magazine-korean')) return true;
    return MAGAZINE_KOREAN_MEMORIES_IDS.has(game.gameId);
  }
  if (theme === 'cheat-included') {
    return gameHasCheatTip(game);
  }
  return true;
}

/** 한국 게이머들이 흔히 부르는 약칭·별명 매핑 (검색 편의성 극대화) */
const GAME_NICKNAME_MAP: Record<string, string[]> = {
  'genesis-2': ['창2', '창세기2', '흑태자', '이올린'],
  'kingdom-of-the-winds': ['구바람', '바람', '넥슨바람', '국내성', '부여성'],
  'diablo-1': ['디1', '디아1', '도살자', '부처'],
  'warcraft-2': ['워2', '워크2'],
  'farland-tactics-1': ['파택1', '파택', '파랜드1'],
  'homm-2': ['히어로즈2', '히마매2'],
  'civilization-2': ['문명2'],
  'cnc-red-alert': ['레드얼럿1', '레얼1', '적색경보'],
  'forgotten-saga': ['포가튼', '손노리'],
  'hwanse-chwihojeon': ['환세', '취호전', '아타호', '린샹', '스마슈', '맹호광파참'],
  'farland-tactics-2': ['파택2', '파택', '어빈', '카린'],
  'age-of-empires-1': ['에이지1', '에오엠1', '빅대디'],
  'nfs-2-se': ['니드2', '니드포2', '맥라렌'],
  'rhapsody-of-zephyr': ['서풍', '시라노', '창세기전외전'],
  'genesis-tempest': ['템페스트', '클라우제비츠'],
  starcraft: ['스1', '스타1', '브루드워', '쇼미더머니', '배틀넷'],
  'lineage-1': ['린1', '말하는섬', '기란성', '공성전'],
  'half-life': ['하프', '하프1', '고든프리먼', '빠루'],
  'baldurs-gate-1': ['발더스1', '발게1', '민스크'],
  'rainbow-six': ['레인보우', '레식', '벙커맵'],
  'samgukji-jojojeon': ['조조전', '코에이삼국지'],
  'ff7-pc': ['파판7', '파이널판타지7', '클라우드', '세피로스'],
  'fifa-98': ['피파', '로드투월드컵'],
  'genesis-3': ['창3', '살라딘', '시반슈미터', '철가면'],
  'uncharted-waters-4': ['대항4', '대항해4', '포르토에스타도', '라파엘', '릴'],
  'age-of-empires-2': ['에이지2', '에오엠2', '성주시대', '팔라딘'],
  'homm-3': ['히어로즈3', '히마매3', '에라시아'],
  'planescape-torment': ['토먼트', '이름없는자', '모르테'],
  'simcity-3000': ['심3', '심시티3'],
  'rollercoaster-tycoon': ['롤코타', '롤코1', '놀이공원'],
  'quake-3-arena': ['퀘3', '퀘이크3'],
  'unreal-tournament': ['언토', '언리얼토너먼트'],
  'worms-armageddon': ['웜즈', '슈퍼양', '할렐루야'],
  'chungmugongjeon-2': ['충무공전', '이순신'],
  'imjinrok-2': ['임진록', '조선의반격', '거북선'],
  arcturus: ['악튜', '시즈', '마리아', '그라비티', '손노리'],
  'genesis-3-part-2': ['창3파트2', '파트2', '베라모드', '살라딘'],
  'ys-2-eternal': ['이스2', '이스이터널', '아돌', '리리아'],
  'legend-of-heroes-5': ['영전5', '영웅전설5', '바다의함가', '폴트', '우나', '맥베인', '가갈브'],
  'tiberian-sun': ['타이베리안선', '타선', '씨앤씨2', '노드'],
  'rollercoaster-tycoon-2': ['롤코2', '롤코타2', '식스플래그'],
  'diablo-2': ['디2', '디아2', '카우방', '메피스토', '바알', '조던링'],
  'cnc-red-alert-2': ['레드얼럿2', '레얼2', '키로프', '프리즘탱크'],
  'counter-strike': ['카스', '카스1.5', '카스1.6', '더스트2'],
  'the-sims': ['심즈1', '로즈버드'],
  'cheonnyeon-sinhwa': ['천년', '화랑', '고구려'],
  whiteday: ['화데', '연두고', '수위아저씨', '한소영'],
  zwei: ['쯔바이', '피피로', '포크루', '팔콤'],
  'kingdom-under-fire': ['킹덤언더파이어', '커프', '릭블러드', '큐리안'],
  rtcw: ['울펜', '울펜슈타인'],
  'civilization-3': ['문명3'],
  'warcraft-3': ['워3', '워크3', '레인오브카오스', '카오스', '아서스', '일리단', '쓰랄'],
  'astonishia-story-r': ['어스토', '어스토R', '로이드', '패스맨'],
  narcillion: ['나르실리온', '그리곤'],
  'age-of-mythology': ['미쏠로지', '에오미', '아르칸토스'],
  mohaa: ['메달오브아너', '오마하', '노르망디'],
  'gta-3': ['그타3'],
  'gta-vice-city': ['바이스시티', '그타바이스'],
  'maplestory-2003': ['옛날메이플', '빅뱅전', '메이플', '헤네시스', '발록'],
  'cheollang-yeoljeon': ['천랑', '연오랑', '월하랑', '박성우'],
  'call-of-duty': ['콜오브듀티1', '콜옵1'],
  kotor: ['구공화국', '스타워즈구공화국'],
  'simcity-4': ['심4', '러시아워'],
  'cnc-generals': ['제너럴', '씨앤씨제너럴'],
  'nfs-underground': ['언더그라운드', '니드포언더그라운드'],
  'ys-6-napishtim': ['이스6', '나피스팀'],
};

/** 공백·특수기호를 제거한 정규화 문자열을 반환해 띄어쓰기 무관 검색을 지원합니다. */
export function normalizeForSearch(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\s\-_:·.,!?'"+/()[\]]+/g, '');
}

export function textMatchesQuery(target: string | undefined, rawQuery: string): boolean {
  if (!target) return false;
  const qLower = rawQuery.toLowerCase();
  if (target.toLowerCase().includes(qLower)) return true;
  const qNorm = normalizeForSearch(rawQuery);
  if (!qNorm) return true;
  return normalizeForSearch(target).includes(qNorm);
}

export function getGameNicknames(gameId: string): string[] {
  return GAME_NICKNAME_MAP[gameId] ?? [];
}
