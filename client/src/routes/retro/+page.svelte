<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { Chess, type Square } from 'chess.js';
  import {
    Button,
    insets,
    Label,
    MenuBar,
    MODERN_THEME,
    RETRO_THEME,
    size,
    SplitPane,
    StatusBar,
    UIRoot,
    VBox,
    ViewportHost,
    type Rect
  } from '#lib/kax/index';
  import { BOT_PROFILES, type BotProfile } from '#lib/config';
  import { StockfishEngine } from '#lib/engine/stockfish';

  let canvasEl = $state<HTMLCanvasElement | null>(null);
  let ui: UIRoot | null = null;
  const engine = new StockfishEngine();

  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const UNICODE_PIECES: Record<string, string> = {
    wp: '♙',
    wn: '♘',
    wb: '♗',
    wr: '♖',
    wq: '♕',
    wk: '♔',
    bp: '♟',
    bn: '♞',
    bb: '♝',
    br: '♜',
    bq: '♛',
    bk: '♚'
  };

  onMount(() => {
    if (!canvasEl) return;

    const chess = new Chess();
    let orientation: 'w' | 'b' = 'w';
    let selectedSquare: Square | null = null;
    let lastMove: { from: string; to: string } | null = null;
    let selectedBot: BotProfile = BOT_PROFILES[2]; // Sven 1200
    let botThinking = false;
    let gameOverMsg = '';

    const kax = new UIRoot(canvasEl, RETRO_THEME, 1);
    ui = kax;

    const botLabel = new Label(
      `Opponent: ${selectedBot.name} (${selectedBot.rating})`,
      RETRO_THEME.textPrimary
    );
    const turnLabel = new Label('Turn: White to move', RETRO_THEME.textMuted);
    const movesLabel = new Label('Moves: (none)', RETRO_THEME.textMuted);

    const statusBar = new StatusBar({ leftText: 'Kax UI Retro Chess', rightText: 'Theme: RETRO' });

    function syncLabels() {
      botLabel.text = `Opponent: ${selectedBot.name} (${selectedBot.rating})`;
      if (gameOverMsg) {
        turnLabel.text = gameOverMsg;
      } else if (botThinking) {
        turnLabel.text = `${selectedBot.name} is thinking...`;
      } else {
        turnLabel.text = `Turn: ${chess.turn() === 'w' ? 'White' : 'Black'} to move`;
      }

      const hist = chess.history();
      const lines: string[] = [];
      for (let i = 0; i < hist.length; i += 2) {
        const num = Math.floor(i / 2) + 1;
        lines.push(`${num}. ${hist[i]}${hist[i + 1] ? ` ${hist[i + 1]}` : ''}`);
      }
      movesLabel.text = lines.length > 0 ? lines.slice(-10).join('  ') : 'Moves: (none)';

      statusBar.leftText = gameOverMsg || (botThinking ? 'Engine thinking...' : 'Kax UI Retro Chess');
      statusBar.rightText = `${hist.length} plies | ${(kax.theme.styleMode ?? 'retro').toUpperCase()}`;
      statusBar.markDirty();
      viewport.statusText = `${selectedBot.name} (${selectedBot.rating})`;
      viewport.markDirty();
    }

    function checkEnd(): boolean {
      if (!chess.isGameOver()) return false;
      if (chess.isCheckmate()) {
        gameOverMsg = `Checkmate! ${chess.turn() === 'w' ? 'Black' : 'White'} wins.`;
      } else if (chess.isStalemate()) {
        gameOverMsg = 'Draw by stalemate.';
      } else {
        gameOverMsg = 'Game drawn.';
      }
      return true;
    }

    async function runBot() {
      if (chess.isGameOver() || gameOverMsg) return;
      botThinking = true;
      syncLabels();
      try {
        const uci = await engine.getBestMove(
          chess.fen(),
          selectedBot.skillLevel,
          selectedBot.moveTimeMs
        );
        if (uci && uci !== '(none)' && !gameOverMsg) {
          const m = chess.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: uci.slice(4) || 'q'
          });
          if (m) {
            lastMove = { from: m.from, to: m.to };
            checkEnd();
          }
        }
      } finally {
        botThinking = false;
        syncLabels();
      }
    }

    function resetGame() {
      engine.stop();
      botThinking = false;
      chess.reset();
      selectedSquare = null;
      lastMove = null;
      gameOverMsg = '';
      syncLabels();
    }

    function getBoardBox(r: Rect): { x: number; y: number; size: number; sq: number } {
      const side = Math.max(64, Math.min(r.width - 24, r.height - 24));
      const sq = Math.floor(side / 8);
      const boardSize = sq * 8;
      return {
        x: Math.floor(r.x + (r.width - boardSize) / 2),
        y: Math.floor(r.y + (r.height - boardSize) / 2),
        size: boardSize,
        sq
      };
    }

    const viewport = new ViewportHost({
      title: 'Retro Chessboard (kax-ui)',
      statusText: `${selectedBot.name} (${selectedBot.rating})`,
      footerText: 'Click a piece then a destination square to play',
      onRenderViewport: (ctx, r) => {
        ctx.fillStyle = '#141418';
        ctx.fillRect(r.x, r.y, r.width, r.height);

        const box = getBoardBox(r);
        const grid = chess.board();
        const legalTargets = new Set<string>();
        if (selectedSquare) {
          for (const m of chess.moves({ square: selectedSquare, verbose: true })) {
            legalTargets.add(m.to);
          }
        }

        // Draw 8x8 squares
        for (let row = 0; row < 8; row++) {
          for (let col = 0; col < 8; col++) {
            const fileIdx = orientation === 'w' ? col : 7 - col;
            const rankIdx = orientation === 'w' ? row : 7 - row;
            const sqName = `${FILES[fileIdx]}${8 - rankIdx}`;
            const isLight = (fileIdx + rankIdx) % 2 === 0;
            const sx = box.x + col * box.sq;
            const sy = box.y + row * box.sq;

            ctx.fillStyle = isLight ? '#d8d4c2' : '#5e7a52';
            ctx.fillRect(sx, sy, box.sq, box.sq);

            if (lastMove && (lastMove.from === sqName || lastMove.to === sqName)) {
              ctx.fillStyle = 'rgba(235, 187, 255, 0.35)';
              ctx.fillRect(sx, sy, box.sq, box.sq);
            }
            if (selectedSquare === sqName) {
              ctx.fillStyle = 'rgba(255, 224, 92, 0.5)';
              ctx.fillRect(sx, sy, box.sq, box.sq);
            }

            if (legalTargets.has(sqName)) {
              ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
              ctx.beginPath();
              ctx.arc(sx + box.sq / 2, sy + box.sq / 2, Math.max(4, box.sq * 0.14), 0, Math.PI * 2);
              ctx.fill();
            }

            const piece = grid[rankIdx][fileIdx];
            if (piece) {
              const glyph = UNICODE_PIECES[`${piece.color}${piece.type}`];
              ctx.font = `${Math.floor(box.sq * 0.72)}px "Segoe UI Symbol", "Apple Symbols", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillStyle = piece.color === 'w' ? '#ffffff' : '#161618';
              ctx.strokeStyle = piece.color === 'w' ? '#161618' : '#000000';
              ctx.lineWidth = 2;
              if (piece.color === 'w') {
                ctx.strokeText(glyph, sx + box.sq / 2, sy + box.sq / 2 + 2);
              }
              ctx.fillText(glyph, sx + box.sq / 2, sy + box.sq / 2 + 2);
            }
          }
        }

        // Crisp 1px border around board
        ctx.strokeStyle = '#33333b';
        ctx.lineWidth = 2;
        ctx.strokeRect(box.x, box.y, box.size, box.size);
      },
      onViewportPointerDown: (e, r) => {
        if (botThinking || gameOverMsg || chess.turn() !== 'w') return;
        const box = getBoardBox(r);
        if (
          e.x < box.x ||
          e.y < box.y ||
          e.x >= box.x + box.size ||
          e.y >= box.y + box.size
        ) {
          return;
        }
        const col = Math.floor((e.x - box.x) / box.sq);
        const row = Math.floor((e.y - box.y) / box.sq);
        const fileIdx = orientation === 'w' ? col : 7 - col;
        const rankIdx = orientation === 'w' ? row : 7 - row;
        const clickedSq = `${FILES[fileIdx]}${8 - rankIdx}` as Square;

        if (selectedSquare && selectedSquare !== clickedSq) {
          try {
            const m = chess.move({ from: selectedSquare, to: clickedSq, promotion: 'q' });
            if (m) {
              selectedSquare = null;
              lastMove = { from: m.from, to: m.to };
              if (!checkEnd()) {
                void runBot();
              }
              syncLabels();
              return;
            }
          } catch {
            // fall through to reselect
          }
        }

        const piece = chess.get(clickedSq);
        if (piece && piece.color === 'w') {
          selectedSquare = selectedSquare === clickedSq ? null : clickedSq;
        } else {
          selectedSquare = null;
        }
        viewport.markDirty();
      }
    });

    const menuBar = new MenuBar(
      [
        {
          label: 'Game',
          items: [
            { label: 'New Game', onSelect: resetGame },
            {
              label: 'Flip Board',
              onSelect: () => {
                orientation = orientation === 'w' ? 'b' : 'w';
                viewport.markDirty();
              }
            },
            { label: '', separator: true },
            {
              label: 'Toggle Retro / Modern Theme',
              onSelect: () => {
                const next = kax.theme.styleMode === 'modern' ? RETRO_THEME : MODERN_THEME;
                kax.setTheme(next);
                syncLabels();
              }
            }
          ]
        },
        {
          label: 'Bots',
          items: BOT_PROFILES.map((bot) => ({
            label: `${bot.name} (${bot.rating})`,
            onSelect: () => {
              selectedBot = bot;
              resetGame();
            }
          }))
        }
      ],
      kax.overlay
    );

    const sidePanel = new VBox({
      gap: 8,
      backgroundColor: '#25252b'
    });
    sidePanel.padding = insets(10, 10, 10, 10);
    sidePanel.preferredSize = size(240, 0);

    sidePanel.addChild(new Label('KAX-UI CHESS STUDIO', '#ebbbff'));
    sidePanel.addChild(botLabel);
    sidePanel.addChild(turnLabel);
    sidePanel.addChild(new Button({ label: 'New Game', onClick: resetGame }));
    sidePanel.addChild(
      new Button({
        label: 'Flip Board',
        onClick: () => {
          orientation = orientation === 'w' ? 'b' : 'w';
          viewport.markDirty();
        }
      })
    );
    sidePanel.addChild(
      new Button({
        label: 'Takeback',
        onClick: () => {
          if (botThinking || chess.history().length === 0) return;
          chess.undo();
          if (chess.turn() !== 'w' && chess.history().length > 0) chess.undo();
          gameOverMsg = '';
          lastMove = null;
          syncLabels();
        }
      })
    );
    sidePanel.addChild(
      new Button({
        label: 'Switch Theme',
        onClick: () => {
          const next = kax.theme.styleMode === 'modern' ? RETRO_THEME : MODERN_THEME;
          kax.setTheme(next);
          syncLabels();
        }
      })
    );
    sidePanel.addChild(movesLabel);

    const split = new SplitPane({
      orientation: 'horizontal',
      first: viewport,
      second: sidePanel,
      initialSize: 700
    });
    split.flexGrow = 1;

    const root = new VBox({ gap: 0 });
    root.addChild(menuBar);
    root.addChild(split);
    root.addChild(statusBar);

    kax.setRoot(root);
    syncLabels();
  });

  onDestroy(() => {
    ui?.destroy();
    engine.destroy();
  });
</script>

<div class="mx-auto max-w-6xl space-y-3">
  <div class="flex items-center justify-between">
    <div>
      <h1 class="text-lg font-bold text-white">Retro Studio (kax-ui Test)</h1>
      <p class="text-xs text-neutral-400">
        Powered by <span class="text-[#ebbbff] font-mono">kax-ui</span> canvas framework + chess.js + Stockfish 19
      </p>
    </div>
  </div>

  <div class="h-[660px] w-full overflow-hidden rounded-xl border border-white/10 bg-[#141418]">
    <canvas bind:this={canvasEl} class="block h-full w-full"></canvas>
  </div>
</div>
