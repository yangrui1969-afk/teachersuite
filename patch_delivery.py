import re

with open('src/components/LessonDeliveryMode.tsx', 'r') as f:
    content = f.read()

import_code = "import { Play, Pause, RotateCcw, ArrowLeft, MonitorPlay, Maximize } from 'lucide-react';"
content = re.sub(r"import \{ Play.*?\} from 'lucide-react';", import_code, content)

fullscreen_code = """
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
"""
content = re.sub(r"(const embedUrl = slidesUrl \? .*? : null;)", fullscreen_code + r"\n  \1", content)

button_code = """
        {/* Right Panel: Google Slides Embed */}
        {embedUrl && (
          <div className="flex-1 h-full bg-slate-950 p-4 relative group">
            <button
              onClick={handleFullScreen}
              className="absolute top-6 right-6 p-2 bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity z-10 border border-slate-700/50"
              title="Full Screen Slides"
            >
              <Maximize size={20} />
            </button>
            <div className="w-full h-full rounded-2xl overflow-hidden border border-slate-800 shadow-2xl relative">
              <iframe 
                id="slides-iframe"
                src={embedUrl}
"""
content = re.sub(r"\{\/\* Right Panel: Google Slides Embed \*\/\}.*?<iframe\s*src=\{embedUrl\}", button_code, content, flags=re.DOTALL)

with open('src/components/LessonDeliveryMode.tsx', 'w') as f:
    f.write(content)
