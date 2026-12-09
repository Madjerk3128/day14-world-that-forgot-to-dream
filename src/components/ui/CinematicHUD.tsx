import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Volume2, VolumeX, Compass, Sparkles, RotateCcw, ChevronRight } from 'lucide-react';
import {
  RestoredDreamsMap,
  SceneId,
  WORLD_METADATA,
  WORLD_ORDER,
  WorldActionCue,
  WorldKey
} from '../../types/universe';

interface CinematicHUDProps {
  currentScene: SceneId;
  openingStage: number;
  finaleStage: number;
  restoredDreams: RestoredDreamsMap;
  visitedWorlds: SceneId[];
  finaleUnlocked: boolean;
  storyMessage: string | null;
  actionCue: WorldActionCue | null;
  muted: boolean;
  volume: number;
  letterOpen: boolean;
  onEnterUnknown: () => void;
  onSelectScene: (scene: SceneId) => void;
  onToggleMute: () => void;
  onChangeVolume: (vol: number) => void;
  onOpenLetter: () => void;
  onReplay: () => void;
  onAdvanceOpening: () => void;
}

export const CinematicHUD: React.FC<CinematicHUDProps> = ({
  currentScene,
  openingStage,
  finaleStage,
  restoredDreams,
  visitedWorlds,
  finaleUnlocked,
  storyMessage,
  actionCue,
  muted,
  volume,
  letterOpen,
  onEnterUnknown,
  onSelectScene,
  onToggleMute,
  onChangeVolume,
  onOpenLetter,
  onReplay,
  onAdvanceOpening
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const restoredCount = WORLD_ORDER.filter((k) => restoredDreams[k]).length;
  const meta = WORLD_METADATA[currentScene];
  const isCurrentWorldRestored =
    currentScene !== 'opening' &&
    currentScene !== 'finale' &&
    restoredDreams[currentScene as WorldKey];

  const nextWorldAfterCurrent = (): SceneId | null => {
    if (currentScene === 'city') return 'ocean';
    if (currentScene === 'ocean') return 'forest';
    if (currentScene === 'forest') return 'machines';
    if (currentScene === 'machines') return 'star';
    if (currentScene === 'star') return 'finale';
    return null;
  };
  const nextWorld = nextWorldAfterCurrent();

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {/* TOP BAR: Progress Constellation & Minimal Audio / World Switcher */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Left: Constellation Progress Indicator */}
        {currentScene !== 'opening' ? (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            className="pointer-events-auto hud-glass rounded-full px-3 sm:px-4 py-1.5 sm:py-2 flex items-center gap-2.5 sm:gap-3.5"
          >
            <div className="flex items-center gap-1.5">
              {WORLD_ORDER.map((wk) => {
                const done = restoredDreams[wk];
                const isActive = currentScene === wk;
                const wMeta = WORLD_METADATA[wk];
                return (
                  <button
                    key={wk}
                    type="button"
                    onClick={() => {
                      if (visitedWorlds.includes(wk) || done) {
                        onSelectScene(wk);
                      }
                    }}
                    title={`${wMeta.title}${done ? ' (Restored)' : ''}`}
                    className={`relative w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full transition-all duration-500 ${
                      visitedWorlds.includes(wk) || done ? 'cursor-pointer' : 'cursor-default'
                    }`}
                    style={{
                      backgroundColor: done ? wMeta.themeColor : isActive ? '#ffffff' : 'rgba(255,255,255,0.18)',
                      boxShadow: done ? `0 0 12px ${wMeta.themeColor}` : 'none',
                      transform: isActive ? 'scale(1.25)' : 'scale(1)'
                    }}
                  />
                );
              })}
            </div>
            <div className="h-3.5 w-px bg-white/15" />
            <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.16em] sm:tracking-[0.22em] font-medium text-[#F7F4EC]/90 whitespace-nowrap">
              <span className="hidden sm:inline">Dream Restored: </span>
              <span className="sm:hidden">Dreams: </span>
              <span className="text-[#F3C969] font-semibold">{restoredCount}/5</span>
            </span>
          </motion.div>
        ) : (
          <div className="hud-glass rounded-full px-3 sm:px-4 py-1.5 text-[9px] sm:text-[10px] uppercase tracking-[0.2em] sm:tracking-[0.26em] text-[#F7F4EC]/65">
            Day 14 • Exclusively For Netraa
          </div>
        )}

        {/* Right: Audio Controls & Universe Atlas */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hud-glass rounded-full px-3 py-1.5 flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="text-[#F7F4EC]/85 hover:text-[#F3C969] transition"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
              className="hidden sm:block w-16 accent-[#F3C969] cursor-pointer h-1"
              aria-label="Volume"
            />
          </div>

          {currentScene !== 'opening' && (
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="hud-glass rounded-full px-3.5 py-2 flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#F7F4EC]/90 hover:border-[#F3C969]/40 transition"
            >
              <Compass className="w-3.5 h-3.5 text-[#F3C969]" />
              <span className="hidden sm:inline">Worlds</span>
            </button>
          )}
        </div>
      </div>

      {/* Minimal World Atlas Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            className="pointer-events-auto absolute top-16 right-4 sm:right-6 w-64 hud-gold-glass rounded-2xl p-3 space-y-1.5 z-30"
          >
            <div className="px-2 py-1 text-[10px] uppercase tracking-[0.22em] text-[#F3C969]/80">
              Universe Atlas
            </div>
            {(['opening', ...WORLD_ORDER, 'finale'] as SceneId[]).map((sid) => {
              const m = WORLD_METADATA[sid];
              const unlocked =
                sid === 'opening' ||
                visitedWorlds.includes(sid) ||
                (sid === 'finale' && finaleUnlocked);
              const active = currentScene === sid;
              return (
                <button
                  key={sid}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    onSelectScene(sid);
                    setDrawerOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs transition flex items-center justify-between ${
                    active
                      ? 'bg-[#F3C969]/20 text-[#FFE8B0] border border-[#F3C969]/40'
                      : unlocked
                      ? 'text-[#F7F4EC]/85 hover:bg-white/10'
                      : 'text-[#F7F4EC]/30 cursor-not-allowed'
                  }`}
                >
                  <div>
                    <div className="text-[9px] uppercase tracking-[0.2em] opacity-70">{m.subtitle}</div>
                    <div className="font-medium">{m.title}</div>
                  </div>
                  {sid !== 'opening' && sid !== 'finale' && restoredDreams[sid as WorldKey] && (
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.themeColor }} />
                  )}
                </button>
              );
            })}
            <div className="pt-1 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onReplay();
                }}
                className="w-full px-3 py-2 rounded-xl text-xs text-[#F7F4EC]/75 hover:bg-white/10 flex items-center gap-2"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#F3C969]" />
                Replay From Beginning
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CENTER CINEMATIC NARRATIVE OVERLAYS (Opening & Finale & Emotional Story Lines) */}
      <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
        {/* OPENING SEQUENCE TEXT */}
        {currentScene === 'opening' && (
          <div
            onClick={onAdvanceOpening}
            className="pointer-events-auto max-w-2xl space-y-6 cursor-pointer"
          >
            <AnimatePresence mode="wait">
              {openingStage === 0 && (
                <motion.p
                  key="op-0"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 1.1 }}
                  className="font-display italic text-2xl sm:text-4xl text-[#F7F4EC] text-glow-soft leading-snug"
                >
                  “Once upon a time, every dream had a place in this universe.”
                </motion.p>
              )}
              {openingStage === 1 && (
                <motion.p
                  key="op-1"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 1.1 }}
                  className="font-display italic text-2xl sm:text-4xl text-[#d6e0f5] text-glow-soft leading-snug"
                >
                  “But one day… the universe forgot how to dream.”
                </motion.p>
              )}
              {openingStage >= 2 && (
                <motion.div
                  key="op-2"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 1.2 }}
                  className="space-y-4"
                >
                  <p className="text-xs sm:text-sm uppercase tracking-[0.38em] text-[#F3C969] font-medium text-glow-gold">
                    THE UNIVERSE NEEDS A DREAMER.
                  </p>
                  {openingStage >= 3 && (
                    <motion.h1
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 1.1 }}
                      className="font-display text-3xl sm:text-5xl md:text-6xl font-semibold tracking-wide text-[#F7F4EC] text-glow-gold"
                    >
                      AND THAT DREAMER IS YOU, <span className="text-[#F3C969]">NETRAA.</span>
                    </motion.h1>
                  )}
                  {openingStage >= 4 && (
                    <motion.div
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.9 }}
                      className="pt-6"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEnterUnknown();
                        }}
                        className="group relative inline-flex items-center gap-3 px-8 py-4 rounded-full hud-gold-glass text-xs sm:text-sm uppercase tracking-[0.28em] font-semibold text-[#FFF4D4] hover:scale-105 active:scale-95 transition-all duration-300"
                      >
                        <Sparkles className="w-4 h-4 text-[#F3C969] group-hover:rotate-12 transition-transform" />
                        ENTER THE UNKNOWN
                      </button>
                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* GRAND FINALE INSCRIPTION */}
        {currentScene === 'finale' && !letterOpen && (
          <div className="max-w-3xl space-y-5 mt-auto mb-10">
            <AnimatePresence mode="wait">
              {finaleStage >= 2 && (
                <motion.div
                  key="finale-title"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 1.4 }}
                  className="space-y-3"
                >
                  <h2 className="font-display text-2xl sm:text-4xl md:text-5xl tracking-[0.06em] text-[#F3C969] text-glow-gold">
                    A UNIVERSE FULL OF DREAMS, JUST FOR NETRAA.
                  </h2>
                  {finaleStage >= 3 && (
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 1.3 }}
                      className="font-display italic text-lg sm:text-2xl text-[#F7F4EC]/90 text-glow-soft"
                    >
                      “Some people make the world beautiful simply by being in it.”
                    </motion.p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {finaleStage >= 3 && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, delay: 0.3 }}
                className="pointer-events-auto pt-2 flex flex-wrap items-center justify-center gap-3"
              >
                <button
                  type="button"
                  onClick={onOpenLetter}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full hud-gold-glass text-xs sm:text-sm uppercase tracking-[0.22em] text-[#FFF3D1] hover:scale-105 transition"
                >
                  <Sparkles className="w-4 h-4 text-[#F3C969]" />
                  Read Your Secret Letter
                </button>
              </motion.div>
            )}
          </div>
        )}

        {/* POETIC WORLD STORY MESSAGE */}
        <AnimatePresence>
          {currentScene !== 'opening' && currentScene !== 'finale' && storyMessage && (
            <motion.div
              key={storyMessage}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.85 }}
              className="mt-auto mb-4 max-w-xl hud-glass rounded-full px-6 py-3"
            >
              <p className="font-display italic text-base sm:text-xl text-[#FFF5DC] text-glow-soft">
                “{storyMessage}”
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* BOTTOM BAR: World Title + One-Handed Mobile/Touch Action Cue + Next Portal CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-3">
        <div className="hud-glass rounded-2xl px-3.5 sm:px-4 py-2 sm:py-2.5 max-w-md">
          <div className="text-[9px] sm:text-[10px] uppercase tracking-[0.22em]" style={{ color: meta.themeColor }}>
            {meta.subtitle} • {meta.dreamConcept}
          </div>
          <div className="font-display text-sm sm:text-base text-[#F7F4EC]">{meta.title}</div>
          <div className="text-[10px] sm:text-[11px] text-[#F7F4EC]/65 mt-0.5 leading-snug">{meta.hint}</div>
        </div>

        {/* Contextual Touch/Click Action Pill (ideal for one-handed phone interaction) */}
        {!isCurrentWorldRestored && actionCue && (
          <motion.button
            key={actionCue.label}
            type="button"
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            onClick={actionCue.trigger}
            className="pointer-events-auto self-end sm:self-auto hud-gold-glass rounded-full px-5 py-3 flex items-center gap-2 text-[11px] sm:text-xs uppercase tracking-[0.2em] text-[#FFF3D1] active:scale-95 hover:scale-105 transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#F3C969]" />
            <span>{actionCue.label}</span>
          </motion.button>
        )}

        {/* Next World / Portal Prompt when current world's Dream is Restored */}
        {isCurrentWorldRestored && nextWorld && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={() => onSelectScene(nextWorld)}
            className="pointer-events-auto self-end sm:self-auto hud-gold-glass rounded-full px-5 py-3 flex items-center gap-2 text-[11px] sm:text-xs uppercase tracking-[0.2em] text-[#FFE8B0] active:scale-95 hover:scale-105 transition"
          >
            <span>
              {nextWorld === 'finale' ? 'Enter Grand Finale' : 'Travel Through Portal'}
            </span>
            <ChevronRight className="w-4 h-4 text-[#F3C969]" />
          </motion.button>
        )}
      </div>
    </div>
  );
};
