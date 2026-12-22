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
  getMemberBySquare,
  getMembersByDepartment,
  getMembersBySquare,
  getMembersBySquareNotation,
  getPhysicalPieceCounts,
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

test('Board has exact 32 starting pieces (16 navy top, 16 gold bottom) in canonical positions', () => {
  assert.equal(BOARD_STARTING_SQUARES.length, 32);

  const navySquares = BOARD_STARTING_SQUARES.filter((sq) => sq.side === 'navy');
  const goldSquares = BOARD_STARTING_SQUARES.filter((sq) => sq.side === 'gold');
  assert.equal(navySquares.length, 16);
  assert.equal(goldSquares.length, 16);

  // Physical piece counts match standard chess set
  const physical = getPhysicalPieceCounts();
  assert.deepEqual(physical, {
    king: 2,
    queen: 2,
    rook: 4,
    bishop: 4,
    knight: 4,
    pawn: 16,
  });

  // Exact algebraic starting squares and sides
  const expectedLayout: Array<[string, string, 'navy' | 'gold']> = [
    ['A8', 'rook', 'navy'],
    ['B8', 'knight', 'navy'],
    ['C8', 'bishop', 'navy'],
    ['D8', 'queen', 'navy'],
    ['E8', 'king', 'navy'],
    ['F8', 'bishop', 'navy'],
    ['G8', 'knight', 'navy'],
    ['H8', 'rook', 'navy'],
    ['A7', 'pawn', 'navy'],
    ['B7', 'pawn', 'navy'],
    ['C7', 'pawn', 'navy'],
    ['D7', 'pawn', 'navy'],
    ['E7', 'pawn', 'navy'],
    ['F7', 'pawn', 'navy'],
    ['G7', 'pawn', 'navy'],
    ['H7', 'pawn', 'navy'],
    ['A2', 'pawn', 'gold'],
    ['B2', 'pawn', 'gold'],
    ['C2', 'pawn', 'gold'],
    ['D2', 'pawn', 'gold'],
    ['E2', 'pawn', 'gold'],
    ['F2', 'pawn', 'gold'],
    ['G2', 'pawn', 'gold'],
    ['H2', 'pawn', 'gold'],
    ['A1', 'rook', 'gold'],
    ['B1', 'knight', 'gold'],
    ['C1', 'bishop', 'gold'],
    ['D1', 'queen', 'gold'],
    ['E1', 'king', 'gold'],
    ['F1', 'bishop', 'gold'],
    ['G1', 'knight', 'gold'],
    ['H1', 'rook', 'gold'],
  ];

  const byNotation = new Map(
    BOARD_STARTING_SQUARES.map((sq) => [sq.squareNotation, sq])
  );
  assert.equal(byNotation.size, 32);

  for (const [notation, pieceType, side] of expectedLayout) {
    const sq = byNotation.get(notation);
    assert.ok(sq, `Missing starting square ${notation}`);
    assert.equal(sq.pieceType, pieceType, `Wrong piece type on ${notation}`);
    assert.equal(sq.side, side, `Wrong side on ${notation}`);
    assert.equal(
      toSquareNotation(sq.boardRow, sq.boardCol),
      notation,
      `Row/col mismatch for ${notation}`
    );
  }
});

test('Every occupied board square resolves cleanly and contains ONLY members from one department', () => {
  for (const sq of BOARD_STARTING_SQUARES) {
    const resolved = getSquareDisplayMembers(sq.boardRow, sq.boardCol);
    assert.ok(
      resolved.members.length >= 1,
      `Square ${sq.squareNotation} must resolve to at least 1 member`
    );

    const byNotation = getMembersBySquareNotation(sq.squareNotation);
    assert.equal(byNotation.length, resolved.members.length);

    for (const m of resolved.members) {
      const sameDept =
        m.departments.includes(sq.department) || m.department === sq.department;
      assert.ok(
        sameDept,
        `CRITICAL: Square ${sq.squareNotation} (${sq.department}) mixes department from ${m.fullName} (${m.department})`
      );
    }

    if (!sq.isSharedCourtMirror) {
      const primary = getMemberBySquare(sq.boardRow, sq.boardCol);
      assert.ok(primary, `getMemberBySquare should return a member at ${sq.squareNotation}`);
      const direct = getMembersBySquare(sq.boardRow, sq.boardCol);
      assert.equal(direct.length, resolved.members.length);
    }
  }
});

test('All 46 unique Executive Board individuals appear exactly once on valid starting squares', () => {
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
    assert.equal(m.squareNotation, toSquareNotation(m.boardRow, m.boardCol));

    const key = `${m.boardRow}:${m.boardCol}`;
    assert.ok(validCoords.has(key), `${m.fullName} missing from BOARD_STARTING_SQUARES`);

    const resolved = getSquareDisplayMembers(m.boardRow, m.boardCol);
    assert.ok(resolved.members.some((p) => p.id === m.id));
  }
});

