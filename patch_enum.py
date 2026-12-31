import re

with open('src/utils/googleSlides.ts', 'r') as f:
    content = f.read()

content = content.replace("onProgress?.('init', 5);", "onProgress?.('parse', 5);")
content = content.replace("onProgress?.('create_slides', 25);", "onProgress?.('create', 25);")

with open('src/utils/googleSlides.ts', 'w') as f:
    f.write(content)
