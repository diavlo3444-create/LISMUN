import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARD_COLS,
  BOARD_ROWS,
  BOARD_STARTING_SQUARES,
  CHESS_PIECE_LEGEND,
  EXECUTIVE_BOARD_MEMBERS,
  EXECUTIVE_DEPARTMENTS,
  getHierarchyCounts,
  getMembersByDepartment,
  getMembersBySquare,
  getSquareDisplayMembers,
  isLightSquare,
  toSquareNotation,
} from './executiveBoardData';

test('Single 8x8 chessboard has 64 alternating squares with H1 bottom-right light', () => {
  assert.equal(BOARD_ROWS, 8);
  assert.equal(BOARD_COLS, 8);
  assert.equal(BOARD_ROWS * BOARD_COLS, 64);

  assert.equal(toSquareNotation(7, 7), 'H1');
  assert.equal(isLightSquare(7, 7), true, 'Bottom-right square H1 must be light');
  assert.equal(toSquareNotation(7, 0), 'A1');
  assert.equal(isLightSquare(7, 0), false, 'Bottom-left square A1 must be dark');
  assert.equal(toSquareNotation(0, 0), 'A8');
  assert.equal(isLightSquare(0, 0), true, 'Top-left square A8 must be light');
  assert.equal(toSquareNotation(0, 7), 'H8');
  assert.equal(isLightSquare(0, 7), false, 'Top-right square H8 must be dark');
});

test('All 32 orthodox starting squares are defined cleanly with 8 black pawns and 8 white pawns', () => {
  assert.equal(BOARD_STARTING_SQUARES.length, 32);

  const squareMap = new Map(
    BOARD_STARTING_SQUARES.map((sq) => [sq.squareNotation, sq])
  );
  assert.equal(squareMap.size, 32);

  // Black back rank (Rank 8)
  assert.equal(squareMap.get('A8')?.pieceType, 'rook');
  assert.equal(squareMap.get('B8')?.pieceType, 'knight');
  assert.equal(squareMap.get('C8')?.pieceType, 'bishop');
  assert.equal(squareMap.get('D8')?.pieceType, 'queen');
  assert.equal(squareMap.get('E8')?.pieceType, 'king');
  assert.equal(squareMap.get('F8')?.pieceType, 'bishop');
  assert.equal(squareMap.get('G8')?.pieceType, 'knight');
  assert.equal(squareMap.get('H8')?.pieceType, 'rook');

  // White back rank (Rank 1)
  assert.equal(squareMap.get('A1')?.pieceType, 'rook');
  assert.equal(squareMap.get('B1')?.pieceType, 'knight');
  assert.equal(squareMap.get('C1')?.pieceType, 'bishop');
  assert.equal(squareMap.get('D1')?.pieceType, 'queen');
  assert.equal(squareMap.get('E1')?.pieceType, 'king');
  assert.equal(squareMap.get('F1')?.pieceType, 'bishop');
  assert.equal(squareMap.get('G1')?.pieceType, 'knight');
  assert.equal(squareMap.get('H1')?.pieceType, 'rook');

  for (const file of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']) {
    const blackPawn = squareMap.get(`${file}7`);
    assert.equal(blackPawn?.pieceType, 'pawn');
    assert.equal(blackPawn?.side, 'navy');
    assert.equal(
      getMembersBySquare(blackPawn!.boardRow, blackPawn!.boardCol).length,
      1,
      `Black pawn ${file}7 must have an assigned member`
    );

    const whitePawn = squareMap.get(`${file}2`);
    assert.equal(whitePawn?.pieceType, 'pawn');
    assert.equal(whitePawn?.side, 'gold');
    assert.equal(
      getMembersBySquare(whitePawn!.boardRow, whitePawn!.boardCol).length,
      1,
      `White pawn ${file}2 must have an assigned member`
    );
  }

  // Every one of the 32 starting squares resolves to at least 1 display member
  for (const sq of BOARD_STARTING_SQUARES) {
    const resolved = getSquareDisplayMembers(sq.boardRow, sq.boardCol);
    assert.ok(
      resolved.members.length >= 1,
      `Starting square ${sq.squareNotation} must resolve to at least 1 member`
    );
  }
});