test('Piece hierarchy, legend counts (32 pieces / 46 members), and IT Co-Heads as Rooks hold', () => {
  const memberCounts = getHierarchyCounts();
  const totalFromMemberCounts =
    memberCounts.king +
    memberCounts.queen +
    memberCounts.rook +
    memberCounts.bishop +
    memberCounts.knight +
    memberCounts.pawn;
  assert.equal(totalFromMemberCounts, 46);

  const legendPhysicalTotal = CHESS_PIECE_LEGEND.reduce((acc, item) => acc + item.count, 0);
  assert.equal(legendPhysicalTotal, 32);

  const legendMemberTotal = CHESS_PIECE_LEGEND.reduce((acc, item) => acc + item.memberCount, 0);
  assert.equal(legendMemberTotal, 46);

  // Kings are SG on E8 & E1
  const kings = EXECUTIVE_BOARD_MEMBERS.filter((m) => m.pieceType === 'king');
  assert.equal(kings.length, 2);
  for (const k of kings) {
    assert.equal(k.officialPosition, 'SG');
    assert.ok(k.squareNotation === 'E8' || k.squareNotation === 'E1');
  }

  // Queen is DSG on D1 (mirrored on D8)
  const queens = EXECUTIVE_BOARD_MEMBERS.filter((m) => m.pieceType === 'queen');
  assert.equal(queens.length, 1);
  assert.equal(queens[0]?.officialPosition, 'DSG');
  assert.equal(queens[0]?.squareNotation, 'D1');
  const d8Members = getMembersBySquareNotation('D8');
  assert.equal(d8Members.length, 1);
  assert.equal(d8Members[0]?.id, queens[0]?.id);

  // Special chess-piece assignment override for IT Co-Heads (must remain Rooks on H8 & H1)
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

  // Shared pieces return every assigned member
  assert.equal(getMembersBySquareNotation('A8').length, 1); // najla rami
  assert.equal(getMembersBySquareNotation('A1').length, 1); // marwan nasr
  assert.equal(getMembersBySquareNotation('B8').length, 1); // sa3ied
  assert.equal(getMembersBySquareNotation('A7').length, 2); // jana samer, younis
  assert.equal(getMembersBySquareNotation('C8').length, 2); // Jayda Yasser Gad, Hazem Al Eraki
  assert.equal(getMembersBySquareNotation('F8').length, 2); // saud alanazi, Mira Yassin
  assert.equal(getMembersBySquareNotation('B1').length, 2); // aya nezar, layan ahmed
  assert.equal(getMembersBySquareNotation('C1').length, 2); // Ahmed Jamiel, lana ahmed
  assert.equal(getMembersBySquareNotation('F1').length, 2); // ahmed al amir, Omar
  assert.equal(getMembersBySquareNotation('G1').length, 1); // Elias Niazy
  assert.equal(getMembersBySquareNotation('C7').length, 3); // zeina, ward ajaj, lily
  assert.equal(getMembersBySquareNotation('D7').length, 1); // middo wazzi
  assert.equal(getMembersBySquareNotation('E7').length, 1); // Nora Almolify
  assert.equal(getMembersBySquareNotation('A2').length, 2); // jana hashem, rayan rihan
  assert.equal(getMembersBySquareNotation('B2').length, 1); // Rayyan Abu sharshoh
  assert.equal(getMembersBySquareNotation('G7').length, 1); // ahmed jameil
  assert.equal(getMembersBySquareNotation('E2').length, 2); // eyad hisham, Alya Ismail
  assert.equal(getMembersBySquareNotation('G2').length, 3); // maria hamadeh, Ziad Alhllak, Layan Abdeen
  assert.equal(getMembersBySquareNotation('H2').length, 2); // Eyad Haytham, loor al masri

  // Verify Logistics has 3 members and NO Zeina
  const logistics = getMembersByDepartment('LOGISTICS');
  assert.equal(logistics.length, 3);
  assert.ok(!logistics.some((m) => m.fullName.toLowerCase() === 'zeina'));

  // Verify Loor is NOT in Ceremonies
  const ceremonies = getMembersByDepartment('CEREMONIES');
  assert.ok(!ceremonies.some((m) => m.fullName.toLowerCase().includes('loor')));

  // Verify every department has at least 2 members
  for (const dept of EXECUTIVE_DEPARTMENTS) {
    const members = getMembersByDepartment(dept);
    assert.ok(members.length >= 2, `Expected >= 2 members in ${dept}`);
  }
});

