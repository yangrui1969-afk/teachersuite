import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GripHorizontal, Lock, Camera, CheckCircle2, AlertTriangle, KeyRound, Minimize2, ChevronUp } from 'lucide-react';
import { getCameraPermissionStatus, testAndRequestCameraPermission } from '../utils/cameraPermissions';

export default function TerminalEntry({ onSubmit }: { onSubmit: (val: string) => void }) {
  const [input, setInput] = useState('');
  const [cameraStatus, setCameraStatus] = useState<'checking' | 'granted' | 'denied'>('checking');
  const [pinStatus, setPinStatus] = useState<string | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);

  const handleRequestCamera = async () => {
    const res = await testAndRequestCameraPermission();
    if (res.success) {
      setCameraStatus('granted');
      setPinStatus('Camera auto-allowed & ready');
      setTimeout(() => setPinStatus(null), 3000);
    } else {
      setCameraStatus('denied');
      setPinStatus('Camera blocked by browser');
      setTimeout(() => setPinStatus(null), 3500);
    }
  };

  useEffect(() => {
    // Check camera permission status on mount without forcing prompt
    async function checkCamera() {
      try {
        const current = await getCameraPermissionStatus();
        if (current === 'granted') {
          setCameraStatus('granted');
        } else {
          setCameraStatus('checking');
        }
      } catch (err) {
        console.warn("Camera status check note:", err);
        setCameraStatus('checking');
      }
    }
    checkCamera();
  }, []);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    if (input.length === 4 && /^\d+$/.test(input)) {
      setPinStatus(`PIN ${input} authorized`);
      setTimeout(() => setPinStatus(null), 3000);
    }
    onSubmit(input);
    setInput('');
  };

  if (isMinimized) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className="fixed bottom-6 right-6 z-[150]"
      >
        <button
          onClick={() => setIsMinimized(false)}
          className="bg-slate-900/95 hover:bg-slate-800 backdrop-blur-md border border-indigo-500/50 text-indigo-400 px-3.5 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2 font-mono text-xs font-bold cursor-pointer transition-all hover:scale-105"
          title="Show PIN Access Terminal"
        >
          <KeyRound size={14} className="text-indigo-400 animate-pulse" />
          <span>PIN Terminal</span>
          <ChevronUp size={14} className="text-slate-400" />
        </button>
      </motion.div>
    );
  }

  return (
    <AnimatePresence>
      <motion.div 
        drag
        dragMomentum={false}
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="fixed bottom-6 right-6 z-[150] bg-slate-900/95 backdrop-blur-md border border-indigo-500/30 p-4 rounded-2xl shadow-2xl w-80 font-mono flex flex-col gap-3 cursor-move text-white"
      >
        <div className="flex items-center justify-between text-indigo-400 text-xs select-none border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 font-black tracking-wider uppercase text-[11px]">
            <KeyRound size={13} className="text-indigo-400" />
            <span>PIN Access Terminal</span>
            <span className="animate-pulse text-emerald-400">●</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-400">
            <button 
              type="button"
              onClick={handleRequestCamera}
              title={cameraStatus === 'granted' ? "Camera access auto-granted (Click to test)" : "Click to allow/authorize camera"} 
              className="flex items-center p-0.5 hover:bg-slate-800 rounded transition-colors cursor-pointer"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <Camera size={13} className={cameraStatus === 'granted' ? "text-emerald-400" : "text-amber-400 animate-pulse"} />
            </button>
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white transition-colors cursor-pointer"
              title="Minimize/Hide Widget"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <Minimize2 size={13} />
            </button>
            <GripHorizontal size={14} className="text-slate-600" />
          </div>
        </div>

        <form onSubmit={handleQuickSubmit} className="flex flex-col gap-2">
          <div className="relative">
            <input
              type="text"
              maxLength={16}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter 4-digit PIN or command..."
              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 p-2.5 pl-8 text-white text-xs rounded-xl cursor-text outline-none font-mono"
              onPointerDown={(e) => e.stopPropagation()}
            />
            <Lock size={12} className="absolute left-2.5 top-3.5 text-slate-500" />
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-400 px-1">
            <button
              type="button"
              onClick={handleRequestCamera}
              className="cursor-pointer hover:text-indigo-300 transition-colors flex items-center gap-1"
              title="Click to test or allow camera access"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${cameraStatus === 'granted' ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
              <span>{cameraStatus === 'granted' ? 'Camera Auto-Allowed' : 'Authorize Camera'}</span>
            </button>
            <button 
              type="submit"
              className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg transition-colors cursor-pointer"
            >
              Execute
            </button>
          </div>
          {pinStatus && (
            <div className="text-[10px] bg-emerald-950/50 border border-emerald-800 text-emerald-300 p-1.5 rounded text-center animate-fade-in font-bold">
              {pinStatus}
            </div>
          )}
        </form>
      </motion.div>
    </AnimatePresence>
  );
}

