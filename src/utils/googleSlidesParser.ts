/**
 * Distributes corresponding parts of the teaching script into speaker notes for individual slides.
 */
export function splitLessonScript(script: string, numSlides: number): string[] {
  if (!script) return Array(numSlides).fill("");
  
  const slideSegments: string[] = Array(numSlides).fill("");
  let hasSlideReferences = false;
  
  // 1. Try to find Slide references in the script: e.g., "Slide 1", "Slide 2", etc.
  for (let i = 1; i <= numSlides; i++) {
    const regex = new RegExp(`(?:Slide|Frame)\\s*${i}\\b[\\s\\S]*?(?=(?:Slide|Frame)\\s*${i+1}\\b|$)`, "i");
    const match = script.match(regex);
    if (match) {
      slideSegments[i-1] = match[0].trim();
      hasSlideReferences = true;
    }
  }
  
  if (hasSlideReferences) {
    return slideSegments;
  }
  
  // 2. If no explicit Slide references, try to split by markdown headers (e.g., "## ")
  const headings = script.split(/(?=^##+ )/m);
  if (headings.length > 1) {
    const result: string[] = Array(numSlides).fill("");
    for (let i = 0; i < numSlides; i++) {
      if (i < headings.length) {
        result[i] = headings[i].trim();
      } else {
        result[i] = "";
      }
    }
    // If there are more headings than slides, append the extras to the last slide
    if (headings.length > numSlides) {
      for (let i = numSlides; i < headings.length; i++) {
        result[numSlides - 1] += "\n\n" + headings[i].trim();
      }
    }
    return result;
  }
  
  // 3. Fallback: split by paragraph blocks and distribute evenly
  const paragraphs = script.split(/\n\s*\n/).filter(p => p.trim() !== "");
  const result: string[] = Array(numSlides).fill("");
  const paragraphsPerSlide = Math.max(1, Math.ceil(paragraphs.length / numSlides));
  
  for (let i = 0; i < numSlides; i++) {
    const startIndex = i * paragraphsPerSlide;
    const endIndex = Math.min(paragraphs.length, startIndex + paragraphsPerSlide);
    if (startIndex < paragraphs.length) {
      result[i] = paragraphs.slice(startIndex, endIndex).join("\n\n").trim();
    }
  }
  
  return result;
}
