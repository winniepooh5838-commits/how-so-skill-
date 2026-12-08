<script lang="ts">
  import { Chess, type Square } from 'chess.js';
  import ChessPiece from './ChessPiece.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { unlockChessAudio } from '#lib/utils/sound';

  interface MovePair {
    from: string;
    to: string;
  }

  interface TrackedPiece {
    id: number;
    square: Square;
    piece: string;
    snap: boolean;
  }

  interface Props {
    fen: string;
    orientation?: 'w' | 'b';
    interactive?: boolean;
    playerColor?: 'w' | 'b' | 'both';
    lastMove?: MovePair | null;
    bestMoveArrow?: MovePair | null;
    allowPremove?: boolean;
    onMove?: (from: string, to: string, promotion?: string) => void;
  }

  let {
    fen,
    orientation = 'w',
    interactive = true,
    playerColor = 'both',
    lastMove = null,
    bestMoveArrow = null,
    allowPremove = false,
    onMove
  }: Props = $props();

  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

  let boardEl = $state<HTMLDivElement | null>(null);
  let selectedSquare = $state<Square | null>(null);
  let premove = $state<MovePair | null>(null);
  let promotionPending = $state<{ from: Square; to: Square; color: 'w' | 'b' } | null>(null);

  // Right-click annotations
  let markedSquares = $state<Set<string>>(new Set());
  let arrows = $state<MovePair[]>([]);
  let arrowStart = $state<Square | null>(null);
  let arrowPreviewTo = $state<Square | null>(null);

  // Drag state
  let dragging = $state<{
    square: Square;
    piece: string;
    x: number;
    y: number;
    size: number;
  } | null>(null);

  // Track recent drag-drop so it snaps without double-animating
  let recentDragDrop: { from: Square; to: Square; ts: number } | null = null;
  let nextPieceId = 1;
  let trackedPieces = $state<TrackedPiece[]>([]);
  let prevTracked: TrackedPiece[] = [];
  let prevFen: string | null = null;
  let prevOrientation: 'w' | 'b' | null = null;

  const chess = $derived.by(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  });

  const turn = $derived(chess.turn());
  const isMyTurn = $derived(playerColor === 'both' || playerColor === turn);

  const displayFiles = $derived(orientation === 'w' ? FILES : [...FILES].reverse());
  const displayRanks = $derived(orientation === 'w' ? RANKS : [...RANKS].reverse());

  const boardMap = $derived.by(() => {
    const map = new Map<string, string>();
    const grid = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = grid[r][c];
        if (p) {
          const sq = `${FILES[c]}${8 - r}`;
          map.set(sq, `${p.color}${p.type.toUpperCase()}`);
        }
      }
    }
    return map;
  });

  // Reconcile piece IDs across FEN updates so moved pieces glide smoothly
  $effect.pre(() => {
    const currentFen = fen;
    const currentOrient = orientation;
    if (prevFen === currentFen && prevOrientation === currentOrient) return;

    const currentMap = boardMap;
    const orientationChanged = prevOrientation !== null && prevOrientation !== currentOrient;
    const isInitial = prevFen === null;
    prevFen = currentFen;
    prevOrientation = currentOrient;

    if (isInitial || orientationChanged) {
      const snapped = Array.from(currentMap.entries()).map(([sq, piece]) => ({
        id: nextPieceId++,
        square: sq as Square,
        piece,
        snap: true
      }));
      prevTracked = snapped;
      trackedPieces = snapped;
      return;
    }

    const prevBySquare = new Map(prevTracked.map((p) => [p.square as string, p]));
    const nextList: TrackedPiece[] = [];
    const unmatchedNew: Array<{ sq: string; piece: string }> = [];
    const usedOldSquares = new Set<string>();

    // 1. Keep unchanged pieces on their exact square
    for (const [sq, piece] of currentMap.entries()) {
      const prev = prevBySquare.get(sq);
      if (prev && prev.piece === piece) {
        nextList.push({ id: prev.id, square: sq as Square, piece, snap: false });
        usedOldSquares.add(sq);
      } else {
        unmatchedNew.push({ sq, piece });
      }
    }

    // 2. Collect pieces that left their old square
    const unmatchedOld: TrackedPiece[] = [];
    for (const oldItem of prevTracked) {
      if (!usedOldSquares.has(oldItem.square)) {
        unmatchedOld.push(oldItem);
      }
    }

    // If too many squares changed at once (e.g. board reset / jump), snap all
    if (unmatchedNew.length > 4 || unmatchedOld.length > 4) {
      const snapped = Array.from(currentMap.entries()).map(([sq, piece]) => ({
        id: nextPieceId++,
        square: sq as Square,
        piece,
        snap: true
      }));
      prevTracked = snapped;
      trackedPieces = snapped;
      return;
    }

    const dragJustDropped =
      recentDragDrop && Date.now() - recentDragDrop.ts < 350 ? recentDragDrop : null;
    if (dragJustDropped) recentDragDrop = null;

    // 3. Match primary move using lastMove (handles promotions too)
    if (lastMove) {
      const oldIdx = unmatchedOld.findIndex((o) => o.square === lastMove.from);
      const newIdx = unmatchedNew.findIndex((n) => n.sq === lastMove.to);
      if (oldIdx !== -1 && newIdx !== -1) {
        const oldItem = unmatchedOld.splice(oldIdx, 1)[0];
        const newItem = unmatchedNew.splice(newIdx, 1)[0];
        const snap =
          dragJustDropped?.from === lastMove.from && dragJustDropped?.to === lastMove.to;
        nextList.push({
          id: oldItem.id,
          square: newItem.sq as Square,
          piece: newItem.piece,
          snap
        });
      }
    }

    // 4. Match remaining moved pieces by exact piece code (e.g. castling rook or moves without lastMove)
    for (let i = unmatchedNew.length - 1; i >= 0; i--) {
      const n = unmatchedNew[i];
      const oldIdx = unmatchedOld.findIndex((o) => o.piece === n.piece);
      if (oldIdx !== -1) {
        const oldItem = unmatchedOld.splice(oldIdx, 1)[0];
        unmatchedNew.splice(i, 1);
        const snap = dragJustDropped?.from === oldItem.square && dragJustDropped?.to === n.sq;
        nextList.push({
          id: oldItem.id,
          square: n.sq as Square,
          piece: n.piece,
          snap
        });
      }
    }

    // 5. Any newly spawned pieces (e.g. promotion without lastMove)
    for (const n of unmatchedNew) {
      nextList.push({
        id: nextPieceId++,
        square: n.sq as Square,
        piece: n.piece,
        snap: true
      });
    }

    prevTracked = nextList;
    trackedPieces = nextList;
  });

  const checkSquare = $derived.by(() => {
    if (!chess.inCheck()) return null;
    for (const [sq, p] of boardMap.entries()) {
      if (p === `${turn}K`) return sq;
    }
    return null;
  });

  const legalTargets = $derived.by(() => {
    const targets = new Map<string, { isCapture: boolean; isPromotion: boolean }>();
    if (!selectedSquare || !interactive) return targets;
    if (!isMyTurn) return targets;

    const moves = chess.moves({ square: selectedSquare, verbose: true });
    for (const m of moves) {
      targets.set(m.to, {
        isCapture: Boolean(m.captured) || m.flags.includes('e'),
        isPromotion: Boolean(m.promotion)
      });
    }
    return targets;
  });

  const dragLegalTargets = $derived.by(() => {
    if (!dragging || !interactive) return new Set<string>();
    if (!isMyTurn) return new Set<string>();
    return new Set(chess.moves({ square: dragging.square, verbose: true }).map((m) => m.to));
  });

  const dragHoverSquare = $derived.by(() => {
    if (!dragging) return null;
    return getSquareFromPoint(dragging.x, dragging.y);
  });

  // Execute queued premove when turn becomes ours
  $effect(() => {
    if (allowPremove && premove && isMyTurn && interactive) {
      const queued = premove;
      premove = null;
      const legal = chess.moves({ square: queued.from as Square, verbose: true });
      const match = legal.find((m) => m.to === queued.to);
      if (match) {
        onMove?.(queued.from, queued.to, match.promotion ? 'q' : undefined);
      }
    }
  });

  function canTouchPiece(pieceCode: string): boolean {
    if (!interactive) return false;
    const pColor = pieceCode[0] as 'w' | 'b';
    if (playerColor !== 'both' && pColor !== playerColor) return false;
    if (!isMyTurn && !allowPremove) return false;
    return isMyTurn ? pColor === turn : pColor === playerColor;
  }

  function attemptMove(from: Square, to: Square, viaDrag = false) {
    if (from === to) return;
    if (!isMyTurn) {
      if (allowPremove) {
        premove = { from, to };
        selectedSquare = null;
      }
      return;
    }

    const moves = chess.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (moves.length === 0) {
      selectedSquare = null;
      return;
    }

    if (moves.some((m) => m.promotion)) {
      promotionPending = { from, to, color: turn };
      selectedSquare = null;
      return;
    }

    if (viaDrag) {
      recentDragDrop = { from, to, ts: Date.now() };
    }
    selectedSquare = null;
    onMove?.(from, to);
  }

  function choosePromotion(piece: 'q' | 'r' | 'b' | 'n') {
    if (!promotionPending) return;
    const { from, to } = promotionPending;
    promotionPending = null;
    onMove?.(from, to, piece);
  }

  function getSquareFromPoint(clientX: number, clientY: number): Square | null {
    if (!boardEl) return null;
    const rect = boardEl.getBoundingClientRect();
    const relX = clientX - rect.left;
    const relY = clientY - rect.top;
    if (relX < 0 || relY < 0 || relX > rect.width || relY > rect.height) return null;

    const col = Math.min(7, Math.max(0, Math.floor((relX / rect.width) * 8)));
    const row = Math.min(7, Math.max(0, Math.floor((relY / rect.height) * 8)));
    return `${displayFiles[col]}${displayRanks[row]}` as Square;
  }

  function handleSquarePointerDown(e: PointerEvent, sq: Square) {
    unlockChessAudio();

    if (promotionPending) {
      promotionPending = null;
      return;
    }

    if (e.button === 2) {
      arrowStart = sq;
      arrowPreviewTo = sq;
      return;
    }
    if (e.button !== 0) return;

    // Clear right-click annotations on left click
    if (markedSquares.size > 0) markedSquares = new Set();
    if (arrows.length > 0) arrows = [];

    if (!interactive) return;

    // If clicking a legal target of already-selected square, move immediately
    if (selectedSquare && selectedSquare !== sq) {
      if (isMyTurn && legalTargets.has(sq)) {
        attemptMove(selectedSquare, sq);
        return;
      }
      if (!isMyTurn && allowPremove) {
        attemptMove(selectedSquare, sq);
        return;
      }
    }

    const piece = boardMap.get(sq);
    if (piece && canTouchPiece(piece)) {
      selectedSquare = selectedSquare === sq ? null : sq;
      const rect = boardEl?.getBoundingClientRect();
      const sqSize = rect ? rect.width / 8 : 64;
      dragging = {
        square: sq,
        piece,
        x: e.clientX,
        y: e.clientY,
        size: sqSize
      };
    } else {
      selectedSquare = null;
      premove = null;
    }
  }

  function handleWindowPointerMove(e: PointerEvent) {
    if (arrowStart) {
      arrowPreviewTo = getSquareFromPoint(e.clientX, e.clientY);
    }
    if (!dragging) return;
    dragging = { ...dragging, x: e.clientX, y: e.clientY };
  }

  function handleWindowPointerUp(e: PointerEvent) {
    if (e.button === 2 && arrowStart) {
      const target = getSquareFromPoint(e.clientX, e.clientY);
      if (target) {
        if (target === arrowStart) {
          const next = new Set(markedSquares);
          if (next.has(target)) next.delete(target);
          else next.add(target);
          markedSquares = next;
        } else {
          const exists = arrows.some((a) => a.from === arrowStart && a.to === target);
          arrows = exists
            ? arrows.filter((a) => !(a.from === arrowStart && a.to === target))
            : [...arrows, { from: arrowStart, to: target }];
        }
      }
      arrowStart = null;
      arrowPreviewTo = null;
      return;
    }

    if (!dragging) return;
    const dropSquare = getSquareFromPoint(e.clientX, e.clientY);
    const fromSquare = dragging.square;
    dragging = null;

    if (dropSquare && dropSquare !== fromSquare) {
      attemptMove(fromSquare, dropSquare, true);
    }
  }

  function clearInteraction() {
    dragging = null;
    arrowStart = null;
    arrowPreviewTo = null;
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      promotionPending = null;
      selectedSquare = null;
      clearInteraction();
    }
  }

  function squareGridPos(sq: string): { col: number; row: number } {
    return {
      col: displayFiles.indexOf(sq[0]),
      row: displayRanks.indexOf(sq[1])
    };
  }

  function buildArrowGeometry(from: string, to: string): { pathD: string; headPoints: string } {
    const f = squareGridPos(from);
    const t = squareGridPos(to);
    const fx = (f.col + 0.5) * 12.5;
    const fy = (f.row + 0.5) * 12.5;
    const tx = (t.col + 0.5) * 12.5;
    const ty = (t.row + 0.5) * 12.5;

    const dc = t.col - f.col;
    const dr = t.row - f.row;
    const isKnight =
      (Math.abs(dc) === 2 && Math.abs(dr) === 1) || (Math.abs(dc) === 1 && Math.abs(dr) === 2);

    const startOffset = 3.2;
    const tipOffset = 1.6;
    const headLen = 4.2;
    const headHalfW = 3.4;

    let pathD: string;
    let tipX: number;
    let tipY: number;
    let ux: number;
    let uy: number;

    if (isKnight) {
      if (Math.abs(dr) === 2) {
        const longDir = Math.sign(dr);
        const shortDir = Math.sign(dc);
        const sx = fx;
        const sy = fy + longDir * startOffset;
        const kx = fx;
        const ky = ty;
        ux = shortDir;
        uy = 0;
        tipX = tx + ux * tipOffset;
        tipY = ty;
        const hx = tipX - ux * headLen;
        pathD = `M ${sx},${sy} L ${kx},${ky} L ${hx},${tipY}`;
      } else {
        const longDir = Math.sign(dc);
        const shortDir = Math.sign(dr);
        const sx = fx + longDir * startOffset;
        const sy = fy;
        const kx = tx;
        const ky = fy;
        ux = 0;
        uy = shortDir;
        tipX = tx;
        tipY = ty + uy * tipOffset;
        const hy = tipY - uy * headLen;
        pathD = `M ${sx},${sy} L ${kx},${ky} L ${tipX},${hy}`;
      }
    } else {
      const dx = tx - fx;
      const dy = ty - fy;
      const dist = Math.hypot(dx, dy) || 1;
      ux = dx / dist;
      uy = dy / dist;
      const sx = fx + ux * startOffset;
      const sy = fy + uy * startOffset;
      tipX = tx + ux * tipOffset;
      tipY = ty + uy * tipOffset;
      const hx = tipX - ux * headLen;
      const hy = tipY - uy * headLen;
      pathD = `M ${sx},${sy} L ${hx},${hy}`;
    }

    const bx = tipX - ux * headLen;
    const by = tipY - uy * headLen;
    const px = -uy * headHalfW;
    const py = ux * headHalfW;
    const headPoints = `${tipX},${tipY} ${bx + px},${by + py} ${bx - px},${by - py}`;

    return { pathD, headPoints };
  }
