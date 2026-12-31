import re

with open('src/utils/googleSlides.ts', 'r') as f:
    content = f.read()

# Make background dark and font bright for title slide
title_bg = """
  // Set Title Slide Background
  requests.push({
    updatePageProperties: {
      objectId: "slide_title",
      pageProperties: {
        pageBackgroundFill: {
          solidFill: { color: { rgbColor: { red: 0.06, green: 0.09, blue: 0.17 } } }
        }
      },
      fields: "pageBackgroundFill.solidFill.color"
    }
  });
"""

# Add after createShape for title
content = re.sub(r'(requests\.push\(\{\n    insertText: \{\n      objectId: "title_text_title",)', title_bg + r'\1', content)

# Update font color for title slide text
title_font_color = ',\n        foregroundColor: { opaqueColor: { rgbColor: { red: 1, green: 1, blue: 1 } } }'
content = content.replace('fields: "bold,fontSize,fontFamily"', 'fields: "bold,fontSize,fontFamily,foregroundColor"')
content = re.sub(r'(fontFamily: "Georgia"\s*)\}', r'\1' + title_font_color + '}', content)
content = re.sub(r'(fontFamily: "Arial"\s*)\}', r'\1' + title_font_color + '}', content, count=1) # only subtitle


# For content slides: smaller text box width (350), create image (width 250), dark background
content_layout_patch = """
    // Create Title text box
    requests.push({
      createShape: {
        objectId: titleBoxId,
        shapeType: "TEXT_BOX",
        elementProperties: {
          pageObjectId: slideId,
          size: {
            height: { magnitude: 50, unit: "PT" },
            width: { magnitude: 620, unit: "PT" }
          },
          transform: {
            scaleX: 1,
            scaleY: 1,
            translateX: 50,
            translateY: 35,
            unit: "PT"
          }
        }
      }
    });

    // Create Body text box (smaller width)
    requests.push({
      createShape: {
        objectId: bodyBoxId,
        shapeType: "TEXT_BOX",
        elementProperties: {
          pageObjectId: slideId,
          size: {
            height: { magnitude: 275, unit: "PT" },
            width: { magnitude: 350, unit: "PT" }
          },
          transform: {
            scaleX: 1,
            scaleY: 1,
            translateX: 50,
            translateY: 95,
            unit: "PT"
          }
        }
      }
    });

    // Create Image Box (auto generated per storyboard)
    const encodedPrompt = encodeURIComponent(s.visual || competency);
    // Use pollinations.ai for instant image generation
    const imgUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=300&height=250&nologo=true&seed=${Math.floor(Math.random()*10000)}`;
    
    requests.push({
      createImage: {
        objectId: `image_box_${idx}`,
        url: imgUrl,
        elementProperties: {
          pageObjectId: slideId,
          size: {
            height: { magnitude: 250, unit: "PT" },
            width: { magnitude: 250, unit: "PT" }
          },
          transform: {
            scaleX: 1,
            scaleY: 1,
            translateX: 410,
            translateY: 95,
            unit: "PT"
          }
        }
      }
    });

    // Set Slide Background
    requests.push({
      updatePageProperties: {
        objectId: slideId,
        pageProperties: {
          pageBackgroundFill: {
            solidFill: { color: { rgbColor: { red: 0.12, green: 0.16, blue: 0.23 } } }
          }
        },
        fields: "pageBackgroundFill.solidFill.color"
      }
    });
"""

# Replace the createShape block for content slides
content = re.sub(r'// Create Title text box.*?// Create Body text box.*?unit: "PT"\s*}\s*}\s*}\s*}\s*}\);\s*}\);', content_layout_patch, content, flags=re.DOTALL)

# Now update the text styling for content slides
# We already replaced the fields in the title slide, but we did global replace for fields. 
# We need to make sure the foregroundColor is applied to content slides as well.

# The font color replacement should also be applied to all Georgia and Arial fonts in the loop.
# We already did a global replace for fields.
content = re.sub(r'(fontFamily: "Georgia"\s*)\}', r'\1' + title_font_color + '}', content)
# We only did Arial once. Let's do the rest of Arial.
content = re.sub(r'(fontFamily: "Arial"\s*)\}', r'\1' + title_font_color + '}', content)

with open('src/utils/googleSlides.ts', 'w') as f:
    f.write(content)
