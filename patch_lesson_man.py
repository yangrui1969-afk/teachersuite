with open('src/components/UserManual.tsx', 'r') as f:
    content = f.read()

old_steps = """      steps: [
        "Go to the 'Lesson Plan Generator'.",
        "Enter target Grade Level, Subject, Duration, and a brief description of the topic.",
        "Specify any additional instructional focus or standard requirements.",
        "Generate! The AI creates a detailed lesson sequence outlining Hook, ILAW Intentions, Main Worksheets, and Assessment questions.",
        "Export the objectives directly, ready to be pasted straight into the AI Quiz Master."
      ],"""

new_steps = """      steps: [
        "Go to the 'Lesson Plan Generator'.",
        "Enter target Grade Level, Subject, Duration, and a brief description of the topic.",
        "Specify any additional instructional focus or standard requirements.",
        "Generate! The AI creates a detailed lesson sequence outlining Hook, ILAW Intentions, Main Worksheets, and Assessment questions.",
        "Click 'Export Google Slides' to instantly generate a full presentation via API, complete with speaker notes and contextual AI-generated imagery.",
        "Use 'Lesson Delivery Mode' for full-screen interactive instruction."
      ],"""

content = content.replace(old_steps, new_steps)

with open('src/components/UserManual.tsx', 'w') as f:
    f.write(content)
