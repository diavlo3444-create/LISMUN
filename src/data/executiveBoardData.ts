export type ChessPieceType =
  | 'king'
  | 'queen'
  | 'rook'
  | 'bishop'
  | 'knight'
  | 'pawn';

export type ChessSide = 'gold' | 'navy';

export interface BoardStartingSquare {
  boardRow: number;
  boardCol: number;
  squareNotation: string;
  pieceType: ChessPieceType;
  side: ChessSide;
  department: string;
  isSharedCourtMirror?: boolean;
}

export interface ExecutiveBoardMember {
  id: string;
  fullName: string;
  officialPosition: string;
  department: string;
  departments: readonly string[];
  hierarchicalLevel: string;
  pieceType: ChessPieceType;
  side: ChessSide;
  boardRow: number; // 0..7 (0 = Rank 8 north/top Black/Navy, 7 = Rank 1 south/bottom White/Gold)
  boardCol: number; // 0..7 (0 = File A west/left, 7 = File H east/right)
  squareNotation: string; // Standard algebraic A1..H8
}

export interface ChessHierarchyLegendItem {
  pieceType: ChessPieceType;
  pieceLabel: string;
  hierarchyTitle: string;
  scopeDescription: string;
  /** Physical chess piece count on the standard 8x8 board (2, 2, 4, 4, 4, 16 -> sum = 32) */
  count: number;
  /** Total EB individuals assigned across these pieces */
  memberCount: number;
}

export const BOARD_COLS = 8;
export const BOARD_ROWS = 8;

export const FILE_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

/**
 * Standard 8x8 chessboard parity when row 0 = Rank 8 (north) and col 0 = File A (west):
 * - a8 (0, 0) is Light
 * - h8 (0, 7) is Dark
 * - a1 (7, 0) is Dark
 * - h1 (7, 7) is Light  <-- bottom-right square is light
 * - d1 (7, 3) is Light
 * - d8 (0, 3) is Dark
 */
export function isLightSquare(row: number, col: number): boolean {
  return (row + col) % 2 === 0;
}

export function toSquareNotation(row: number, col: number): string {
  const file = FILE_LETTERS[col] ?? '?';
  const rank = BOARD_ROWS - row;
  return `${file}${rank}`;
}

/**
 * Canonical 32 physical Staunton chess pieces in exact standard starting positions:
 * - Black / Navy at Top (Rank 8 back rank + Rank 7 pawns = 16 pieces)
 * - White / Gold at Bottom (Rank 2 pawns + Rank 1 back rank = 16 pieces)
 *
 * CRITICAL RULE: Every physical piece serves ONE single department only.
 * No two departments ever share the same physical chess piece.
 */
