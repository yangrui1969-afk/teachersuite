import re

with open('src/utils/googleSlides.ts', 'r') as f:
    content = f.read()

# Make the title slide look better
title_slide_updates = """
  // Set Title Slide Background
  requests.push({
    updatePageProperties: {
      objectId: "slide_title",
      pageProperties: {
        pageBackgroundFill: {
          solidFill: { color: { rgbColor: { red: 0.05, green: 0.08, blue: 0.15 } } }
        }
      },
      fields: "pageBackgroundFill.solidFill.color"
    }
  });

  // Create Title text box on title slide
  requests.push({
    createShape: {
      objectId: "title_text_title",
      shapeType: "TEXT_BOX",
      elementProperties: {
        pageObjectId: "slide_title",
        size: {
          height: { magnitude: 180, unit: "PT" },
          width: { magnitude: 620, unit: "PT" }
        },
        transform: {
          scaleX: 1,
          scaleY: 1,
          translateX: 50,
          translateY: 100,
          unit: "PT"
        }
      }
    }
  });

  // Create Subtitle text box on title slide
  requests.push({
    createShape: {
      objectId: "title_text_subtitle",
      shapeType: "TEXT_BOX",
      elementProperties: {
        pageObjectId: "slide_title",
        size: {
          height: { magnitude: 80, unit: "PT" },
          width: { magnitude: 620, unit: "PT" }
        },
        transform: {
          scaleX: 1,
          scaleY: 1,
          translateX: 50,
          translateY: 280,
          unit: "PT"
        }
      }
    }
  });
"""

# Replace title slide shapes
content = re.sub(r'// Set Title Slide Background[\s\S]*?// Create the storyboard slides', title_slide_updates + '\n  // Create the storyboard slides', content)
# Oh wait, the previous code had `// Create Title text box on title slide` and `// Create Subtitle text box on title slide` which were replaced in the previous step?
# Let's just rewrite the whole file, it's easier and safer!
