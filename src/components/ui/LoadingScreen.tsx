import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface LoadingScreenProps {
  progress: number;
  visible: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ progress, visible }) => {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.1, ease: 'easeInOut' }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#03050C] px-6 text-center"
        >
          <div className="relative w-24 h-24 mb-8 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border border-[#F3C969]/25 animate-spin" style={{ animationDuration: '10s' }} />
            <div className="absolute inset-2 rounded-full border border-[#5FE4E8]/30 animate-spin" style={{ animationDirection: 'reverse', animationDuration: '6s' }} />
            <div className="w-3 h-3 rounded-full bg-[#F3C969] shadow-[0_0_24px_#F3C969]" />
          </div>

          <p className="text-[11px] uppercase tracking-[0.34em] text-[#F3C969]/85 mb-2">
            Awakening The Cosmos
          </p>
          <h1 className="font-display text-2xl sm:text-3xl text-[#F7F4EC] tracking-wide mb-6">
            The World That Forgot How To Dream
          </h1>

          <div className="w-60 h-[2px] bg-white/10 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-[#5FE4E8] via-[#F3C969] to-[#A78BFA]"
              initial={{ width: '0%' }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.35 }}
            />
          </div>
          <span className="mt-3 text-[10px] tracking-[0.25em] text-[#F7F4EC]/50 uppercase">
            {Math.round(progress)}%
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
