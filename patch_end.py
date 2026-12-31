with open('src/components/LessonPlanGenerator.tsx', 'r') as f:
    content = f.read()

replacement = """
      {showDeliveryMode && result && (
        <LessonDeliveryMode
          lessonPlan={result}
          slidesUrl={slidesUrl}
          onExit={() => setShowDeliveryMode(false)}
        />
      )}
    </div>
  );
}
"""

# Replace the last `    </div>\n  );\n}`
content = content.rsplit('    </div>\n  );\n}', 1)[0] + replacement

with open('src/components/LessonPlanGenerator.tsx', 'w') as f:
    f.write(content)
