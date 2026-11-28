export type ChessPieceType =
  | 'king'
  | 'queen'
  | 'rook'
  | 'bishop'
  | 'knight'
  | 'pawn';

export type ChessSide = 'gold' | 'navy';

export interface BoardStartingSquare {
  squareNotation: string;
  boardRow: number; // 0..7 (0 = Rank 8 top/black, 7 = Rank 1 bottom/white)
  boardCol: number; // 0..7 (0 = File A left, 7 = File H right)
  pieceType: ChessPieceType;
  side: ChessSide;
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
  boardRow: number; // 0..7 (0 = Rank 8 north/top, 7 = Rank 1 south/bottom)
  boardCol: number; // 0..7 (0 = File A west/left, 7 = File H east/right)
  squareNotation: string; // Standard algebraic A1..H8
  ambiguityNote?: string;
}

export interface ChessHierarchyLegendItem {
  pieceType: ChessPieceType;
  pieceLabel: string;
  hierarchyTitle: string;
  scopeDescription: string;
  count: number;
}

export interface PdfAmbiguityFlag {
  id: string;
  entry: string;
  details: string;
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
 * - d1 (7, 3) is Light  <-- white queen on light square
 * - d8 (0, 3) is Dark   <-- black queen on dark square
 */
export function isLightSquare(row: number, col: number): boolean {
  return (row + col) % 2 === 0;
}

export function toSquareNotation(row: number, col: number): string {
  const file = FILE_LETTERS[col] ?? '?';
  const rank = BOARD_ROWS - row;
  return `${file}${rank}`;
}

export function fromSquareNotation(squareNotation: string): {
  boardRow: number;
  boardCol: number;
} {
  const file = squareNotation[0]?.toUpperCase() ?? 'A';
  const rank = Number(squareNotation.slice(1));
  const boardCol = FILE_LETTERS.indexOf(file as (typeof FILE_LETTERS)[number]);
  const boardRow = BOARD_ROWS - rank;
  if (boardCol < 0 || boardCol >= BOARD_COLS || boardRow < 0 || boardRow >= BOARD_ROWS) {
    throw new Error(`Invalid square notation: ${squareNotation}`);
  }
  return { boardRow, boardCol };
}

/**
 * Exact 32 orthodox chess starting squares:
 * - Black side (top, 'navy'): Rank 8 (A8-H8) & Rank 7 (A7-H7)
 * - White side (bottom, 'gold'): Rank 2 (A2-H2) & Rank 1 (A1-H1)
 */
export const BOARD_STARTING_SQUARES: readonly BoardStartingSquare[] = [
  // Black back rank (Rank 8, row 0)
  { squareNotation: 'A8', boardRow: 0, boardCol: 0, pieceType: 'rook', side: 'navy' },
  { squareNotation: 'B8', boardRow: 0, boardCol: 1, pieceType: 'knight', side: 'navy' },
  { squareNotation: 'C8', boardRow: 0, boardCol: 2, pieceType: 'bishop', side: 'navy' },
  { squareNotation: 'D8', boardRow: 0, boardCol: 3, pieceType: 'queen', side: 'navy' },
  { squareNotation: 'E8', boardRow: 0, boardCol: 4, pieceType: 'king', side: 'navy' },
  { squareNotation: 'F8', boardRow: 0, boardCol: 5, pieceType: 'bishop', side: 'navy' },
  { squareNotation: 'G8', boardRow: 0, boardCol: 6, pieceType: 'knight', side: 'navy' },
  { squareNotation: 'H8', boardRow: 0, boardCol: 7, pieceType: 'rook', side: 'navy' },
  // Black pawn rank (Rank 7, row 1)
  ...FILE_LETTERS.map((file, col): BoardStartingSquare => ({
    squareNotation: `${file}7`,
    boardRow: 1,
    boardCol: col,
    pieceType: 'pawn',
    side: 'navy',
  })),
  // White pawn rank (Rank 2, row 6)
  ...FILE_LETTERS.map((file, col): BoardStartingSquare => ({
    squareNotation: `${file}2`,
    boardRow: 6,
    boardCol: col,
    pieceType: 'pawn',
    side: 'gold',
  })),
  // White back rank (Rank 1, row 7)
  { squareNotation: 'A1', boardRow: 7, boardCol: 0, pieceType: 'rook', side: 'gold' },
  { squareNotation: 'B1', boardRow: 7, boardCol: 1, pieceType: 'knight', side: 'gold' },
  { squareNotation: 'C1', boardRow: 7, boardCol: 2, pieceType: 'bishop', side: 'gold' },
  { squareNotation: 'D1', boardRow: 7, boardCol: 3, pieceType: 'queen', side: 'gold' },
  { squareNotation: 'E1', boardRow: 7, boardCol: 4, pieceType: 'king', side: 'gold' },
  { squareNotation: 'F1', boardRow: 7, boardCol: 5, pieceType: 'bishop', side: 'gold' },
  { squareNotation: 'G1', boardRow: 7, boardCol: 6, pieceType: 'knight', side: 'gold' },
  { squareNotation: 'H1', boardRow: 7, boardCol: 7, pieceType: 'rook', side: 'gold' },
];

const STARTING_SQUARE_BY_NOTATION = new Map<string, BoardStartingSquare>(
  BOARD_STARTING_SQUARES.map((sq) => [sq.squareNotation, sq])
);

function entry(
  id: string,
  fullName: string,
  officialPosition: string,
  department: string,
  departments: readonly string[],
  hierarchicalLevel: string,
  squareNotation: string,
  ambiguityNote?: string
): ExecutiveBoardMember {
  const square = STARTING_SQUARE_BY_NOTATION.get(squareNotation);
  if (!square) {
    throw new Error(`Member ${id} references non-starting square ${squareNotation}`);
  }
  return {
    id,
    fullName,
    officialPosition,
    department,
    departments,
    hierarchicalLevel,
    pieceType: square.pieceType,
    side: square.side,
    boardRow: square.boardRow,
    boardCol: square.boardCol,
    squareNotation: square.squareNotation,
    ...(ambiguityNote ? { ambiguityNote } : {}),
  };
}

/**
 * Source of truth: /public/assets/aistudio/LISMUN_Organizational_Tree_986a56ef.pdf (Page 1)
 *
 * ONE single 8x8 orthodox chessboard (32 starting pieces, 64 alternating squares)
 * housing all 46 unique individuals without duplication or invention:
 * - Black side (top, 'navy'): Ranks 8 & 7 (A8-H8, A7-H7)
 * - White side (bottom, 'gold'): Ranks 2 & 1 (A2-H2, A1-H1)
 * - King (E8, E1): Secretaries-General
 * - Queen (D1, with D8 paired to the sole DSG office): Deputy Secretary-General
 * - Rooks (A8, H8, A1, H1): Senior Advisors, USG, and both IT Co-Heads
 * - Bishops (C8, F8, C1, F1): Department Heads
 * - Knights (B8, G8, B1, G1): Department Co-Heads
 * - Pawns (A7-H7, A2-H2): All 5 Department Members + 11 selected department leaders
 */
export const EXECUTIVE_BOARD_MEMBERS: readonly ExecutiveBoardMember[] = [
  // =========================================================================
  // SECRETARIES (6 Members) — Kings, Queen, and Secretariat Rooks
  // =========================================================================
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
    'sec-sg-mallak',
    'mallak abbas',
    'SG',
    'SECRETARIES',
    ['SECRETARIES'],
    'Highest Secretariat Leadership · Secretary-General',
    'E1'
  ),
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
    'sec-usg-lily',
    'lily',
    'USG',
    'SECRETARIES',
    ['SECRETARIES'],
    'Senior Executive Leadership · Under-Secretary-General',
    'A1'
  ),

  // =========================================================================
  // LOGISTICS (3 Members — White Pawns A2-C2)
  // =========================================================================
  entry(
    'log-head-elias',
    'Elias Niazy',
    'Head',
    'LOGISTICS',
    ['LOGISTICS'],
    'Department Head (Assigned to White Pawn Rank)',
    'A2'
  ),
  entry(
    'log-head-ahmed',
    'ahmed al amir',
    'Head',
    'LOGISTICS',
    ['LOGISTICS'],
    'Department Head (Assigned to White Pawn Rank)',
    'B2'
  ),
  entry(
    'log-co-muaz',
    'muaz al amir',
    'Co-Head',
    'LOGISTICS',
    ['LOGISTICS'],
    'Department Co-Head (Assigned to White Pawn Rank)',
    'C2'
  ),

  // =========================================================================
  // SECURITY (3 Members — Black Pawns A7-C7)
  // =========================================================================
  entry(
    'sec-head-zeina',
    'zeina',
    'Female head of security',
    'SECURITY',
    ['SECURITY'],
    'Department Head (Assigned to Black Pawn Rank)',
    'A7'
  ),
  entry(
    'sec-head-middo',
    'middo wazzi',
    'Male head of security',
    'SECURITY',
    ['SECURITY'],
    'Department Head (Assigned to Black Pawn Rank)',
    'B7'
  ),
  entry(
    'sec-co-ward',
    'ward ajaj',
    'Co-head of security',
    'SECURITY',
    ['SECURITY'],
    'Department Co-Head (Assigned to Black Pawn Rank)',
    'C7'
  ),

  // =========================================================================
  // CEREMONIES (2 Members — White Pawns D2-E2)
  // =========================================================================
  entry(
    'cer-head-mila',
    'Mila farhat',
    'Head',
    'CEREMONIES',
    ['CEREMONIES'],
    'Department Head (Assigned to White Pawn Rank)',
    'D2'
  ),
  entry(
    'cer-co-maryam',
    'Maryam Islam',
    'Co head',
    'CEREMONIES',
    ['CEREMONIES'],
    'Department Co-Head (Assigned to White Pawn Rank)',
    'E2'
  ),

  // =========================================================================
  // DCC (2 dedicated + loor al masri dual DCC/PR — Black Bishop C8 & Knight B8)
  // =========================================================================
  entry(
    'dcc-head-maria',
    'maria hamadeh',
    'Head',
    'DCC',
    ['DCC'],
    'Department Head',
    'C8'
  ),
  entry(
    'dcc-co-ziad',
    'Ziad Alhllak',
    'Co head',
    'DCC',
    ['DCC'],
    'Department Co-Head',
    'B8'
  ),

  // =========================================================================
  // IT (3 Members — Head on White Pawn F2; Co-Heads remain Rooks H1 & H8)
  // =========================================================================
  entry(
    'it-head-saleh',
    'Saleh Samaha',
    'Head',
    'IT',
    ['IT'],
    'Department Head (Assigned to White Pawn Rank)',
    'F2'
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
    'it-co-mohammed',
    'Mohammed magdi',
    'Co head',
    'IT',
    ['IT'],
    'Department Co-Head · Special Senior Rook Assignment',
    'H8'
  ),

  // =========================================================================
  // MARKETING (8 Members — Black Bishops C8/F8, Knights B8/G8, Pawns D7-F7)
  // =========================================================================
  entry(
    'mkt-head-maria',
    'Maria aljaber',
    'Head',
    'MARKETING',
    ['MARKETING'],
    'Department Head',
    'F8'
  ),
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
    'mkt-co-areej',
    'Areej Mostafa',
    'Co head',
    'MARKETING',
    ['MARKETING'],
    'Department Co-Head',
    'G8'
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
    'G8'
  ),
  entry(
    'mkt-mem-jana',
    'jana samer',
    'Member',
    'MARKETING',
    ['MARKETING'],
    'Department Member',
    'D7'
  ),
  entry(
    'mkt-mem-rayan',
    'rayan',
    'Member',
    'MARKETING',
    ['MARKETING'],
    'Department Member',
    'E7'
  ),
  entry(
    'mkt-mem-sahar',
    'sahar',
    'Member',
    'MARKETING',
    ['MARKETING'],
    'Department Member',
    'F7'
  ),

  // =========================================================================
  // VOLUNTEERS (3 Members — White Pawns G2-H2 & White Knight B1)
  // =========================================================================
  entry(
    'vol-head-lana',
    'lana ahmed',
    'Female head of vol',
    'VOLUNTEERS',
    ['VOLUNTEERS'],
    'Department Head (Assigned to White Pawn Rank)',
    'G2'
  ),
  entry(
    'vol-head-rayyan',
    'Rayyan Abu sharshoh',
    'Male head of vol',
    'VOLUNTEERS',
    ['VOLUNTEERS'],
    'Department Head (Assigned to White Pawn Rank)',
    'H2'
  ),
  entry(
    'vol-co-rayan',
    'rayan rihan',
    'Co-head',
    'VOLUNTEERS',
    ['VOLUNTEERS'],
    'Department Co-Head',
    'B1'
  ),

  // =========================================================================
  // DESIGN (4 Members — Black Bishop F8, Knight B8, Pawns G7-H7)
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
    'des-co-mahnoor',
    'mahnoor',
    'Co head',
    'DESIGN',
    ['DESIGN'],
    'Department Co-Head',
    'B8'
  ),
  entry(
    'des-mem-ahmed',
    'ahmed jameil',
    'Members',
    'DESIGN',
    ['DESIGN'],
    'Department Member',
    'G7',
    'Flagged PDF similarity: "ahmed jameil" (Design Members) vs "Ahmed Jamiel" (HR Head). Kept distinct without guessing.'
  ),
  entry(
    'des-mem-alya',
    'alya ismail',
    'Members',
    'DESIGN',
    ['DESIGN'],
    'Department Member',
    'H7'
  ),

  // =========================================================================
  // HR (4 Members — White Bishops C1/F1, White Knights B1/G1)
  // =========================================================================
  entry(
    'hr-head-ahmed',
    'Ahmed Jamiel',
    'Head',
    'HR',
    ['HR'],
    'Department Head',
    'C1',
    'Flagged PDF similarity: "Ahmed Jamiel" (HR Head) vs "ahmed jameil" (Design Members). Kept distinct without guessing.'
  ),
  entry(
    'hr-head-jana',
    'jana hashem',
    'Head',
    'HR',
    ['HR'],
    'Department Head',
    'F1'
  ),
  entry(
    'hr-co-aya',
    'aya nezar',
    'Co head',
    'HR',
    ['HR'],
    'Department Co-Head',
    'G1'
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
  // MEDIA (3 Members — Black Bishops C8/F8, Black Knight G8)
  // =========================================================================
  entry(
    'med-head-ghazl',
    'ghazl',
    'Head of media female',
    'MEDIA',
    ['MEDIA'],
    'Department Head',
    'C8'
  ),
  entry(
    'med-head-fahad',
    'fahad al kendi',
    'Head of media male',
    'MEDIA',
    ['MEDIA'],
    'Department Head',
    'F8'
  ),
  entry(
    'med-co-sarah',
    'sarah al kendi',
    'Co-head of media',
    'MEDIA',
    ['MEDIA'],
    'Department Co-Head',
    'G8'
  ),

  // =========================================================================
  // PRESS (3 Members — White Bishops C1/F1, White Knight G1)
  // =========================================================================
  entry(
    'prs-head-eyad',
    'eyad hisham',
    'Male Head',
    'PRESS',
    ['PRESS'],
    'Department Head',
    'C1'
  ),
  entry(
    'prs-head-pearla',
    'pearla',
    'Female head',
    'PRESS',
    ['PRESS'],
    'Department Head',
    'F1'
  ),
  entry(
    'prs-co-yousef',
    'yousef saifi',
    'Co head',
    'PRESS',
    ['PRESS'],
    'Department Co-Head',
    'G1'
  ),

  // =========================================================================
  // PR (Head on Black Bishop C8 + dual DCC/PR Co-Head on Black Knight B8)
  // =========================================================================
  entry(
    'pr-head-eyad',
    '(prob eyad)',
    'Head',
    'PR',
    ['PR'],
    'Department Head',
    'C8',
    'Flagged PDF uncertainty: PR Head is written verbatim as "(prob eyad)" in the organizational chart; preserved as documented.'
  ),
  entry(
    'pr-dcc-co-loor',
    'loor al masri',
    'Co head',
    'DCC & PR',
    ['DCC', 'PR'],
    'Department Co-Head',
    'B8',
    'Flagged dual-department listing: "loor al masri" appears identically as Co head under both DCC and PR in the PDF; unified onto one Knight piece.'
  ),
];

