import re

with open('src/components/LessonDeliveryMode.tsx', 'r') as f:
    content = f.read()

content = content.replace(
    'className="absolute top-6 right-6 p-2 bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity z-10 border border-slate-700/50"',
    'className="absolute top-6 right-6 flex items-center gap-2 px-3 py-2 bg-slate-900/90 hover:bg-slate-800 text-indigo-300 hover:text-indigo-200 rounded-lg backdrop-blur-md shadow-lg z-10 border border-indigo-500/30 transition-all font-bold text-xs uppercase tracking-wider"'
)

content = content.replace(
    '<Maximize size={20} />\n            </button>',
    '<Maximize size={16} /> Full Screen\n            </button>'
)

with open('src/components/LessonDeliveryMode.tsx', 'w') as f:
    f.write(content)
