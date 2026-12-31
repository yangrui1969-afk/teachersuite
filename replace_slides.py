import os

code = """
import { LessonPlan } from '../types';

function parseStoryboard(text: string): { title: string; content: string; visual?: string; explanation?: string }[] {
  const slides: { title: string; content: string; visual?: string; explanation?: string }[] = [];
  const slideRegex = /(?:Slide\s*\d+:|### Slide\s*\d+:?|## Slide\s*\d+:?)(.*?)(?=(?:Slide\s*\d+:|### Slide\s*\d+:?|## Slide\s*\d+:?|$))/gs;
  
  let match;
  while ((match = slideRegex.exec(text)) !== null) {
    const slideContent = match[1].trim();
    const titleMatch = slideContent.match(/Title:\s*(.*?)(?:\n|$)/i);
    const title = titleMatch ? titleMatch[1].replace(/\\*\\*/g, '').trim() : 'Untitled Slide';

    // Improved parsing for different sections
    let contentStr = "";
    let visualStr = "";
    let explanationStr = "";

    // Find visual description
    const visualMatch = slideContent.match(/(?:Visual|Image):\s*(.*?)(?=\\n\\n|\\n\\[|\n[A-Z][a-z]+:|$)/is);
    if (visualMatch) visualStr = visualMatch[1].trim();

    // Find main text/content
    const textMatch = slideContent.match(/(?:Text|Content):\s*(.*?)(?=\\n\\n|\\n\\[|\n[A-Z][a-z]+:|$)/is);
    if (textMatch) contentStr = textMatch[1].trim();

    // Find explanation/notes
    const expMatch = slideContent.match(/(?:Notes|Explanation|Teacher Notes):\s*(.*?)(?=\\n\\n|\\n\\[|\n[A-Z][a-z]+:|$)/is);
    if (expMatch) explanationStr = expMatch[1].trim();

    // Fallback if parsing failed but we have some text
    if (!contentStr && !visualStr && !explanationStr) {
        contentStr = slideContent.replace(/Title:\s*(.*?)(?:\n|$)/i, '').trim();
    }

    slides.push({ 
        title, 
        content: contentStr || slideContent,
        visual: visualStr,
        explanation: explanationStr
    });
  }

  // Fallback for markdown headers if "Slide X:" format isn't used strictly
  if (slides.length === 0) {
    const headers = text.split(/(?=### )/);
    headers.forEach(h => {
      if (!h.trim()) return;
      const tMatch = h.match(/### (.*?)\n/);
      if (tMatch) {
        slides.push({
          title: tMatch[1].replace(/\\*\\*/g, '').trim(),
          content: h.replace(/### (.*?)\n/, '').trim()
        });
      }
    });
  }

  return slides;
}

function splitLessonScript(script: string, slideCount: number): string[] {
    if (!script) return [];
    
    // Attempt to split by major sections
    const sections = script.split(/(?=\\n## |\\n### |\\n\\*\\*)/);
    
    // If not enough sections, try paragraph breaks
    let segments = sections.filter(s => s.trim().length > 20);
    if (segments.length < slideCount) {
        segments = script.split(/\\n\\n+/).filter(s => s.trim().length > 20);
    }

    // Try to evenly distribute script segments to slide count
    const result: string[] = [];
    const segmentsPerSlide = Math.max(1, Math.ceil(segments.length / slideCount));
    
    for (let i = 0; i < slideCount; i++) {
        const slice = segments.slice(i * segmentsPerSlide, (i + 1) * segmentsPerSlide);
        result.push(slice.join('\\n\\n').trim());
    }
    
    return result;
}

export async function generateGoogleSlides(
  token: string,
  competency: string,
  medium: string,
  term: string,
  week: string,
  storyboardResult: string,
  scriptText: string,
  onProgress?: (phase: string, progress: number) => void,
  maxSlides?: number,
  additionalInstructions?: string
) {
  onProgress?.('init', 5);

  let storyboardSlides = parseStoryboard(storyboardResult);
  if (maxSlides && maxSlides > 0) {
    storyboardSlides = storyboardSlides.slice(0, maxSlides);
  }

  if (storyboardSlides.length === 0) {
    throw new Error("Could not parse storyboard into slides. Ensure the storyboard has 'Slide X: Title' headers.");
  }

  const createRes = await fetch("https://slides.googleapis.com/v1/presentations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      title: `Lesson: ${competency} (Generated)`
    })
  });

  if (!createRes.ok) {
    const errData = await createRes.json();
    console.error("Slides create error:", errData);
    throw new Error("Failed to create Google Slides presentation. Check permissions.");
  }

  const presentation = await createRes.json();
  const presentationId = presentation.presentationId;

  onProgress?.('create_slides', 25);

  const requests: any[] = [];
  
  // Title Slide Setup
  requests.push({
    createSlide: {
      objectId: "slide_title",
      slideLayoutReference: { predefinedLayout: "BLANK" }
    }
  });

  // Dark Theme Background for Title
  requests.push({
    updatePageProperties: {
      objectId: "slide_title",
      pageProperties: {
        pageBackgroundFill: {
          solidFill: { color: { rgbColor: { red: 0.04, green: 0.06, blue: 0.12 } } }
        }
      },
      fields: "pageBackgroundFill.solidFill.color"
    }
  });

  requests.push({
    createShape: {
      objectId: "title_text_title",
      shapeType: "TEXT_BOX",
      elementProperties: {
        pageObjectId: "slide_title",
        size: { height: { magnitude: 180, unit: "PT" }, width: { magnitude: 620, unit: "PT" } },
        transform: { scaleX: 1, scaleY: 1, translateX: 50, translateY: 100, unit: "PT" }
      }
    }
  });

  requests.push({
    createShape: {
      objectId: "title_text_subtitle",
      shapeType: "TEXT_BOX",
      elementProperties: {
        pageObjectId: "slide_title",
        size: { height: { magnitude: 80, unit: "PT" }, width: { magnitude: 620, unit: "PT" } },
        transform: { scaleX: 1, scaleY: 1, translateX: 50, translateY: 280, unit: "PT" }
      }
    }
  });

  // Create content slides
  storyboardSlides.forEach((s, idx) => {
    const slideId = `slide_storyboard_${idx}`;
    const titleBoxId = `title_box_${idx}`;
    const bodyBoxId = `body_box_${idx}`;

    requests.push({
      createSlide: {
        objectId: slideId,
        slideLayoutReference: { predefinedLayout: "BLANK" }
      }
    });

    // Content Slide Background
    requests.push({
      updatePageProperties: {
        objectId: slideId,
        pageProperties: {
          pageBackgroundFill: {
            solidFill: { color: { rgbColor: { red: 0.09, green: 0.12, blue: 0.18 } } }
          }
        },
        fields: "pageBackgroundFill.solidFill.color"
      }
    });

    // Title text box
    requests.push({
      createShape: {
        objectId: titleBoxId,
        shapeType: "TEXT_BOX",
        elementProperties: {
          pageObjectId: slideId,
          size: { height: { magnitude: 60, unit: "PT" }, width: { magnitude: 620, unit: "PT" } },
          transform: { scaleX: 1, scaleY: 1, translateX: 50, translateY: 30, unit: "PT" }
        }
      }
    });

    // Body text box (left side)
    requests.push({
      createShape: {
        objectId: bodyBoxId,
        shapeType: "TEXT_BOX",
        elementProperties: {
          pageObjectId: slideId,
          size: { height: { magnitude: 275, unit: "PT" }, width: { magnitude: 340, unit: "PT" } },
          transform: { scaleX: 1, scaleY: 1, translateX: 50, translateY: 100, unit: "PT" }
        }
      }
    });

    // Image Box (right side)
    // We add .jpg to ensure Google recognizes it as an image.
    const prompt = encodeURIComponent((s.visual || s.title || competency).substring(0, 200));
    const imgUrl = `https://image.pollinations.ai/prompt/${prompt}.jpg?width=400&height=300&nologo=true&seed=${Math.floor(Math.random()*10000)}`;
    
    requests.push({
      createImage: {
        objectId: `image_box_${idx}`,
        url: imgUrl,
        elementProperties: {
          pageObjectId: slideId,
          size: { height: { magnitude: 250, unit: "PT" }, width: { magnitude: 300, unit: "PT" } },
          transform: { scaleX: 1, scaleY: 1, translateX: 400, translateY: 100, unit: "PT" }
        }
      }
    });
  });

  // Additional instructions slide
  const hasAdditionalSlide = !!(additionalInstructions && additionalInstructions.trim());
  if (hasAdditionalSlide) {
    requests.push({
      createSlide: {
        objectId: "slide_additional_notes",
        slideLayoutReference: { predefinedLayout: "BLANK" }
      }
    });
    
    requests.push({
      updatePageProperties: {
        objectId: "slide_additional_notes",
        pageProperties: {
          pageBackgroundFill: {
            solidFill: { color: { rgbColor: { red: 0.09, green: 0.12, blue: 0.18 } } }
          }
        },
        fields: "pageBackgroundFill.solidFill.color"
      }
    });

    requests.push({
      createShape: {
        objectId: "title_additional_notes",
        shapeType: "TEXT_BOX",
        elementProperties: {
          pageObjectId: "slide_additional_notes",
          size: { height: { magnitude: 60, unit: "PT" }, width: { magnitude: 620, unit: "PT" } },
          transform: { scaleX: 1, scaleY: 1, translateX: 50, translateY: 30, unit: "PT" }
        }
      }
    });
    
    requests.push({
      createShape: {
        objectId: "body_additional_notes",
        shapeType: "TEXT_BOX",
        elementProperties: {
          pageObjectId: "slide_additional_notes",
          size: { height: { magnitude: 275, unit: "PT" }, width: { magnitude: 620, unit: "PT" } },
          transform: { scaleX: 1, scaleY: 1, translateX: 50, translateY: 100, unit: "PT" }
        }
      }
    });
  }

  // Delete default first slide
  const defaultFirstSlideId = presentation.slides?.[0]?.objectId;
  if (defaultFirstSlideId) {
    requests.push({ deleteObject: { objectId: defaultFirstSlideId } });
  }

  // Text Population
  requests.push({
    insertText: { objectId: "title_text_title", text: competency.toUpperCase() }
  });
  requests.push({
    updateTextStyle: {
      objectId: "title_text_title",
      style: {
        bold: true,
        fontSize: { magnitude: 42, unit: "PT" },
        fontFamily: "Montserrat",
        foregroundColor: { opaqueColor: { rgbColor: { red: 1, green: 1, blue: 1 } } }
      },
      textRange: { type: "ALL" },
      fields: "bold,fontSize,fontFamily,foregroundColor"
    }
  });
  requests.push({
    updateParagraphStyle: {
      objectId: "title_text_title",
      style: { alignment: "CENTER" },
      textRange: { type: "ALL" },
      fields: "alignment"
    }
  });

  requests.push({
    insertText: {
      objectId: "title_text_subtitle",
      text: `Medium: ${medium} | Term ${term} Week ${week}\\nGoogle AI Lesson Plan Studio`
    }
  });
  requests.push({
    updateTextStyle: {
      objectId: "title_text_subtitle",
      style: {
        fontSize: { magnitude: 18, unit: "PT" },
        fontFamily: "Open Sans",
        foregroundColor: { opaqueColor: { rgbColor: { red: 0.9, green: 0.7, blue: 0.2 } } }
      },
      textRange: { type: "ALL" },
      fields: "fontSize,fontFamily,foregroundColor"
    }
  });
  requests.push({
    updateParagraphStyle: {
      objectId: "title_text_subtitle",
      style: { alignment: "CENTER" },
      textRange: { type: "ALL" },
      fields: "alignment"
    }
  });

  storyboardSlides.forEach((s, idx) => {
    const titleBoxId = `title_box_${idx}`;
    const bodyBoxId = `body_box_${idx}`;
    
    requests.push({
      insertText: { objectId: titleBoxId, text: s.title }
    });
    requests.push({
      updateTextStyle: {
        objectId: titleBoxId,
        style: {
          bold: true,
          fontSize: { magnitude: 28, unit: "PT" },
          fontFamily: "Montserrat",
          foregroundColor: { opaqueColor: { rgbColor: { red: 1, green: 1, blue: 1 } } }
        },
        textRange: { type: "ALL" },
        fields: "bold,fontSize,fontFamily,foregroundColor"
      }
    });

    const cleanBody = (s.content || "")
      .replace(/\\*\\*/g, '')
      .replace(/\\*/g, '')
      .trim();

    requests.push({
      insertText: { objectId: bodyBoxId, text: cleanBody || "Key content..." }
    });
    requests.push({
      updateTextStyle: {
        objectId: bodyBoxId,
        style: {
          fontSize: { magnitude: 16, unit: "PT" },
          fontFamily: "Open Sans",
          foregroundColor: { opaqueColor: { rgbColor: { red: 0.9, green: 0.9, blue: 0.9 } } }
        },
        textRange: { type: "ALL" },
        fields: "fontSize,fontFamily,foregroundColor"
      }
    });
  });

  if (hasAdditionalSlide) {
    requests.push({
      insertText: { objectId: "title_additional_notes", text: "ADDITIONAL NOTES" }
    });
    requests.push({
      updateTextStyle: {
        objectId: "title_additional_notes",
        style: {
          bold: true,
          fontSize: { magnitude: 28, unit: "PT" },
          fontFamily: "Montserrat",
          foregroundColor: { opaqueColor: { rgbColor: { red: 1, green: 1, blue: 1 } } }
        },
        textRange: { type: "ALL" },
        fields: "bold,fontSize,fontFamily,foregroundColor"
      }
    });
    requests.push({
      insertText: { objectId: "body_additional_notes", text: additionalInstructions ? additionalInstructions.trim() : "" }
    });
    requests.push({
      updateTextStyle: {
        objectId: "body_additional_notes",
        style: {
          fontSize: { magnitude: 16, unit: "PT" },
          fontFamily: "Open Sans",
          foregroundColor: { opaqueColor: { rgbColor: { red: 0.9, green: 0.9, blue: 0.9 } } }
        },
        textRange: { type: "ALL" },
        fields: "fontSize,fontFamily,foregroundColor"
      }
    });
  }

  onProgress?.('populate', 55);
  const batchUpdateUrl = `https://slides.googleapis.com/v1/presentations/${presentationId}:batchUpdate`;
  const updateRes = await fetch(batchUpdateUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ requests })
  });

  if (!updateRes.ok) {
    const errText = await updateRes.text();
    console.error(errText);
    throw new Error(`Failed to populate Google Slides content`);
  }

  // 4. Fetch the updated presentation details to obtain notes page body element IDs
  onProgress?.('speaker_notes', 75);
  const getRes = await fetch(`https://slides.googleapis.com/v1/presentations/${presentationId}`, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!getRes.ok) {
    throw new Error("Failed to retrieve notes page IDs for slide notes insertion.");
  }

  const updatedPres = await getRes.json();
  const notesRequests: any[] = [];
  const scriptSegments = splitLessonScript(scriptText || "", storyboardSlides.length);
  
  updatedPres.slides.forEach((slide: any, idx: number) => {
    const notesPage = slide.slideProperties?.notesPage;
    if (notesPage) {
      const notesBodyElement = notesPage.pageElements?.find(
        (el: any) => el.placeholder && el.placeholder.type === 'BODY'
      );
      if (notesBodyElement) {
        const notesBoxId = notesBodyElement.objectId;
        let notesText = "";
        
        if (idx === 0) {
          notesText = `Title: ${competency}\\nMedium: ${medium}\\nTerm ${term} Week ${week}\\n\\nGenerated via Google AI Lesson Plan Studio.`;
        } else if (slide.objectId === "slide_additional_notes") {
          notesText = `Custom instructions applied:\\n\\n${additionalInstructions}`;
        } else {
          const sIdx = idx - 1;
          const s = storyboardSlides[sIdx];
          const scriptSec = scriptSegments[sIdx];
          if (s && s.explanation) {
            notesText += `[TEACHER'S EXPLANATION]\\n${s.explanation}\\n\\n`;
          }
          if (scriptSec) {
            notesText += `[LESSON SCRIPT SECTION]\\n${scriptSec}\\n`;
          }
        }
        
        if (notesText.trim()) {
          notesRequests.push({
            insertText: { objectId: notesBoxId, text: notesText }
          });
        }
      }
    }
  });

  if (notesRequests.length > 0) {
    await fetch(`https://slides.googleapis.com/v1/presentations/${presentationId}:batchUpdate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ requests: notesRequests })
    });
  }

  onProgress?.('finalizing', 100);
  return {
    presentationId,
    url: `https://docs.google.com/presentation/d/${presentationId}/edit`
  };
}
"""

with open('src/utils/googleSlides.ts', 'w') as f:
    f.write(code)