export const PDF_AMBIGUITIES_FOR_REVIEW: readonly PdfAmbiguityFlag[] = [
  {
    id: 'loor-dual-dept',
    entry: 'loor al masri — Co head (DCC & PR)',
    details:
      'Listed identically as Co head under both DCC and PR in the PDF; unified onto a single Knight piece on B8 covering both departments so every individual appears exactly once.',
  },
  {
    id: 'prob-eyad-uncertain',
    entry: '(prob eyad) — Head (PR)',
    details:
      'Preserved verbatim as "(prob eyad)" rather than silently merging with Press Male Head "eyad hisham".',
  },
  {
    id: 'ahmed-jamiel-casing',
    entry: 'ahmed jameil (Design Members) vs Ahmed Jamiel (HR Head)',
    details:
      'Preserved as separate entries because casing, department, and rank differ in the PDF chart.',
  },
  {
    id: 'zeina-security-only',
    entry: 'zeina — Female head of security (SECURITY)',
    details:
      'Cross-checked against page 1 of the PDF visual chart: Zeina is listed only under Security, not under Logistics.',
  },
];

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

export const CHESS_PIECE_LEGEND: readonly ChessHierarchyLegendItem[] = [
  {
    pieceType: 'king',
    pieceLabel: 'King',
    hierarchyTitle: 'SG · Highest Secretariat',
    scopeDescription: 'Secretaries-General on the standard king squares (E8 and E1).',
    count: EXECUTIVE_BOARD_MEMBERS.filter((m) => m.pieceType === 'king').length,
  },
  {
    pieceType: 'queen',
    pieceLabel: 'Queen',
    hierarchyTitle: 'DSG · Highest Secretariat',
    scopeDescription:
      'Deputy Secretary-General anchored at D1 (paired with D8 on the board).',
    count: EXECUTIVE_BOARD_MEMBERS.filter((m) => m.pieceType === 'queen').length,
  },
  {
    pieceType: 'rook',
    pieceLabel: 'Rook',
    hierarchyTitle: 'USG, Senior Advisors & IT Co-Heads',
    scopeDescription:
      'Senior Advisors, USG, and both IT Co-Heads on the rook corners (A8, H8, A1, H1).',
    count: EXECUTIVE_BOARD_MEMBERS.filter((m) => m.pieceType === 'rook').length,
  },
  {
    pieceType: 'bishop',
    pieceLabel: 'Bishop',
    hierarchyTitle: 'Department Heads',
    scopeDescription:
      'Department Heads sharing the bishop squares (C8, F8, C1, F1).',
    count: EXECUTIVE_BOARD_MEMBERS.filter((m) => m.pieceType === 'bishop').length,
  },
  {
    pieceType: 'knight',
    pieceLabel: 'Knight',
    hierarchyTitle: 'Department Co-Heads',
    scopeDescription:
      'Department Co-Heads sharing the knight squares (B8, G8, B1, G1).',
    count: EXECUTIVE_BOARD_MEMBERS.filter((m) => m.pieceType === 'knight').length,
  },
  {
    pieceType: 'pawn',
    pieceLabel: 'Pawn',
    hierarchyTitle: 'Members & Pawn-Rank Leaders',
    scopeDescription:
      'All 5 Department Members plus 11 department leaders across all 16 pawn squares (A7–H7, A2–H2).',
    count: EXECUTIVE_BOARD_MEMBERS.filter((m) => m.pieceType === 'pawn').length,
  },
];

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

