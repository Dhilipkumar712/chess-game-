/* ============================================
   CHESS BOT — 3 Difficulty Levels
   Beginner: random legal moves
   Medium:   minimax depth 2 + basic eval
   Pro:      minimax depth 4 + advanced eval
   ============================================ */

const ChessBot = (() => {

  // Piece-square tables for positional evaluation
  const PST_PAWN = [
    [ 0,  0,  0,  0,  0,  0,  0,  0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [ 5,  5, 10, 25, 25, 10,  5,  5],
    [ 0,  0,  0, 20, 20,  0,  0,  0],
    [ 5, -5,-10,  0,  0,-10, -5,  5],
    [ 5, 10, 10,-20,-20, 10, 10,  5],
    [ 0,  0,  0,  0,  0,  0,  0,  0]
  ];

  const PST_KNIGHT = [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,  0,  0,  0,  0,-20,-40],
    [-30,  0, 10, 15, 15, 10,  0,-30],
    [-30,  5, 15, 20, 20, 15,  5,-30],
    [-30,  0, 15, 20, 20, 15,  0,-30],
    [-30,  5, 10, 15, 15, 10,  5,-30],
    [-40,-20,  0,  5,  5,  0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50]
  ];

  const PST_BISHOP = [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0, 10, 10, 10, 10,  0,-10],
    [-10,  5,  5, 10, 10,  5,  5,-10],
    [-10,  0,  5, 10, 10,  5,  0,-10],
    [-10, 10, 10, 10, 10, 10, 10,-10],
    [-10,  5,  0,  0,  0,  0,  5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20]
  ];

  const PST_ROOK = [
    [ 0,  0,  0,  0,  0,  0,  0,  0],
    [ 5, 10, 10, 10, 10, 10, 10,  5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [ 0,  0,  0,  5,  5,  0,  0,  0]
  ];

  const PST_QUEEN = [
    [-20,-10,-10, -5, -5,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5,  5,  5,  5,  0,-10],
    [ -5,  0,  5,  5,  5,  5,  0, -5],
    [  0,  0,  5,  5,  5,  5,  0, -5],
    [-10,  5,  5,  5,  5,  5,  0,-10],
    [-10,  0,  5,  0,  0,  0,  0,-10],
    [-20,-10,-10, -5, -5,-10,-10,-20]
  ];

  const PST_KING_MID = [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [ 20, 20,  0,  0,  0,  0, 20, 20],
    [ 20, 30, 10,  0,  0, 10, 30, 20]
  ];

  function getPST(piece) {
    const { WP, WN, WB, WR, WQ, WK, BP, BN, BB, BR, BQ, BK } = ChessEngine;
    switch (piece) {
      case WP: case BP: return PST_PAWN;
      case WN: case BN: return PST_KNIGHT;
      case WB: case BB: return PST_BISHOP;
      case WR: case BR: return PST_ROOK;
      case WQ: case BQ: return PST_QUEEN;
      case WK: case BK: return PST_KING_MID;
      default: return null;
    }
  }

  // Evaluate the board from white's perspective
  function evaluate(state) {
    const board = state.board;
    let score = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;

        const val = ChessEngine.PIECE_VALUES[p] || 0;
        const pst = getPST(p);
        let positional = 0;

        if (pst) {
          if (ChessEngine.isWhite(p)) {
            positional = pst[r][c];
          } else {
            positional = pst[7 - r][c];
          }
        }

        if (ChessEngine.isWhite(p)) {
          score += val + positional;
        } else {
          score -= val + positional;
        }
      }
    }

    // Mobility bonus
    const savedTurn = state.turn;
    state.turn = 'w';
    const whiteMoves = ChessEngine.getAllLegalMoves(state).length;
    state.turn = 'b';
    const blackMoves = ChessEngine.getAllLegalMoves(state).length;
    state.turn = savedTurn;

    score += (whiteMoves - blackMoves) * 3;

    return score;
  }

  // Order moves for better alpha-beta pruning
  function orderMoves(moves, state) {
    return moves.sort((a, b) => {
      let scoreA = 0, scoreB = 0;

      // Captures first (MVV-LVA)
      if (a.capture) {
        const victimA = state.board[a.toR][a.toC];
        const attackerA = state.board[a.fromR][a.fromC];
        scoreA += (ChessEngine.PIECE_VALUES[victimA] || 0) * 10 - (ChessEngine.PIECE_VALUES[attackerA] || 0);
      }
      if (b.capture) {
        const victimB = state.board[b.toR][b.toC];
        const attackerB = state.board[b.fromR][b.fromC];
        scoreB += (ChessEngine.PIECE_VALUES[victimB] || 0) * 10 - (ChessEngine.PIECE_VALUES[attackerB] || 0);
      }

      // Promotions
      if (a.promotion) scoreA += 800;
      if (b.promotion) scoreB += 800;

      // Castling
      if (a.castleKing || a.castleQueen) scoreA += 60;
      if (b.castleKing || b.castleQueen) scoreB += 60;

      return scoreB - scoreA;
    });
  }

  // Minimax with alpha-beta pruning
  function minimax(state, depth, alpha, beta, maximizing) {
    if (depth === 0 || state.isGameOver) {
      return evaluate(state);
    }

    const moves = orderMoves(ChessEngine.getAllLegalMoves(state), state);

    if (moves.length === 0) {
      if (ChessEngine.isInCheck(state.board, state.turn)) {
        return maximizing ? -99999 + (4 - depth) : 99999 - (4 - depth);
      }
      return 0; // stalemate
    }

    if (maximizing) {
      let maxEval = -Infinity;
      for (const move of moves) {
        // Handle promotion — default to queen for bot
        if (move.promotion && !move.promotionPiece) {
          move.promotionPiece = state.turn === 'w' ? ChessEngine.WQ : ChessEngine.BQ;
        }
        const result = ChessEngine.makeMove(state, move);
        const eval_ = minimax(state, depth - 1, alpha, beta, false);
        ChessEngine.undoMove(state);
        maxEval = Math.max(maxEval, eval_);
        alpha = Math.max(alpha, eval_);
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const move of moves) {
        if (move.promotion && !move.promotionPiece) {
          move.promotionPiece = state.turn === 'w' ? ChessEngine.WQ : ChessEngine.BQ;
        }
        const result = ChessEngine.makeMove(state, move);
        const eval_ = minimax(state, depth - 1, alpha, beta, true);
        ChessEngine.undoMove(state);
        minEval = Math.min(minEval, eval_);
        beta = Math.min(beta, eval_);
        if (beta <= alpha) break;
      }
      return minEval;
    }
  }

  // ========== BOT MOVE SELECTION ==========

  function getBeginnerMove(state) {
    const moves = ChessEngine.getAllLegalMoves(state);
    if (moves.length === 0) return null;

    // 70% random, 30% captures something if possible
    const captures = moves.filter(m => m.capture);
    if (captures.length > 0 && Math.random() < 0.3) {
      const move = captures[Math.floor(Math.random() * captures.length)];
      if (move.promotion) {
        move.promotionPiece = state.turn === 'w' ? ChessEngine.WQ : ChessEngine.BQ;
      }
      return move;
    }

    const move = moves[Math.floor(Math.random() * moves.length)];
    if (move.promotion) {
      move.promotionPiece = state.turn === 'w' ? ChessEngine.WQ : ChessEngine.BQ;
    }
    return move;
  }

  function getMediumMove(state) {
    const moves = ChessEngine.getAllLegalMoves(state);
    if (moves.length === 0) return null;

    const maximizing = state.turn === 'w';
    const depth = 2;
    let bestMove = null;
    let bestEval = maximizing ? -Infinity : Infinity;

    const ordered = orderMoves([...moves], state);

    for (const move of ordered) {
      if (move.promotion && !move.promotionPiece) {
        move.promotionPiece = state.turn === 'w' ? ChessEngine.WQ : ChessEngine.BQ;
      }
      ChessEngine.makeMove(state, move);
      const eval_ = minimax(state, depth - 1, -Infinity, Infinity, !maximizing);
      ChessEngine.undoMove(state);

      if (maximizing ? eval_ > bestEval : eval_ < bestEval) {
        bestEval = eval_;
        bestMove = move;
      }
    }

    // Add slight randomness (10% chance to pick second-best)
    if (Math.random() < 0.1 && ordered.length > 1) {
      const alt = ordered[Math.floor(Math.random() * Math.min(3, ordered.length))];
      if (alt.promotion && !alt.promotionPiece) {
        alt.promotionPiece = state.turn === 'w' ? ChessEngine.WQ : ChessEngine.BQ;
      }
      return alt;
    }

    return bestMove;
  }

  function getProMove(state) {
    const moves = ChessEngine.getAllLegalMoves(state);
    if (moves.length === 0) return null;

    const maximizing = state.turn === 'w';
    const depth = 4;
    let bestMove = null;
    let bestEval = maximizing ? -Infinity : Infinity;

    const ordered = orderMoves([...moves], state);

    for (const move of ordered) {
      if (move.promotion && !move.promotionPiece) {
        move.promotionPiece = state.turn === 'w' ? ChessEngine.WQ : ChessEngine.BQ;
      }
      ChessEngine.makeMove(state, move);
      const eval_ = minimax(state, depth - 1, -Infinity, Infinity, !maximizing);
      ChessEngine.undoMove(state);

      if (maximizing ? eval_ > bestEval : eval_ < bestEval) {
        bestEval = eval_;
        bestMove = move;
      }
    }

    return bestMove;
  }

  function getBotMove(state, difficulty) {
    switch (difficulty) {
      case 'beginner': return getBeginnerMove(state);
      case 'medium':   return getMediumMove(state);
      case 'pro':      return getProMove(state);
      default:         return getMediumMove(state);
    }
  }

  return { getBotMove, evaluate };
})();
