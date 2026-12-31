with open('src/components/LessonPlanGenerator.tsx', 'r') as f:
    content = f.read()

content = content.replace(")}{hasPreviousLesson", ")}\n        </div>\n        {hasPreviousLesson")

with open('src/components/LessonPlanGenerator.tsx', 'w') as f:
    f.write(content)