export function getStartingSquare(
  row: number,
  col: number
): BoardStartingSquare | undefined {
  return BOARD_STARTING_SQUARES.find(
    (sq) => sq.boardRow === row && sq.boardCol === col
  );
}

export function getMembersBySquare(
  row: number,
  col: number,
  members: readonly ExecutiveBoardMember[] = EXECUTIVE_BOARD_MEMBERS
): ExecutiveBoardMember[] {
  return members.filter((m) => m.boardRow === row && m.boardCol === col);
}

/**
 * Returns the members represented by a starting square.
 * For D8 (Black Queen), where the single DSG is uniquely listed at D1 without
 * duplicating them in EXECUTIVE_BOARD_MEMBERS, returns the DSG as paired officeholder.
 */
export function getSquareDisplayMembers(
  row: number,
  col: number,
  members: readonly ExecutiveBoardMember[] = EXECUTIVE_BOARD_MEMBERS
): {
  square: BoardStartingSquare | undefined;
  members: ExecutiveBoardMember[];
  isSharedCourtMirror: boolean;
} {
  const square = getStartingSquare(row, col);
  const direct = getMembersBySquare(row, col, members);
  if (direct.length > 0) {
    return { square, members: direct, isSharedCourtMirror: false };
  }
  if (square && square.pieceType === 'queen') {
    const queenHolder = members.filter((m) => m.pieceType === 'queen');
    return {
      square,
      members: queenHolder,
      isSharedCourtMirror: queenHolder.length > 0,
    };
  }
  return { square, members: [], isSharedCourtMirror: false };
}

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
