import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

export default function SplashScreen({ onComplete }: { onComplete: () => void }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + Math.floor(Math.random() * 15) + 5;
      });
    }, 120);

    const timer = setTimeout(onComplete, 2500);

    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [onComplete]);

  return (
    <motion.div 
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-950 select-none overflow-hidden"
    >
      {/* Decorative ambient glowing backdrops */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none animate-pulse" style={{ animationDelay: '1s' }} />

      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="text-center relative z-10 flex flex-col items-center space-y-6"
      >
        {/* Modern App Icon / Brand Emblem */}
        <motion.div 
          initial={{ rotate: -10, scale: 0.8 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center shadow-2xl shadow-indigo-500/20 border border-indigo-400/30"
        >
          <span className="text-3xl">🎓</span>
        </motion.div>

        <div className="space-y-2">
          <h1 className="text-4xl md:text-5xl font-black text-white tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
            Teacher's Suite
          </h1>
          <div className="flex items-center justify-center gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-400 font-mono bg-indigo-950/85 px-2.5 py-1 rounded-md border border-indigo-900/60 shadow-sm">
              v7.4.0-PRO
            </span>
            <span className="text-[10px] font-bold text-slate-500 font-mono uppercase tracking-wider">
              MATATAG Innovation Hub
            </span>
          </div>
        </div>

        {/* Loading Progress Section */}
        <div className="w-56 space-y-2">
          <div className="h-1 w-full bg-slate-900 rounded-full overflow-hidden border border-white/5 shadow-inner">
            <motion.div 
              className="h-full bg-gradient-to-r from-indigo-500 via-indigo-600 to-amber-500 rounded-full"
              initial={{ width: '0%' }}
              animate={{ width: `${Math.min(progress, 100)}%` }}
              transition={{ ease: "easeOut" }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 uppercase tracking-widest px-1">
            <span>INITIALIZING SYSTEM...</span>
            <span className="font-bold text-slate-400">{Math.min(progress, 100)}%</span>
          </div>
        </div>
      </motion.div>

      {/* Humble footnote */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-[10px] text-slate-600 font-mono text-center max-w-xs leading-normal">
        A Collaborative Creation of Sandy M. Cosa & &bull; SDO Albay Patrons
      </div>
    </motion.div>
  );
}

