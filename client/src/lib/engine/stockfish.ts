export interface EngineEval {
  depth: number;
  cp?: number; // Centipawns from White's perspective
  mate?: number; // Mate in N from White's perspective
  bestMove?: string; // UCI move e.g. "e2e4"
  pv?: string[];
}

export class StockfishEngine {
  private worker: Worker | null = null;
  private ready = false;
  private readyPromise: Promise<void> | null = null;
  private messageHandlers = new Set<(line: string) => void>();

  private init(): Promise<void> {
    if (this.ready && this.worker) return Promise.resolve();
    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = new Promise((resolve) => {
      this.worker = new Worker('/stockfish/stockfish-19-lite-single.js');
      const onMsg = (e: MessageEvent) => {
        const line = typeof e.data === 'string' ? e.data : String(e.data);
        if (line === 'uciok') {
          this.worker?.postMessage('isready');
        } else if (line === 'readyok') {
          this.ready = true;
          resolve();
        }
        for (const handler of this.messageHandlers) {
          handler(line);
        }
      };
      this.worker.addEventListener('message', onMsg);
      this.worker.postMessage('uci');
    });

    return this.readyPromise;
  }

  async getBestMove(
    fen: string,
    skillLevel = 10,
    moveTimeMs = 300,
    opts?: { depth?: number; elo?: number }
  ): Promise<string> {
    await this.init();
    if (!this.worker) throw new Error('Stockfish worker unavailable');

    return new Promise((resolve) => {
      const handler = (line: string) => {
        if (line.startsWith('bestmove ')) {
          this.messageHandlers.delete(handler);
          const parts = line.split(' ');
          resolve(parts[1] || '');
        }
      };

      this.messageHandlers.add(handler);
      this.worker!.postMessage('stop');
      if (opts?.elo && opts.elo >= 1320 && opts.elo <= 2850) {
        this.worker!.postMessage('setoption name UCI_LimitStrength value true');
        this.worker!.postMessage(`setoption name UCI_Elo value ${Math.round(opts.elo)}`);
      } else {
        this.worker!.postMessage('setoption name UCI_LimitStrength value false');
        this.worker!.postMessage(
          `setoption name Skill Level value ${Math.max(0, Math.min(20, skillLevel))}`
        );
      }
      this.worker!.postMessage(`position fen ${fen}`);
      if (opts?.depth) {
        this.worker!.postMessage(`go depth ${Math.max(1, opts.depth)}`);
      } else {
        this.worker!.postMessage(`go movetime ${moveTimeMs}`);
      }
    });
  }

  async analyze(
    fen: string,
    depth: number,
    onUpdate: (evaluation: EngineEval) => void
  ): Promise<void> {
    await this.init();
    if (!this.worker) return;

    const sideToMove = fen.split(' ')[1] === 'b' ? -1 : 1;

    // Remove previous analysis handlers by stopping
    this.worker.postMessage('stop');

    const handler = (line: string) => {
      if (line.startsWith('info ') && line.includes(' score ')) {
        const depthMatch = line.match(/\bdepth (\d+)/);
        const cpMatch = line.match(/\bscore cp (-?\d+)/);
        const mateMatch = line.match(/\bscore mate (-?\d+)/);
        const pvMatch = line.match(/\bpv (.+)$/);

        const d = depthMatch ? Number(depthMatch[1]) : 0;
        const pv = pvMatch ? pvMatch[1].trim().split(' ') : [];

        const evalObj: EngineEval = {
          depth: d,
          bestMove: pv[0],
          pv
        };
        if (cpMatch) {
          evalObj.cp = Number(cpMatch[1]) * sideToMove;
        } else if (mateMatch) {
          evalObj.mate = Number(mateMatch[1]) * sideToMove;
        }
        onUpdate(evalObj);
      } else if (line.startsWith('bestmove ')) {
        this.messageHandlers.delete(handler);
      }
    };

    this.messageHandlers.add(handler);
    this.worker.postMessage('setoption name UCI_LimitStrength value false');
    this.worker.postMessage('setoption name Skill Level value 20');
    this.worker.postMessage(`position fen ${fen}`);
    this.worker.postMessage(`go depth ${depth}`);
  }

  stop() {
    this.worker?.postMessage('stop');
  }

  destroy() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = false;
    this.readyPromise = null;
    this.messageHandlers.clear();
  }
}