</script>

<svelte:window
  onpointermove={handleWindowPointerMove}
  onpointerup={handleWindowPointerUp}
  onpointercancel={clearInteraction}
  onblur={clearInteraction}
  onkeydown={handleWindowKeydown}
/>

<div
  bind:this={boardEl}
  oncontextmenu={(e) => e.preventDefault()}
  role="grid"
  tabindex="0"
  class="relative aspect-square w-full select-none overflow-hidden rounded-md shadow-2xl touch-none {dragging
    ? 'cursor-grabbing'
    : ''}"
>
  <div class="grid h-full w-full grid-cols-8 grid-rows-8">
    {#each displayRanks as rank, rIdx}
      {#each displayFiles as file, fIdx}
        {@const sq = `${file}${rank}` as Square}
        {@const isLight = (FILES.indexOf(file) + RANKS.indexOf(rank)) % 2 === 0}
        {@const piece = boardMap.get(sq)}
        {@const isSelected = selectedSquare === sq}
        {@const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq)}
        {@const isPremove = premove && (premove.from === sq || premove.to === sq)}
        {@const isMarked = markedSquares.has(sq)}
        {@const isCheck = checkSquare === sq}
        {@const targetInfo = legalTargets.get(sq)}
        {@const isDragTarget =
          dragging &&
          dragHoverSquare === sq &&
          sq !== dragging.square &&
          (isMyTurn ? dragLegalTargets.has(sq) : allowPremove)}
        {@const canGrab = Boolean(piece && canTouchPiece(piece))}

        <div
          role="gridcell"
          tabindex="-1"
          onpointerdown={(e) => handleSquarePointerDown(e, sq)}
          class="relative flex items-center justify-center {dragging
            ? 'cursor-grabbing'
            : canGrab
              ? 'cursor-grab'
              : targetInfo
                ? 'cursor-pointer'
                : 'cursor-default'}"
          style="background-color: {isLight ? prefs.theme.light : prefs.theme.dark};"
        >
          {#if isLast}
            <div class="absolute inset-0 pointer-events-none" style="background-color: {prefs.theme.highlight};"></div>
          {/if}

          {#if isSelected}
            <div class="absolute inset-0 pointer-events-none bg-yellow-300/45"></div>
          {/if}

          {#if isPremove}
            <div class="absolute inset-0 pointer-events-none bg-sky-500/45"></div>
          {/if}

          {#if isMarked}
            <div class="absolute inset-0 pointer-events-none bg-rose-500/50"></div>
          {/if}

          {#if isDragTarget}
            <div class="absolute inset-0 pointer-events-none bg-white/15 ring-inset ring-[3px] ring-white/55"></div>
          {/if}

          {#if isCheck}
            <div
              class="absolute inset-0 pointer-events-none"
              style="background: radial-gradient(circle, rgba(239,68,68,0.85) 0%, rgba(239,68,68,0) 75%);"
            ></div>
          {/if}

          <!-- Coordinate labels -->
          {#if prefs.showCoordinates && fIdx === 0}
            <span
              class="absolute top-0.5 left-1 text-[10px] font-bold leading-none pointer-events-none"
              style="color: {isLight ? prefs.theme.dark : prefs.theme.light};"
            >
              {rank}
            </span>
          {/if}
          {#if prefs.showCoordinates && rIdx === 7}
            <span
              class="absolute bottom-0.5 right-1 text-[10px] font-bold leading-none pointer-events-none"
              style="color: {isLight ? prefs.theme.dark : prefs.theme.light};"
            >
              {file}
            </span>
          {/if}

          <!-- Proportional legal move indicator -->
          {#if targetInfo}
            {#if targetInfo.isCapture}
              <svg viewBox="0 0 100 100" class="pointer-events-none absolute inset-0 z-20 h-full w-full">
                <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(0, 0, 0, 0.22)" stroke-width="9" />
              </svg>
            {:else}
              <div class="h-[28%] w-[28%] rounded-full bg-black/22 pointer-events-none z-20"></div>
            {/if}
          {/if}
        </div>
      {/each}
    {/each}
  </div>

  <!-- Animated Piece Layer -->
  <div class="pointer-events-none absolute inset-0 z-10">
    {#each trackedPieces as item (item.id)}
      {@const pos = squareGridPos(item.square)}
      {@const isBeingDragged = dragging?.square === item.square}
      <div
        class="absolute left-0 top-0 flex h-[12.5%] w-[12.5%] items-center justify-center {!item.snap
          ? 'transition-transform duration-[130ms] ease-[cubic-bezier(0.2,0.9,0.3,1)] will-change-transform'
          : ''}"
        style="transform: translate3d({pos.col * 100}%, {pos.row * 100}%, 0); opacity: {isBeingDragged ? 0 : 1};"
      >
        <div class="h-[88%] w-[88%]">
          <ChessPiece piece={item.piece} />
        </div>
      </div>
    {/each}
  </div>

  <!-- SVG Arrow Overlay -->
  {#if arrows.length > 0 || bestMoveArrow || (arrowStart && arrowPreviewTo && arrowStart !== arrowPreviewTo)}
    <svg viewBox="0 0 100 100" class="pointer-events-none absolute inset-0 z-20 h-full w-full">
      {#if bestMoveArrow}
        {@const geo = buildArrowGeometry(bestMoveArrow.from, bestMoveArrow.to)}
        <g opacity="0.82">
          <path
            d={geo.pathD}
            fill="none"
            stroke="#81b64c"
            stroke-width="2.7"
            stroke-linejoin="miter"
            stroke-linecap="butt"
          />
          <polygon points={geo.headPoints} fill="#81b64c" />
        </g>
      {/if}

      {#each arrows as arr}
        {@const geo = buildArrowGeometry(arr.from, arr.to)}
        <g opacity="0.72">
          <path
            d={geo.pathD}
            fill="none"
            stroke="#ffaa00"
            stroke-width="2.7"
            stroke-linejoin="miter"
            stroke-linecap="butt"
          />
          <polygon points={geo.headPoints} fill="#ffaa00" />
        </g>
      {/each}

      {#if arrowStart && arrowPreviewTo && arrowStart !== arrowPreviewTo}
        {@const geo = buildArrowGeometry(arrowStart, arrowPreviewTo)}
        <g opacity="0.45">
          <path
            d={geo.pathD}
            fill="none"
            stroke="#ffaa00"
            stroke-width="2.7"
            stroke-linejoin="miter"
            stroke-linecap="butt"
          />
          <polygon points={geo.headPoints} fill="#ffaa00" />
        </g>
      {/if}
    </svg>
  {/if}

  <!-- Anchored Promotion Picker -->
  {#if promotionPending}
    {@const promoPos = squareGridPos(promotionPending.to)}
    {@const fromBottom = promoPos.row >= 4}
    {@const promoPieces = fromBottom ? (['n', 'b', 'r', 'q'] as const) : (['q', 'r', 'b', 'n'] as const)}
    <button
      type="button"
      aria-label="Cancel promotion"
      onclick={() => (promotionPending = null)}
      class="absolute inset-0 z-30 bg-black/25 backdrop-blur-[3px] cursor-default"
    ></button>
    <div
      class="absolute z-40 flex w-[12.5%] flex-col items-center justify-between py-1"
      style="left: {promoPos.col * 12.5}%; {fromBottom ? 'bottom: 1.5%;' : 'top: 1.5%;'} height: 47%;"
    >
      {#each promoPieces as promo}
        <button
          type="button"
          onclick={() => choosePromotion(promo)}
          class="flex h-[22%] aspect-square items-center justify-center rounded-lg p-1 transition duration-150 hover:scale-115 hover:bg-white/15 cursor-pointer drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
          title={`Promote to ${promo.toUpperCase()}`}
        >
          <ChessPiece piece={`${promotionPending.color}${promo.toUpperCase()}`} />
        </button>
      {/each}
    </div>
  {/if}
</div>

<!-- Floating dragged piece -->
{#if dragging}
  <div
    class="pointer-events-none fixed z-50 flex items-center justify-center"
    style="left: {dragging.x - dragging.size / 2}px; top: {dragging.y - dragging.size / 2}px; width: {dragging.size}px; height: {dragging.size}px; filter: drop-shadow(0 8px 12px rgba(0,0,0,0.42));"
  >
    <div class="h-[92%] w-[92%]">
      <ChessPiece piece={dragging.piece} />
    </div>
  </div>
{/if}