export const BOARD_STARTING_SQUARES: readonly BoardStartingSquare[] = [
  // Rank 8 — Black / Navy Back Rank (row 0)
  { boardRow: 0, boardCol: 0, squareNotation: 'A8', pieceType: 'rook', side: 'navy', department: 'SECRETARIES' },
  { boardRow: 0, boardCol: 1, squareNotation: 'B8', pieceType: 'knight', side: 'navy', department: 'MARKETING' },
  { boardRow: 0, boardCol: 2, squareNotation: 'C8', pieceType: 'bishop', side: 'navy', department: 'MARKETING' },
  { boardRow: 0, boardCol: 3, squareNotation: 'D8', pieceType: 'queen', side: 'navy', department: 'SECRETARIES', isSharedCourtMirror: true },
  { boardRow: 0, boardCol: 4, squareNotation: 'E8', pieceType: 'king', side: 'navy', department: 'SECRETARIES' },
  { boardRow: 0, boardCol: 5, squareNotation: 'F8', pieceType: 'bishop', side: 'navy', department: 'DESIGN' },
  { boardRow: 0, boardCol: 6, squareNotation: 'G8', pieceType: 'knight', side: 'navy', department: 'DESIGN' },
  { boardRow: 0, boardCol: 7, squareNotation: 'H8', pieceType: 'rook', side: 'navy', department: 'IT' },

  // Rank 7 — Black / Navy Pawns (row 1)
  { boardRow: 1, boardCol: 0, squareNotation: 'A7', pieceType: 'pawn', side: 'navy', department: 'MARKETING' },
  { boardRow: 1, boardCol: 1, squareNotation: 'B7', pieceType: 'pawn', side: 'navy', department: 'MARKETING' },
  { boardRow: 1, boardCol: 2, squareNotation: 'C7', pieceType: 'pawn', side: 'navy', department: 'SECURITY' },
  { boardRow: 1, boardCol: 3, squareNotation: 'D7', pieceType: 'pawn', side: 'navy', department: 'SECURITY' },
  { boardRow: 1, boardCol: 4, squareNotation: 'E7', pieceType: 'pawn', side: 'navy', department: 'CEREMONIES' },
  { boardRow: 1, boardCol: 5, squareNotation: 'F7', pieceType: 'pawn', side: 'navy', department: 'CEREMONIES' },
  { boardRow: 1, boardCol: 6, squareNotation: 'G7', pieceType: 'pawn', side: 'navy', department: 'DESIGN' },
  { boardRow: 1, boardCol: 7, squareNotation: 'H7', pieceType: 'pawn', side: 'navy', department: 'IT' },

  // Rank 2 — White / Gold Pawns (row 6)
  { boardRow: 6, boardCol: 0, squareNotation: 'A2', pieceType: 'pawn', side: 'gold', department: 'VOLUNTEERS' },
  { boardRow: 6, boardCol: 1, squareNotation: 'B2', pieceType: 'pawn', side: 'gold', department: 'VOLUNTEERS' },
  { boardRow: 6, boardCol: 2, squareNotation: 'C2', pieceType: 'pawn', side: 'gold', department: 'MEDIA' },
  { boardRow: 6, boardCol: 3, squareNotation: 'D2', pieceType: 'pawn', side: 'gold', department: 'MEDIA' },
  { boardRow: 6, boardCol: 4, squareNotation: 'E2', pieceType: 'pawn', side: 'gold', department: 'PRESS' },
  { boardRow: 6, boardCol: 5, squareNotation: 'F2', pieceType: 'pawn', side: 'gold', department: 'PRESS' },
  { boardRow: 6, boardCol: 6, squareNotation: 'G2', pieceType: 'pawn', side: 'gold', department: 'DCC' },
  { boardRow: 6, boardCol: 7, squareNotation: 'H2', pieceType: 'pawn', side: 'gold', department: 'PR' },

  // Rank 1 — White / Gold Back Rank (row 7)
  { boardRow: 7, boardCol: 0, squareNotation: 'A1', pieceType: 'rook', side: 'gold', department: 'SECRETARIES' },
  { boardRow: 7, boardCol: 1, squareNotation: 'B1', pieceType: 'knight', side: 'gold', department: 'HR' },
  { boardRow: 7, boardCol: 2, squareNotation: 'C1', pieceType: 'bishop', side: 'gold', department: 'HR' },
  { boardRow: 7, boardCol: 3, squareNotation: 'D1', pieceType: 'queen', side: 'gold', department: 'SECRETARIES' },
  { boardRow: 7, boardCol: 4, squareNotation: 'E1', pieceType: 'king', side: 'gold', department: 'SECRETARIES' },
  { boardRow: 7, boardCol: 5, squareNotation: 'F1', pieceType: 'bishop', side: 'gold', department: 'LOGISTICS' },
  { boardRow: 7, boardCol: 6, squareNotation: 'G1', pieceType: 'knight', side: 'gold', department: 'LOGISTICS' },
  { boardRow: 7, boardCol: 7, squareNotation: 'H1', pieceType: 'rook', side: 'gold', department: 'IT' },
];

const SQUARE_BY_NOTATION = new Map<string, BoardStartingSquare>(
  BOARD_STARTING_SQUARES.map((sq) => [sq.squareNotation, sq])
);

function entry(
  id: string,
  fullName: string,
  officialPosition: string,
  department: string,
  departments: readonly string[],
  hierarchicalLevel: string,
  squareNotation: string
): ExecutiveBoardMember {
  const sq = SQUARE_BY_NOTATION.get(squareNotation);
  if (!sq) {
    throw new Error(`Invalid standard chess square notation: ${squareNotation}`);
  }
  return {
    id,
    fullName,
    officialPosition,
    department,
    departments,
    hierarchicalLevel,
    pieceType: sq.pieceType,
    side: sq.side,
    boardRow: sq.boardRow,
    boardCol: sq.boardCol,
    squareNotation: sq.squareNotation,
  };
}

