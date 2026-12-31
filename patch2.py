import re

with open('src/utils/googleSlides.ts', 'r') as f:
    content = f.read()

# Replace the createShape block for bodyBoxId in the loop
def replace_body_box(match):
    return """
    // Create Body text box
    requests.push({
      createShape: {
        objectId: bodyBoxId,
        shapeType: "TEXT_BOX",
        elementProperties: {
          pageObjectId: slideId,
          size: {
            height: { magnitude: 275, unit: "PT" },
            width: { magnitude: 340, unit: "PT" }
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

    const imgUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(s.visual || competency)}?width=300&height=250&nologo=true&seed=${Math.floor(Math.random()*10000)}`;
    
    requests.push({
      createImage: {
        objectId: `image_box_${idx}`,
        url: imgUrl,
        elementProperties: {
          pageObjectId: slideId,
          size: {
            height: { magnitude: 250, unit: "PT" },
            width: { magnitude: 300, "unit": "PT" }
          },
          transform: {
            scaleX: 1,
            scaleY: 1,
            translateX: 400,
            translateY: 95,
            unit: "PT"
          }
        }
      }
    });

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

# The match should be inside the `storyboardSlides.forEach` loop, where we create `bodyBoxId`.
pattern = r'(\s*// Create Body text box\s*requests\.push\(\{\s*createShape: \{\s*objectId: bodyBoxId,.*?(?:(?!\}\);).)*?\}\);\s*\}\);)'

# Wait, regex dotall might match too much. Let's just find the exact block.
body_box_block_regex = r"    // Create Body text box\s*requests\.push\(\{[\s\S]*?objectId: bodyBoxId,[\s\S]*?width: \{ magnitude: 620, unit: \"PT\" \}[\s\S]*?unit: \"PT\"\s*\}\s*\}\s*\}\s*\}\);\s*"

content = re.sub(body_box_block_regex, replace_body_box, content, count=1)

with open('src/utils/googleSlides.ts', 'w') as f:
    f.write(content)
