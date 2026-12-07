<script lang="ts">
  import { Chess, type Square } from 'chess.js';
  import ChessPiece from './ChessPiece.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';

  interface MovePair {
    from: string;
    to: string;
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
  let arrowStart = $state<string | null>(null);

  // Drag state
  let dragging = $state<{
    square: Square;
    piece: string;
    x: number;
    y: number;
    size: number;
  } | null>(null);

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

  function attemptMove(from: Square, to: Square) {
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
    if (e.button === 2) {
      arrowStart = sq;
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
      return;
    }

    if (!dragging) return;
    const dropSquare = getSquareFromPoint(e.clientX, e.clientY);
    const fromSquare = dragging.square;
    dragging = null;

    if (dropSquare && dropSquare !== fromSquare) {
      attemptMove(fromSquare, dropSquare);
    }
  }

  function squareCenterPercent(sq: string): { x: number; y: number } {
    const fileIdx = displayFiles.indexOf(sq[0]);
    const rankIdx = displayRanks.indexOf(sq[1]);
    return {
      x: (fileIdx + 0.5) * 12.5,
      y: (rankIdx + 0.5) * 12.5
    };
  }
</script>

<svelte:window onpointermove={handleWindowPointerMove} onpointerup={handleWindowPointerUp} />

<div
  bind:this={boardEl}
  oncontextmenu={(e) => e.preventDefault()}
  role="grid"
  tabindex="0"
  class="relative aspect-square w-full select-none overflow-hidden rounded-[3px] border-2 border-[#141318] shadow-[0_3px_0_#141318] touch-none"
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
        {@const isBeingDragged = dragging?.square === sq}

        <div
          role="gridcell"
          tabindex="-1"
          onpointerdown={(e) => handleSquarePointerDown(e, sq)}
          class="relative flex items-center justify-center cursor-pointer"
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

          <!-- Legal move indicator -->
          {#if targetInfo}
            {#if targetInfo.isCapture}
              <div class="absolute inset-1 rounded-full border-[5px] border-black/20 pointer-events-none z-10"></div>
            {:else}
              <div class="h-[28%] w-[28%] rounded-full bg-black/20 pointer-events-none z-10"></div>
            {/if}
          {/if}

          <!-- Piece -->
          {#if piece && !isBeingDragged}
            <div class="relative z-10 h-[86%] w-[86%] transition-transform duration-75">
              <ChessPiece {piece} />
            </div>
          {/if}
        </div>
      {/each}
    {/each}
  </div>

  <!-- SVG Arrow Overlay -->
  {#if arrows.length > 0 || bestMoveArrow}
    <svg viewBox="0 0 100 100" class="pointer-events-none absolute inset-0 z-20 h-full w-full">
      <defs>
        <marker id="arrow-orange" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto">
          <path d="M0,0 L4,2 L0,4 Z" fill="rgba(255, 170, 0, 0.82)" />
        </marker>
        <marker id="arrow-green" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto">
          <path d="M0,0 L4,2 L0,4 Z" fill="rgba(129, 182, 76, 0.88)" />
        </marker>
      </defs>

      {#if bestMoveArrow}
        {@const start = squareCenterPercent(bestMoveArrow.from)}
        {@const end = squareCenterPercent(bestMoveArrow.to)}
        <line
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
          stroke="rgba(129, 182, 76, 0.88)"
          stroke-width="1.8"
          stroke-linecap="round"
          marker-end="url(#arrow-green)"
        />
      {/if}

      {#each arrows as arr}
        {@const start = squareCenterPercent(arr.from)}
        {@const end = squareCenterPercent(arr.to)}
        <line
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
          stroke="rgba(255, 170, 0, 0.82)"
          stroke-width="1.8"
          stroke-linecap="round"
          marker-end="url(#arrow-orange)"
        />
      {/each}
    </svg>
  {/if}

  <!-- Promotion Modal -->
  {#if promotionPending}
    <div class="absolute inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-[1px]">
      <div class="flex gap-2 rounded-xl bg-[#181818] p-3 shadow-2xl border border-white/10">
        {#each ['q', 'r', 'b', 'n'] as const as promo}
          <button
            type="button"
            onclick={() => choosePromotion(promo)}
            class="h-16 w-16 rounded-lg bg-[#222222] p-2 hover:bg-[#ebbbff]/30 transition cursor-pointer"
            title={`Promote to ${promo.toUpperCase()}`}
          >
            <ChessPiece piece={`${promotionPending.color}${promo.toUpperCase()}`} />
          </button>
        {/each}
      </div>
    </div>
  {/if}
</div>

<!-- Floating dragged piece -->
{#if dragging}
  <div
    class="pointer-events-none fixed z-50"
    style="left: {dragging.x - dragging.size / 2}px; top: {dragging.y - dragging.size / 2}px; width: {dragging.size}px; height: {dragging.size}px;"
  >
    <ChessPiece piece={dragging.piece} />
  </div>
{/if}