/**
 * Executive Board individuals mapped across 32 standard chess pieces:
 * - Kings (E8, E1): Secretaries-General (sollaf mustafa, mallak abbas)
 * - Queens (D1 primary, D8 shared court mirror): Deputy Secretary-General (mohammed walid)
 * - Rooks (A8, A1, H8, H1): Senior Advisors (SECRETARIES on A8 & A1) + both IT Co-Heads (Mohammed magdi on H8, Ahmed Magdi on H1)
 * - Bishops (C8, F8, C1, F1): Same-department Heads (MARKETING on C8, DESIGN on F8, HR on C1, LOGISTICS on F1)
 * - Knights (B8, G8, B1, G1): Same-department Co-Heads (MARKETING on B8, DESIGN on G8, HR on B1, LOGISTICS on G1)
 * - Pawns (A7..H7, A2..H2): Same-department Members & Department Leaders grouped strictly within their single department
 */
export const EXECUTIVE_BOARD_MEMBERS: readonly ExecutiveBoardMember[] = [
  // =========================================================================
  // SECRETARIES (5 Unique Individuals — Lily moved from USG to Security)
  // =========================================================================
  entry(
    'sec-sg-sollaf',
    'sollaf mustafa',
    'SG',
    'SECRETARIES',
    ['SECRETARIES'],
    'Highest Secretariat Leadership · Secretary-General',
    'E8'
  ),
  entry(
    'sec-sg-mallak',
    'mallak abbas',
    'SG',
    'SECRETARIES',
    ['SECRETARIES'],
    'Highest Secretariat Leadership · Secretary-General',
    'E1'
  ),
  entry(
    'sec-dsg-mohammed',
    'mohammed walid',
    'DSG',
    'SECRETARIES',
    ['SECRETARIES'],
    'Highest Secretariat Leadership · Deputy Secretary-General',
    'D1'
  ),
  entry(
    'sec-adv-najla',
    'najla rami',
    'Senior advisors',
    'SECRETARIES',
    ['SECRETARIES'],
    'Senior Executive & Advisory Leadership',
    'A8'
  ),
  entry(
    'sec-adv-marwan',
    'marwan nasr',
    'Senior advisors',
    'SECRETARIES',
    ['SECRETARIES'],
    'Senior Executive & Advisory Leadership',
    'A1'
  ),

  // =========================================================================
  // IT (3 Members — Both IT Co-Heads remain Rooks on H8 & H1)
  // =========================================================================
  entry(
    'it-co-mohammed',
    'Mohammed magdi',
    'Co head',
    'IT',
    ['IT'],
    'Department Co-Head · Special Senior Rook Assignment',
    'H8'
  ),
  entry(
    'it-co-ahmed',
    'Ahmed Magdi',
    'Co head',
    'IT',
    ['IT'],
    'Department Co-Head · Special Senior Rook Assignment',
    'H1'
  ),
  entry(
    'it-head-saleh',
    'Saleh Samaha',
    'Head',
    'IT',
    ['IT'],
    'Department Head',
    'H7'
  ),

  // =========================================================================
  // MARKETING (8 Members — C8 Bishop, B8 Knight, A7 & B7 Pawns)
  // =========================================================================
  entry(
    'mkt-head-jayda',
    'Jayda Yasser Gad',
    'Head',
    'MARKETING',
    ['MARKETING'],
    'Department Head',
    'C8'
  ),
  entry(
    'mkt-head-hazem',
    'Hazem Al Eraki',
    'Head',
    'MARKETING',
    ['MARKETING'],
    'Department Head',
    'C8'
  ),
  entry(
    'mkt-co-areej',
    'Areej Mostafa',
    'Co head',
    'MARKETING',
    ['MARKETING'],
    'Department Co-Head',
    'B8'
  ),
  entry(
    'mkt-co-sa3ied',
    'sa3ied',
    'Co head',
    'MARKETING',
    ['MARKETING'],
    'Department Co-Head',
    'B8'
  ),
  entry(
    'mkt-co-jawaher',
    'jawaher fateh',
    'Co head',
    'MARKETING',
    ['MARKETING'],
    'Department Co-Head',
    'B8'
  ),
  entry(
    'mkt-mem-jana',
    'jana samer',
    'Member',
    'MARKETING',
    ['MARKETING'],
    'Department Member',
    'A7'
  ),
  entry(
    'mkt-mem-rayan',
    'rayan',
    'Member',
    'MARKETING',
    ['MARKETING'],
    'Department Member',
    'B7'
  ),
  entry(
    'mkt-mem-sahar',
    'sahar',
    'Member',
    'MARKETING',
    ['MARKETING'],
    'Department Member',
    'B7'
  ),

  // =========================================================================
  // DESIGN (4 Dedicated Members + Alya Ismail dual PRESS & DESIGN — F8 Bishop, G8 Knight, G7 Pawn)
  // =========================================================================
  entry(
    'des-head-saud',
    'saud alanazi',
    'Head',
    'DESIGN',
    ['DESIGN'],
    'Department Head',
    'F8'
  ),
  entry(
    'des-head-mira',
    'Mira Yassin',
    'Head',
    'DESIGN',
    ['DESIGN'],
    'Department Head',
    'F8'
  ),
  entry(
    'des-co-mahnoor',
    'mahnoor',
    'Co head',
    'DESIGN',
    ['DESIGN'],
    'Department Co-Head',
    'G8'
  ),
  entry(
    'des-mem-ahmed',
    'ahmed jameil',
    'Members',
    'DESIGN',
    ['DESIGN'],
    'Department Member',
    'G7'
  ),

  // =========================================================================
  // HR (3 Members — C1 Bishop, B1 Knight; Jana moved to Volunteers)
  // =========================================================================
  entry(
    'hr-head-ahmed',
    'Ahmed Jamiel',
    'Head',
    'HR',
    ['HR'],
    'Department Head',
    'C1'
  ),
  entry(
    'hr-co-aya',
    'aya nezar',
    'Co head',
    'HR',
    ['HR'],
    'Department Co-Head',
    'B1'
  ),
  entry(
    'hr-co-layan',
    'layan ahmed',
    'Co head',
    'HR',
    ['HR'],
    'Department Co-Head',
    'B1'
  ),

  // =========================================================================
  // LOGISTICS (4 Members — F1 Bishop, G1 Knight)
  // =========================================================================
  entry(
    'log-head-ahmed',
    'ahmed al amir',
    'Head',
    'LOGISTICS',
    ['LOGISTICS'],
    'Department Head',
    'F1'
  ),
  entry(
    'log-head-omar',
    'Omar',
    'Head',
    'LOGISTICS',
    ['LOGISTICS'],
    'Department Head',
    'F1'
  ),
  entry(
    'log-co-elias',
    'Elias Niazy',
    'Co-Head',
    'LOGISTICS',
    ['LOGISTICS'],
    'Department Co-Head',
    'G1'
  ),
  entry(
    'log-co-muaz',
    'muaz al amir',
    'Co-Head',
    'LOGISTICS',
    ['LOGISTICS'],
    'Department Co-Head',
    'G1'
  ),

  // =========================================================================
  // SECURITY (4 Members — C7 Heads Pawn, D7 Co-Head Pawn)
  // =========================================================================
  entry(
    'sec-head-zeina',
    'zeina',
    'Female head of security',
    'SECURITY',
    ['SECURITY'],
    'Department Head',
    'C7'
  ),
  entry(
    'sec-head-ward',
    'ward ajaj',
    'Head of security',
    'SECURITY',
    ['SECURITY'],
    'Department Head',
    'C7'
  ),
  entry(
    'sec-head-lily',
    'lily',
    'Head of security',
    'SECURITY',
    ['SECURITY'],
    'Department Head',
    'C7'
  ),
  entry(
    'sec-co-middo',
    'middo wazzi',
    'Co-head of security',
    'SECURITY',
    ['SECURITY'],
    'Department Co-Head',
    'D7'
  ),

  // =========================================================================
  // CEREMONIES (2 Members — E7 Head Pawn, F7 Co-Head Pawn)
  // =========================================================================
  entry(
    'cer-head-nora',
    'Nora Almolify',
    'Female Head of Ceremonies',
    'CEREMONIES',
    ['CEREMONIES'],
    'Department Head',
    'E7'
  ),
  entry(
    'cer-co-maryam',
    'Maryam Islam',
    'Co head',
    'CEREMONIES',
    ['CEREMONIES'],
    'Department Co-Head',
    'F7'
  ),

  // =========================================================================
  // VOLUNTEERS (3 Members — A2 & B2 Pawns)
  // =========================================================================
  entry(
    'vol-head-jana',
    'jana hashem',
    'Head of Volunteers',
    'VOLUNTEERS',
    ['VOLUNTEERS'],
    'Department Head',
    'A2'
  ),
  entry(
    'vol-head-rayan-rihan',
    'rayan rihan',
    'Head of Volunteers',
    'VOLUNTEERS',
    ['VOLUNTEERS'],
    'Department Head',
    'A2'
  ),
  entry(
    'vol-head-rayyan',
    'Rayyan Abu sharshoh',
    'Male head of vol',
    'VOLUNTEERS',
    ['VOLUNTEERS'],
    'Department Head',
    'B2'
  ),

  // =========================================================================
  // MEDIA (3 Members — C2 Heads Pawn, D2 Co-Head Pawn)
  // =========================================================================
  entry(
    'med-head-ghazl',
    'ghazl',
    'Head of media female',
    'MEDIA',
    ['MEDIA'],
    'Department Head',
    'C2'
  ),
  entry(
    'med-head-fahad',
    'fahad al kendi',
    'Head of media male',
    'MEDIA',
    ['MEDIA'],
    'Department Head',
    'C2'
  ),
  entry(
    'med-co-sarah',
    'sarah al kendi',
    'Co-head of media',
    'MEDIA',
    ['MEDIA'],
    'Department Co-Head',
    'D2'
  ),

  // =========================================================================
  // PRESS (3 Members — E2 Heads Pawn, F2 Co-Head Pawn)
  // =========================================================================
  entry(
    'prs-head-eyad',
    'eyad hisham',
    'Male Head',
    'PRESS',
    ['PRESS'],
    'Department Head',
    'E2'
  ),
  entry(
    'prs-head-alya',
    'Alya Ismail',
    'Female Head of Press · Design Member',
    'PRESS & DESIGN',
    ['PRESS', 'DESIGN'],
    'Department Head (Press) · Member (Design)',
    'E2'
  ),
  entry(
    'prs-co-yousef',
    'yousef saifi',
    'Co head',
    'PRESS',
    ['PRESS'],
    'Department Co-Head',
    'F2'
  ),

  // =========================================================================
  // DCC (3 Dedicated Members + loor al masri dual DCC & PR — G2 Pawn)
  // =========================================================================
  entry(
    'dcc-head-maria',
    'maria hamadeh',
    'Head',
    'DCC',
    ['DCC'],
    'Department Head',
    'G2'
  ),
  entry(
    'dcc-co-ziad',
    'Ziad Alhllak',
    'Co head',
    'DCC',
    ['DCC'],
    'Department Co-Head',
    'G2'
  ),
  entry(
    'dcc-co-layan',
    'Layan Abdeen',
    'Co head',
    'DCC',
    ['DCC'],
    'Department Co-Head',
    'G2'
  ),

  // =========================================================================
  // PR (2 Members — H2 Pawn)
  // =========================================================================
  entry(
    'pr-head-eyad-haytham',
    'Eyad Haytham',
    'Head of PR',
    'PR',
    ['PR'],
    'Department Head',
    'H2'
  ),
  entry(
    'pr-dcc-co-loor',
    'loor al masri',
    'Co-Head of PR · Co-Head of DCC',
    'DCC & PR',
    ['DCC', 'PR'],
    'Department Co-Head',
    'H2'
  ),
];

