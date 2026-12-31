import re

with open('src/components/LessonPlanGenerator.tsx', 'r') as f:
    content = f.read()

# Add import
import_code = """
import LessonDeliveryMode from './LessonDeliveryMode';
import { MonitorPlay, FilePlus } from 'lucide-react';
"""
content = re.sub(r"import \{ LessonPlan \} from '\.\./types';", import_code + "\nimport { LessonPlan } from '../types';", content)

# Add state
state_code = """
  const [showDeliveryMode, setShowDeliveryMode] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);
"""
content = re.sub(r"(const templateInputRef = useRef<HTMLInputElement>\(null\);)", r"\1\n" + state_code, content)

# Add function for extraction
func_code = """
  const handleImportExtract = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setExtracting(true);
    setCompetency('Extracting document...');
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/ai/extract-text-from-file', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) throw new Error('Failed to extract');
      
      const data = await response.json();
      if (data.text) {
        setCompetency(data.text);
      }
    } catch (err: any) {
      console.error(err);
      setCompetency('Extraction failed. Please try typing manually.');
    } finally {
      setExtracting(false);
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };
"""
content = re.sub(r"(const handleConfirmSave = \(\) => \{.*?\n  \};)", r"\1\n" + func_code, content, flags=re.DOTALL)

# Add Import button next to competency text area
import_btn_code = """
                  <div className="flex justify-between items-end mb-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Learning Competency / Topic</label>
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      disabled={extracting}
                      className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-indigo-400 hover:text-indigo-300 transition-colors"
                    >
                      {extracting ? <Loader2 size={12} className="animate-spin" /> : <FilePlus size={12} />}
                      {extracting ? 'Extracting...' : 'Import File'}
                    </button>
                    <input 
                      type="file" 
                      ref={importInputRef} 
                      className="hidden" 
                      onChange={handleImportExtract}
                      accept=".txt,.pdf,.docx,.doc"
                    />
                  </div>
"""
content = re.sub(r"(<label className=\"text-\[10px\] font-bold text-slate-500 uppercase mb-1 block tracking-wider\">Learning Competency / Topic</label>)", import_btn_code, content)

# Add Delivery Mode button in the header if result is ready
delivery_btn_code = """
        <div className="flex gap-2">
        {result && (
          <button
            onClick={() => setShowDeliveryMode(true)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-400 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-sm"
          >
            <MonitorPlay size={14} className="text-emerald-400" />
            Start Delivery Mode
          </button>
        )}
"""
content = re.sub(r"(<div className=\"flex items-center justify-between mb-8\">\s*<div>\s*<h2[\s\S]*?</div>\s*)(\{\s*hasPreviousLesson)", delivery_btn_code + r"\n\2", content)
content = re.sub(r"(Restore Previous Lesson\s*</button>\s*\)\}\s*</div>)", r"\1)}\n        </div>\n      ", content)


# Add the rendering of LessonDeliveryMode at the end
delivery_render_code = """
      {showDeliveryMode && result && (
        <LessonDeliveryMode
          lessonPlan={result}
          slidesUrl={slidesUrl}
          onExit={() => setShowDeliveryMode(false)}
        />
      )}
    </div>
"""
content = re.sub(r"(</div>\s*)$", delivery_render_code, content)

with open('src/components/LessonPlanGenerator.tsx', 'w') as f:
    f.write(content)
