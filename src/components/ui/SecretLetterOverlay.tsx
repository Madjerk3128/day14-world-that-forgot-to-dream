import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, Compass, Sparkles, X } from 'lucide-react';
import { SECRET_LETTER_PARAGRAPHS } from '../../types/universe';
import { universeAudio } from '../../audio/UniverseAudioEngine';

interface SecretLetterOverlayProps {
  visible: boolean;
  onClose: () => void;
  onReplay: () => void;
  onReturnMainWorld: () => void;
}

export const SecretLetterOverlay: React.FC<SecretLetterOverlayProps> = ({
  visible,
  onClose,
  onReplay,
  onReturnMainWorld
}) => {
  const [revealedCount, setRevealedCount] = useState(0);

  useEffect(() => {
    if (!visible) {
      setRevealedCount(0);
      return;
    }

    setRevealedCount(1);
    const interval = window.setInterval(() => {
      setRevealedCount((prev) => {
        if (prev >= SECRET_LETTER_PARAGRAPHS.length + 1) {
          window.clearInterval(interval);
          return prev;
        }
        if (prev < SECRET_LETTER_PARAGRAPHS.length) {
          universeAudio.playWarmPianoNote(440 + (prev % 5) * 48, 0.045, 2.0);
        }
        return prev + 1;
      });
    }, 1050);

    return () => window.clearInterval(interval);
  }, [visible]);

  const allRevealed = revealedCount >= SECRET_LETTER_PARAGRAPHS.length + 1;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.1 }}
          className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-[#03050c]/65 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl hud-gold-glass overflow-hidden"
          >
            {/* Subtle top celestial ornament */}
            <div className="flex items-center justify-between px-6 sm:px-8 pt-6 pb-3 border-b border-[#f3c969]/15">
              <div className="flex items-center gap-2.5 text-[#f3c969]">
                <Sparkles className="w-4 h-4" />
                <span className="text-[11px] uppercase tracking-[0.26em] font-medium">
                  A Secret Message For Netraa
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                title="View Celestial Planet"
                className="p-1.5 rounded-full text-[#f7f4ec]/60 hover:text-[#f7f4ec] hover:bg-white/10 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Handwritten Letter Body */}
            <div className="letter-scroll flex-1 overflow-y-auto px-6 sm:px-10 py-6 space-y-3.5">
              {SECRET_LETTER_PARAGRAPHS.map((para, idx) => {
                const isShown = idx < revealedCount;
                const isSalutation = idx === 0;
                const isClosing = idx >= SECRET_LETTER_PARAGRAPHS.length - 3;

                return (
                  <motion.p
                    key={idx}
                    initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
                    animate={
                      isShown
                        ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                        : { opacity: 0, y: 10, filter: 'blur(4px)' }
                    }
                    transition={{ duration: 1.0, ease: 'easeOut' }}
                    className={
                      isSalutation
                        ? 'font-letter italic text-2xl sm:text-3xl text-[#f3c969] pb-1'
                        : isClosing
                        ? 'font-letter italic text-xl sm:text-2xl text-[#ffe8b3] leading-relaxed'
                        : 'font-letter text-lg sm:text-[21px] text-[#f7f4ec]/95 leading-[1.72]'
                    }
                  >
                    {para}
                  </motion.p>
                );
              })}

              {/* Signature */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={allRevealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
                transition={{ duration: 1.1 }}
                className="pt-4 text-right"
              >
                <span className="font-display italic text-xl sm:text-2xl text-[#f3c969] text-glow-gold">
                  Always your Anna.
                </span>
              </motion.div>
            </div>

            {/* Action Footer */}
            <div className="px-6 sm:px-8 py-4 border-t border-[#f3c969]/15 flex flex-wrap items-center justify-between gap-3 bg-[#050814]/60">
              {!allRevealed ? (
                <button
                  type="button"
                  onClick={() => setRevealedCount(SECRET_LETTER_PARAGRAPHS.length + 1)}
                  className="text-xs uppercase tracking-[0.2em] text-[#f3c969]/80 hover:text-[#f3c969] transition"
                >
                  Reveal Full Letter
                </button>
              ) : (
                <span className="text-[11px] uppercase tracking-[0.2em] text-[#f7f4ec]/50">
                  5/5 Dreams Restored
                </span>
              )}

              <div className="flex flex-wrap items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={onReturnMainWorld}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full hud-glass text-xs uppercase tracking-[0.16em] text-[#f7f4ec] hover:border-[#f3c969]/50 transition"
                >
                  <Compass className="w-3.5 h-3.5 text-[#5FE4E8]" />
                  Return to Main Surprise World
                </button>
                <button
                  type="button"
                  onClick={onReplay}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#f3c969]/20 border border-[#f3c969]/50 text-xs uppercase tracking-[0.16em] text-[#ffe8ad] hover:bg-[#f3c969]/30 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Replay Experience
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