export function getMembersBySquare(
  row: number,
  col: number,
  members: readonly ExecutiveBoardMember[] = EXECUTIVE_BOARD_MEMBERS
): ExecutiveBoardMember[] {
  return members.filter((m) => m.boardRow === row && m.boardCol === col);
}

export function getMembersBySquareNotation(
  squareNotation: string,
  members: readonly ExecutiveBoardMember[] = EXECUTIVE_BOARD_MEMBERS
): ExecutiveBoardMember[] {
  const sq = SQUARE_BY_NOTATION.get(squareNotation);
  if (!sq) return [];
  if (sq.isSharedCourtMirror) {
    const d1 = SQUARE_BY_NOTATION.get('D1');
    return d1 ? getMembersBySquare(d1.boardRow, d1.boardCol, members) : [];
  }
  return getMembersBySquare(sq.boardRow, sq.boardCol, members);
}

/**
 * Resolve display members for any of the 32 starting squares.
 * D8 (Black/Navy Queen) mirrors the D1 DSG Secretariat office without
 * creating any duplicate person record in EXECUTIVE_BOARD_MEMBERS.
 */
export function getSquareDisplayMembers(
  row: number,
  col: number
): { members: ExecutiveBoardMember[]; isSharedCourtMirror: boolean } {
  const sq = BOARD_STARTING_SQUARES.find(
    (item) => item.boardRow === row && item.boardCol === col
  );
  if (sq?.isSharedCourtMirror) {
    const d1 = SQUARE_BY_NOTATION.get('D1');
    return {
      members: d1 ? getMembersBySquare(d1.boardRow, d1.boardCol) : [],
      isSharedCourtMirror: true,
    };
  }
  return {
    members: getMembersBySquare(row, col),
    isSharedCourtMirror: false,
  };
}

