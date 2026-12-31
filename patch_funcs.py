with open('src/utils/googleSlides.ts', 'r') as f:
    content = f.read()

content = content.replace('function parseStoryboard(text: string):', 'export function parseStoryboard(text: string):')
content = content.replace('export async function generateGoogleSlides(', 'export async function createGoogleSlidesPresentation(')

with open('src/utils/googleSlides.ts', 'w') as f:
    f.write(content)
