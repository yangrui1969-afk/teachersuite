import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, ArrowLeft, MonitorPlay, Maximize } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface LessonDeliveryModeProps {
  lessonPlan: string;
  slidesUrl: string | null;
  onExit: () => void;
}

export default function LessonDeliveryMode({ lessonPlan, slidesUrl, onExit }: LessonDeliveryModeProps) {
  const [timeRemaining, setTimeRemaining] = useState(3600); // Default 1 hour (3600s)
  const [isActive, setIsActive] = useState(false);
  const [initialTime, setInitialTime] = useState(3600);

  useEffect(() => {
    let interval: any = null;
    if (isActive && timeRemaining > 0) {
      interval = setInterval(() => {
        setTimeRemaining((time) => time - 1);
      }, 1000);
    } else if (timeRemaining === 0) {
      setIsActive(false);
    }
    return () => clearInterval(interval);
  }, [isActive, timeRemaining]);

  const toggleTimer = () => setIsActive(!isActive);
  
  const resetTimer = () => {
    setIsActive(false);
    setTimeRemaining(initialTime);
  };

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Convert slides url to embed mode
  
  const handleFullScreen = () => {
    const iframe = document.getElementById('slides-iframe');
    if (iframe) {
      if (iframe.requestFullscreen) {
        iframe.requestFullscreen();
      } else if ((iframe as any).webkitRequestFullscreen) {
        (iframe as any).webkitRequestFullscreen();
      } else if ((iframe as any).msRequestFullscreen) {
        (iframe as any).msRequestFullscreen();
      }
    }
  };

  const embedUrl = slidesUrl ? slidesUrl.replace(/\/edit.*$/, '/embed?start=false&loop=false&delayms=3000') : null;

  return (
    <div className="fixed inset-0 bg-slate-950 z-50 flex flex-col">
      {/* Header Bar */}
      <div className="h-14 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-4">
          <button onClick={onExit} className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors">
            <ArrowLeft size={20} />
          </button>
          <div className="flex items-center gap-2">
            <MonitorPlay className="text-indigo-400" size={20} />
            <span className="font-bold text-white tracking-wide uppercase text-sm">Lesson Delivery Mode</span>
          </div>
        </div>
        
        {/* Timer Control */}
        <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-inner">
          <div className={`px-4 py-1.5 font-mono text-lg font-black tracking-wider ${timeRemaining < 300 ? 'text-rose-500' : 'text-emerald-400'} flex items-center justify-center w-32`}>
            {formatTime(timeRemaining)}
          </div>
          <div className="flex items-center border-l border-slate-800 bg-slate-900">
            <button onClick={toggleTimer} className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
              {isActive ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <button onClick={resetTimer} className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
              <RotateCcw size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel: Markdown Lesson Plan */}
        <div className={`h-full border-r border-slate-800 overflow-y-auto custom-scrollbar bg-slate-900/50 ${embedUrl ? 'w-1/3' : 'w-full'}`}>
          <div className="p-6 prose prose-invert prose-sm max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {lessonPlan}
            </ReactMarkdown>
          </div>
        </div>

        
        {/* Right Panel: Google Slides Embed */}
        {embedUrl && (
          <div className="flex-1 h-full bg-slate-950 p-4 relative group">
            <button
              onClick={handleFullScreen}
              className="absolute top-6 right-6 flex items-center gap-2 px-3 py-2 bg-slate-900/90 hover:bg-slate-800 text-indigo-300 hover:text-indigo-200 rounded-lg backdrop-blur-md shadow-lg z-10 border border-indigo-500/30 transition-all font-bold text-xs uppercase tracking-wider"
              title="Full Screen Slides"
            >
              <Maximize size={16} /> Full Screen
            </button>
            <div className="w-full h-full rounded-2xl overflow-hidden border border-slate-800 shadow-2xl relative">
              <iframe 
                id="slides-iframe"
                src={embedUrl}

                frameBorder="0"
                width="100%"
                height="100%"
                allowFullScreen
                title="Google Slides Presentation"
                className="w-full h-full"
              ></iframe>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