export const EXECUTIVE_DEPARTMENTS: readonly string[] = [
  'SECRETARIES',
  'LOGISTICS',
  'SECURITY',
  'MARKETING',
  'CEREMONIES',
  'DCC',
  'IT',
  'VOLUNTEERS',
  'DESIGN',
  'HR',
  'MEDIA',
  'PRESS',
  'PR',
];

export function getPhysicalPieceCounts(
  squares: readonly BoardStartingSquare[] = BOARD_STARTING_SQUARES
): Record<ChessPieceType, number> {
  const counts: Record<ChessPieceType, number> = {
    king: 0,
    queen: 0,
    rook: 0,
    bishop: 0,
    knight: 0,
    pawn: 0,
  };
  for (const sq of squares) {
    counts[sq.pieceType] += 1;
  }
  return counts;
}

export function getHierarchyCounts(
  members: readonly ExecutiveBoardMember[] = EXECUTIVE_BOARD_MEMBERS
): Record<ChessPieceType, number> {
  const counts: Record<ChessPieceType, number> = {
    king: 0,
    queen: 0,
    rook: 0,
    bishop: 0,
    knight: 0,
    pawn: 0,
  };
  for (const m of members) {
    counts[m.pieceType] += 1;
  }
  return counts;
}

const PHYSICAL_COUNTS = getPhysicalPieceCounts();
const MEMBER_COUNTS = getHierarchyCounts();