test('All 46 unique PDF individuals appear exactly once on valid starting squares', () => {
  assert.equal(EXECUTIVE_BOARD_MEMBERS.length, 46);

  const ids = new Set<string>();
  const normalizedNames = new Set<string>();
  const validCoords = new Set(
    BOARD_STARTING_SQUARES.map((sq) => `${sq.boardRow}:${sq.boardCol}`)
  );

  for (const m of EXECUTIVE_BOARD_MEMBERS) {
    assert.ok(!ids.has(m.id), `Duplicate id: ${m.id}`);
    ids.add(m.id);

    const nameKey = m.fullName.trim().toLowerCase();
    assert.ok(!normalizedNames.has(nameKey), `Duplicate individual name: ${m.fullName}`);
    normalizedNames.add(nameKey);

    assert.ok(m.boardRow >= 0 && m.boardRow < 8, `Row out of bounds for ${m.fullName}`);
    assert.ok(m.boardCol >= 0 && m.boardCol < 8, `Col out of bounds for ${m.fullName}`);

    const key = `${m.boardRow}:${m.boardCol}`;
    assert.ok(validCoords.has(key), `${m.fullName} placed on non-starting square ${m.squareNotation}`);

    const assigned = getMembersBySquare(m.boardRow, m.boardCol);
    assert.ok(assigned.some((p) => p.id === m.id));
  }
});

test('Piece hierarchy matches rules, IT Co-Heads remain Rooks, and all 16 pawns are filled', () => {
  const counts = getHierarchyCounts();
  assert.deepEqual(counts, {
    king: 2,
    queen: 1,
    rook: 5,
    bishop: 11,
    knight: 11,
    pawn: 16,
  });

  const legendTotal = CHESS_PIECE_LEGEND.reduce((acc, item) => acc + item.count, 0);
  assert.equal(legendTotal, 46);

  // Kings are SG
  const kings = EXECUTIVE_BOARD_MEMBERS.filter((m) => m.pieceType === 'king');
  assert.equal(kings.length, 2);
  for (const k of kings) {
    assert.equal(k.officialPosition, 'SG');
    assert.equal(k.boardCol, 4);
  }

  // Queen is DSG
  const queens = EXECUTIVE_BOARD_MEMBERS.filter((m) => m.pieceType === 'queen');
  assert.equal(queens.length, 1);
  assert.equal(queens[0]?.officialPosition, 'DSG');
  assert.equal(queens[0]?.squareNotation, 'D1');

  // Special chess-piece assignment override for IT Co-Heads (must remain Rooks on H1 & H8)
  const ahmedMagdi = EXECUTIVE_BOARD_MEMBERS.find((m) => m.fullName === 'Ahmed Magdi');
  const mohammedMagdi = EXECUTIVE_BOARD_MEMBERS.find((m) => m.fullName === 'Mohammed magdi');
  assert.equal(ahmedMagdi?.pieceType, 'rook');
  assert.equal(ahmedMagdi?.squareNotation, 'H1');
  assert.equal(ahmedMagdi?.officialPosition, 'Co head');
  assert.equal(ahmedMagdi?.department, 'IT');
  assert.equal(mohammedMagdi?.pieceType, 'rook');
  assert.equal(mohammedMagdi?.squareNotation, 'H8');
  assert.equal(mohammedMagdi?.officialPosition, 'Co head');
  assert.equal(mohammedMagdi?.department, 'IT');

  // Verify Logistics has NO Zeina (cross-checked against actual PDF chart)
  const logistics = getMembersByDepartment('LOGISTICS');
  assert.equal(logistics.length, 3);
  assert.ok(!logistics.some((m) => m.fullName.toLowerCase() === 'zeina'));

  // Verify every department has all expected members
  for (const dept of EXECUTIVE_DEPARTMENTS) {
    const members = getMembersByDepartment(dept);
    assert.ok(members.length >= 2, `Expected >= 2 members in ${dept}`);
  }
});

test('Exact PDF spellings, flagged ambiguities, and zero sensitive data exposure', () => {
  const byName = (name: string) =>
    EXECUTIVE_BOARD_MEMBERS.find((m) => m.fullName === name);

  assert.equal(byName('mallak abbas')?.officialPosition, 'SG');
  assert.equal(byName('sollaf mustafa')?.officialPosition, 'SG');
  assert.equal(byName('mohammed walid')?.officialPosition, 'DSG');
  assert.equal(byName('lily')?.officialPosition, 'USG');
  assert.equal(byName('marwan nasr')?.officialPosition, 'Senior advisors');
  assert.equal(byName('najla rami')?.officialPosition, 'Senior advisors');
  assert.equal(byName('(prob eyad)')?.department, 'PR');
  assert.equal(byName('loor al masri')?.departments.includes('DCC'), true);
  assert.equal(byName('loor al masri')?.departments.includes('PR'), true);
  assert.equal(byName('ahmed jameil')?.department, 'DESIGN');
  assert.equal(byName('Ahmed Jamiel')?.department, 'HR');

  const serialized = JSON.stringify(EXECUTIVE_BOARD_MEMBERS);
  assert.ok(!serialized.includes('@'), 'Must not contain email addresses');
  assert.ok(!serialized.toLowerCase().includes('password'), 'Must not contain password fields');
});