test('Updated positions, removed members absence, and zero sensitive data exposure', () => {
  const byName = (name: string) =>
    EXECUTIVE_BOARD_MEMBERS.find((m) => m.fullName === name);

  assert.equal(byName('mallak abbas')?.officialPosition, 'SG');
  assert.equal(byName('sollaf mustafa')?.officialPosition, 'SG');
  assert.equal(byName('mohammed walid')?.officialPosition, 'DSG');
  assert.equal(byName('marwan nasr')?.officialPosition, 'Senior advisors');
  assert.equal(byName('najla rami')?.officialPosition, 'Senior advisors');
  assert.equal(byName('(prob eyad)'), undefined);
  assert.equal(byName('Eyad Haytham')?.department, 'PR');
  assert.equal(byName('Eyad Haytham')?.officialPosition, 'Head of PR');
  assert.equal(byName('eyad hisham')?.department, 'PRESS');
  assert.equal(byName('eyad hisham')?.officialPosition, 'Male Head');
  assert.equal(byName('loor al masri')?.department, 'PR');
  assert.equal(byName('loor al masri')?.officialPosition, 'Co-Head of PR');
  assert.equal(byName('loor al masri')?.departments.includes('DCC'), false);
  assert.equal(byName('loor al masri')?.departments.includes('PR'), true);
  assert.equal(byName('loor al masri')?.departments.includes('CEREMONIES'), false);
  assert.equal(byName('ahmed jameil')?.department, 'DESIGN');
  assert.equal(byName('Ahmed Jamiel')?.department, 'HR');

  // Requested position updates
  assert.equal(byName('jana hashem')?.department, 'VOLUNTEERS');
  assert.equal(byName('jana hashem')?.officialPosition, 'Head of Volunteers');
  assert.equal(byName('jana samer')?.department, 'MARKETING');
  assert.equal(byName('Hazem Al Eraki')?.department, 'MARKETING');
  assert.equal(byName('Hazem Al Eraki')?.officialPosition, 'Head');
  assert.equal(byName('Mira Yassin')?.department, 'DESIGN');
  assert.equal(byName('Mira Yassin')?.officialPosition, 'Head');
  assert.equal(byName('Omar')?.department, 'LOGISTICS');
  assert.equal(byName('Omar')?.officialPosition, 'Head');
  assert.equal(byName('Elias Niazy')?.department, 'LOGISTICS');
  assert.equal(byName('Elias Niazy')?.officialPosition, 'Co-Head');
  assert.equal(byName('lily')?.department, 'SECURITY');
  assert.equal(byName('lily')?.officialPosition, 'Head of security');
  assert.equal(byName('ward ajaj')?.department, 'SECURITY');
  assert.equal(byName('ward ajaj')?.officialPosition, 'Head of security');
  assert.equal(byName('middo wazzi')?.department, 'SECURITY');
  assert.equal(byName('middo wazzi')?.officialPosition, 'Co-head of security');
  assert.equal(byName('Nora Almolify')?.department, 'CEREMONIES');
  assert.equal(byName('Nora Almolify')?.officialPosition, 'Female Head of Ceremonies');
  assert.equal(byName('rayan rihan')?.department, 'VOLUNTEERS');
  assert.equal(byName('rayan rihan')?.officialPosition, 'Head of Volunteers');
  assert.equal(byName('Alya Ismail')?.officialPosition, 'Female Head of Press · Design Member');
  assert.equal(byName('Alya Ismail')?.departments.includes('PRESS'), true);
  assert.equal(byName('Alya Ismail')?.departments.includes('DESIGN'), true);
  assert.equal(byName('Layan Abdeen')?.department, 'DCC');
  assert.equal(byName('Layan Abdeen')?.officialPosition, 'Co head');

  assert.equal(byName('younis')?.department, 'MARKETING');
  assert.equal(byName('younis')?.officialPosition, 'Member');
  assert.equal(byName('lana ahmed')?.department, 'HR');
  assert.equal(byName('lana ahmed')?.officialPosition, 'Head');

  // Removed former officeholders are no longer listed
  assert.equal(byName('Maria aljaber'), undefined);
  assert.equal(byName('Areej Mostafa'), undefined);
  assert.equal(byName('jawaher fateh'), undefined);
  assert.equal(byName('muaz al amir'), undefined);
  assert.equal(byName('Mila farhat'), undefined);
  assert.equal(byName('pearla'), undefined);

  const serialized = JSON.stringify(EXECUTIVE_BOARD_MEMBERS);
  assert.ok(!serialized.includes('@'), 'Must not contain email addresses');
  assert.ok(!serialized.toLowerCase().includes('password'), 'Must not contain password fields');
});