export const CHESS_PIECE_LEGEND: readonly ChessHierarchyLegendItem[] = [
  {
    pieceType: 'king',
    pieceLabel: 'King',
    hierarchyTitle: 'SG · Highest Secretariat',
    scopeDescription: `2 pieces (E8, E1) · ${MEMBER_COUNTS.king} Secretaries-General.`,
    count: PHYSICAL_COUNTS.king,
    memberCount: MEMBER_COUNTS.king,
  },
  {
    pieceType: 'queen',
    pieceLabel: 'Queen',
    hierarchyTitle: 'DSG · Deputy Court',
    scopeDescription: `2 pieces (D8, D1) · ${MEMBER_COUNTS.queen} Deputy Secretary-General.`,
    count: PHYSICAL_COUNTS.queen,
    memberCount: MEMBER_COUNTS.queen,
  },
  {
    pieceType: 'rook',
    pieceLabel: 'Rook',
    hierarchyTitle: 'Senior Advisors & IT Co-Heads',
    scopeDescription: `4 pieces (A8, A1, H8, H1) · ${MEMBER_COUNTS.rook} officers incl. IT Co-Heads.`,
    count: PHYSICAL_COUNTS.rook,
    memberCount: MEMBER_COUNTS.rook,
  },
  {
    pieceType: 'bishop',
    pieceLabel: 'Bishop',
    hierarchyTitle: 'Department Heads',
    scopeDescription: `4 pieces (C8, F8, C1, F1) · ${MEMBER_COUNTS.bishop} Heads grouped by dept.`,
    count: PHYSICAL_COUNTS.bishop,
    memberCount: MEMBER_COUNTS.bishop,
  },
  {
    pieceType: 'knight',
    pieceLabel: 'Knight',
    hierarchyTitle: 'Department Co-Heads',
    scopeDescription: `4 pieces (B8, G8, B1, G1) · ${MEMBER_COUNTS.knight} Co-Heads grouped by dept.`,
    count: PHYSICAL_COUNTS.knight,
    memberCount: MEMBER_COUNTS.knight,
  },
  {
    pieceType: 'pawn',
    pieceLabel: 'Pawn',
    hierarchyTitle: 'Members & Dept Leaders',
    scopeDescription: `16 pieces (Rank 7 & Rank 2) · ${MEMBER_COUNTS.pawn} same-dept officers & members.`,
    count: PHYSICAL_COUNTS.pawn,
    memberCount: MEMBER_COUNTS.pawn,
  },
];

export function getMemberBySquare(
  row: number,
  col: number,
  members: readonly ExecutiveBoardMember[] = EXECUTIVE_BOARD_MEMBERS
): ExecutiveBoardMember | undefined {
  return members.find((m) => m.boardRow === row && m.boardCol === col);
}

export function getMembersByDepartment(
  department: string,
  members: readonly ExecutiveBoardMember[] = EXECUTIVE_BOARD_MEMBERS
): ExecutiveBoardMember[] {
  return members.filter(
    (m) => m.departments.includes(department) || m.department === department
  );
}
