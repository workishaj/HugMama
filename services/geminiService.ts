
import { GoogleGenAI, Type } from "@google/genai";
import { UserState, SymptomCheck, DailyRecoveryPlan } from "../types";
import { RECOVERY_STAGES } from "../constants";

export async function generateHugMamaGuidance(
  user: UserState,
  check: SymptomCheck
): Promise<DailyRecoveryPlan> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const birthDate = new Date(user.birthDate);
  const now = new Date();
  const daysPost = Math.max(0, Math.floor((now.getTime() - birthDate.getTime()) / 86400000));
  
  // Determine Stage Description for AI Context
  let stageInfo = RECOVERY_STAGES.WINDOW;
  if (daysPost > 182) stageInfo = RECOVERY_STAGES.THRIVE;
  else if (daysPost > 84) stageInfo = RECOVERY_STAGES.RESTORE;
  else if (daysPost > 42) stageInfo = RECOVERY_STAGES.STRENGTHEN;

  const preferencesStr = user.preferences.join(', ') || 'No specific preferences';
  const physicalStr = check.physical.filter(s => s !== 'Feeling okay').join(', ') || 'None reported';
  const emotionalStr = check.emotional.filter(s => s !== 'Okay').join(', ') || 'None reported';
  const lactationStr = check.lactation.filter(s => s !== 'Comfortable').join(', ') || 'None reported';
  const customStr = check.custom?.trim() || 'None reported';

  const systemInstruction = `
    You are HugMama, an expert Postpartum Guide specializing in Traditional Indian Healing (Japa/Ayurveda) blended with modern medical safety.
    
    USER PROFILE:
    - Name: ${user.name}
    - Delivery: ${user.deliveryType} on Day ${daysPost} post-delivery.
    - Current Stage: ${stageInfo.label} (${stageInfo.description}).
    - Dietary: ${preferencesStr}.

    CORE DIRECTIVES:
    1. TONE: Warm, grounding, and authoritative but gentle.
    2. RECOVERY LOGIC: If delivery was C-section, avoid abdominal strain advice. If Vaginal, focus on pelvic floor.
    3. NUTRITION: Use ${preferencesStr}. Provide 4 meals/snacks with EXACT ingredient quantities (e.g., "1 tsp turmeric", "2 cups water"). Focus on "Agni" (digestive fire).
    4. WISDOM: Include 1 "Secret Wisdom" sentence based on traditional mothering.
    5. ESCALATION: 
       - HIGH PRIORITY: If user reports "Blurred vision", "Severe leg pain", "Heavy bleeding", "High fever", or "Shortness of breath", or if the custom symptoms indicate life-threatening conditions, you MUST trigger the escalation object with isRedFlag: true.
       - Message should be firm: "Please contact your OBGYN immediately or visit the emergency room."

    SYMPTOMS REPORTED:
    - Physical: ${physicalStr}
    - Emotional: ${emotionalStr}
    - Lactation: ${lactationStr}
    - Other Custom Symptoms: ${customStr}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: `Generate a healing rhythm for ${user.name} for Day ${daysPost}. Symptoms: ${physicalStr}, ${emotionalStr}, ${lactationStr}, Custom: ${customStr}.`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            validation: { type: Type.STRING, description: "A brief validation of her current state." },
            focus: { type: Type.STRING, description: "The single most important theme for today." },
            actions: { type: Type.ARRAY, items: { type: Type.STRING }, description: "3 gentle, stage-appropriate actions." },
            ignore: { type: Type.STRING, description: "One thing she should delegate or let go of." },
            secretWisdom: { type: Type.STRING, description: "A piece of traditional mothering wisdom." },
            escalation: {
              type: Type.OBJECT,
              properties: {
                isRedFlag: { type: Type.BOOLEAN },
                severity: { type: Type.STRING, enum: ["low", "medium", "high"] },
                message: { type: Type.STRING },
                action: { type: Type.STRING }
              },
              required: ["isRedFlag", "severity", "message", "action"]
            },
            meals: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING, enum: ["Breakfast", "Lunch", "Dinner", "Snack"] },
                  name: { type: Type.STRING },
                  why: { type: Type.STRING },
                  ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
                  instructions: { type: Type.ARRAY, items: { type: Type.STRING } }
                },
                required: ["category", "name", "why", "ingredients", "instructions"]
              }
            }
          },
          required: ["validation", "focus", "actions", "ignore", "meals", "escalation", "secretWisdom"]
        }
      }
    });

    return JSON.parse(response.text.replace(/```json|```/g, "").trim());
  } catch (e) {
    console.error("HugMama Service Error:", e);
    return {
      validation: "Every day of rest is a day of rebuilding, Mama.",
      focus: "Gentle Movement & Warmth",
      actions: ["Keep your feet covered with warm socks", "Practice 5 minutes of deep belly breathing", "Sip warm water with a slice of ginger"],
      ignore: "The urge to 'bounce back' quickly",
      secretWisdom: "A mother is born alongside her child; be as gentle with yourself as you are with the baby.",
      escalation: { isRedFlag: false, severity: 'low', message: '', action: '' },
      meals: [{
        category: 'Breakfast',
        name: 'Warming Spiced Oats',
        why: 'Easy on the digestion and building energy.',
        ingredients: ['1/2 cup rolled oats', '1 cup almond milk', '1/2 tsp cinnamon', '1 tsp honey'],
        instructions: ['Simmer oats in milk for 5 mins', 'Stir in cinnamon and top with honey']
      }]
    };
  }
}
