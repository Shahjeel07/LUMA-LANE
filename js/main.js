/* ==========================================================================
   LUMA LANE — APPLICATION ENTRY POINT (main.js)
   Connects the Cinematic Intro, Game World, and UI Manager on page load.
   ========================================================================== */

(function () {
  window.addEventListener('DOMContentLoaded', () => {
    const gameCanvas = document.getElementById('game-canvas');
    const introCanvas = document.getElementById('intro-canvas');

    let ui = null;

    // Create Game Engine with UI callbacks
    const game = new window.LumaGame(gameCanvas, {
      onHudUpdate: (stats) => ui && ui.onHudUpdate(stats),
      onCityRestored: (sector) => ui && ui.onCityRestored(sector),
      onGameOver: (score, energy, level) => ui && ui.onGameOver(score, energy, level)
    });

    // Create Cinematic Intro controller
    const intro = new window.LumaIntro(introCanvas, () => {
      if (ui) ui.onIntroComplete();
    });

    // Create UI Manager
    ui = new window.LumaUI(game, intro);

    // Keep canvases sharp on window resize or mobile orientation change
    window.addEventListener('resize', () => {
      game.handleResize();
      if (intro.running) {
        intro._resize();
      }
    });

    // Automatically pause if player switches tabs mid-run
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game.mode === 'playing') {
        ui._pauseGame();
      }
    });

    // Start background loop and kick off the Cinematic Introduction
    game.enterMenuMode();
    game.startLoop();
    intro.start();
  });
})();
