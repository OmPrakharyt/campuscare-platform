import type {
  AIAnalysisResult,
  SensitivityLevel,
  SupportCategory,
  SupportedLanguage,
  UrgencyLevel,
} from "@/types/domain";

interface RulePattern {
  category: SupportCategory;
  subcategory: string;
  departmentName: string;
  action: string;
  keywords: RegExp[];
  weight: number;
  baseUrgency: UrgencyLevel;
}

const CRITICAL_SAFETY_PATTERNS: RegExp[] = [
  /\b(kill\s+myself|end\s+my\s+life|suicide|suicidal|self[-\s]?harm|hurt\s+myself|want\s+to\s+die)\b/i,
  /\b(immediate\s+danger|threatening\s+me|weapon|knife|attack(ing|ed)?\s+me|unsafe\s+right\s+now|stalking\s+outside|locked\s+in)\b/i,
  /\b(ragging\s+tonight|seniors\s+forcing|physical\s+assault|sexual\s+assault|molest|beaten\s+up)\b/i,
  /(आत्महत्या|मरना\s+चाहता|खुद\s+को\s+नुकसान|खतरे\s+में\s+हूँ)/i,
  /(ଆତ୍ମହତ୍ୟା|ମରିବାକୁ\s+ଇଚ୍ଛା|ବିପଦରେ\s+ଅଛି|ରାଗିଂ)/i,
];

const HIGH_URGENCY_PATTERNS: RegExp[] = [
  /\b(urgent|urgently|emergency|tonight|tomorrow\s+morning|deadline\s+today|cannot\s+pay|evict|panic\s+attack|harass|bully|ragging|discrimination|threat|fever|hospital|accessible\s+exam)\b/i,
  /(तुरंत|अर्जेंट|कल\s+अंतिम\s+तारीख|रैगिंग|परेशान\s+कर\s+रहे)/i,
  /(ଜରୁରୀ|ତୁରନ୍ତ|ଅସୁବିଧା|ନିର୍ଯାତନା)/i,
];

const CATEGORY_RULES: RulePattern[] = [
  // Harassment and Safety (highest priority when detected)
  {
    category: "Harassment and Safety",
    subcategory: "Ragging & Physical Safety",
    departmentName: "Safeguarding & Anti-Ragging Cell",
    action: "Connect immediately with a Certified Safeguarding Officer",
    keywords: [
      /\b(ragging|seniors?\s+(forcing|intimidat|threat|bully)|anti[-\s]?ragging)\b/i,
      /\b(unsafe|physical\s+threat|threaten(ing|ed)?|weapon|knife|attack(ing|ed)?|stalking|assault|immediate\s+danger)\b/i,
      /(रैगिंग|धमकी|असुरक्षित)/i,
      /(ରାଗିଂ|ଧମକ|ଅସୁରକ୍ଷିତ)/i,
    ],
    weight: 4.5,
    baseUrgency: "High",
  },
  {
    category: "Harassment and Safety",
    subcategory: "Bullying, Harassment & Discrimination",
    departmentName: "Safeguarding & Anti-Ragging Cell",
    action: "Route confidentially to the Safeguarding & Anti-Ragging Cell",
    keywords: [
      /\b(bully|bullying|bullied|harass|harassing|harassment|discriminat|derogatory|abuse|abusive|hostile\s+behavior|misbehave)\b/i,
      /(उत्पीड़न|भेदभाव|तंग\s+करना|बुली)/i,
      /(ନିର୍ଯାତନା|ଭେଦଭାବ|ହଇରାଣ)/i,
    ],
    weight: 4.2,
    baseUrgency: "High",
  },

  // Mental Wellbeing
  {
    category: "Mental Wellbeing",
    subcategory: "Counseling & Emotional Wellbeing",
    departmentName: "Student Wellbeing & Counseling Center",
    action: "Connect confidentially with a licensed campus counselor",
    keywords: [
      /\b(counselor|counselling|counseling|mental\s+health|wellbeing|well[-\s]?being|depress|anxious|anxiety|panic|hopeless|overwhelmed|lonely|isolated|isolation|crying|exhausted|burnout|stress(ed)?\s+(out|and|cant|cannot)|not\s+okay|sleeping\s+well)\b/i,
      /(अकेलापन|तनाव|चिंता|डिप्रेशन|काउंसलर|मन\s+अशांत|रोने|परेशान\s+हूँ\s+मानसिक)/i,
      /(ଏକୁଟିଆ|ମାନସିକ\s+ଚାପ|କାଉନସେଲର|ଚିନ୍ତିତ|ଅବସାଦ)/i,
    ],
    weight: 3.4,
    baseUrgency: "Medium",
  },

  // Health and Accessibility
  {
    category: "Health and Accessibility",
    subcategory: "Accessibility & Disability Support",
    departmentName: "Campus Health & Accessibility Services",
    action: "Connect with the Accessibility Support Team for accommodations",
    keywords: [
      /\b(disabilit|accessible|accessibility|wheelchair|ramp|braille|screen[-\s]?reader|low\s+vision|hearing\s+impair|scribe|extra\s+time\s+for\s+exam|assistive|learning\s+material\s+due\s+to)\b/i,
      /(दिव्यांग|व्हीलचेयर|सुलभ|ब्रेल)/i,
      /(ଦିବ୍ୟାଙ୍ଗ|ହ୍ୱିଲଚେୟାର|ସୁଗମ)/i,
    ],
    weight: 3.6,
    baseUrgency: "Medium",
  },
  {
    category: "Health and Accessibility",
    subcategory: "Campus Health Services & Medical Support",
    departmentName: "Campus Health & Accessibility Services",
    action: "Connect with Campus Health Services and medical coordination",
    keywords: [
      /\b(health\s+service|health[-\s]?related|clinic|infirmary|doctor|medical\s+(help|leave|accommodation|support|certificate)|surgery|recovering|fever|migraine|sick|injury|illness|hospital)\b/i,
      /\b(health[-\s]?related\s+accommodation|lab\s+accommodation)\b/i,
      /(बीमार|बुखार|डॉक्टर|स्वास्थ्य|अस्पताल)/i,
      /(ଜ୍ୱର|ଡାକ୍ତର|ସ୍ୱାସ୍ଥ୍ୟ|ଅସୁସ୍ଥ)/i,
    ],
    weight: 3.4,
    baseUrgency: "Medium",
  },

  // Financial Assistance
  {
    category: "Financial Assistance",
    subcategory: "Scholarships & Tuition Support",
    departmentName: "Financial Assistance & Scholarships",
    action: "Connect with Financial Assistance for fee plans or scholarships",
    keywords: [
      /\b(scholarship|tuition|fee|fees|financial\s+(difficult|help|emergency|aid|crisis)|installment|education\s+loan|student\s+loan|stipend|waiver|cannot\s+pay|unable\s+to\s+pay|money\s+problem|afford)\b/i,
      /(छात्रवृत्ति|स्कॉलरशिप|फीस|पैसे\s+की\s+कमी|आर्थिक|शुल्क)/i,
      /(ଛାତ୍ରବୃତ୍ତି|ଫିସ୍|ଆର୍ଥିକ|ଟଙ୍କା)/i,
    ],
    weight: 3.3,
    baseUrgency: "Medium",
  },

  // Attendance and Examination
  {
    category: "Attendance and Examination",
    subcategory: "Attendance & Exam Administration",
    departmentName: "Attendance & Examination Office",
    action: "Coordinate with the Examination & Attendance Office",
    keywords: [
      /\b(attendance\s+(shortage|low|fell|condonation|percent|%)|exam(ination)?\s+(registration|form|hall\s+ticket|schedule|clash|re[-\s]?eval)|detained|debarred|admit\s+card)\b/i,
      /(उपस्थिति|अटेंडेंस|परीक्षा\s+फॉर्म|एडमिट\s+कार्ड)/i,
      /(ଉପସ୍ଥାନ|ପରୀକ୍ଷା\s+ଫର୍ମ|ଆଡମିଟ\s+କାର୍ଡ)/i,
    ],
    weight: 3.1,
    baseUrgency: "Medium",
  },

  // Academic Support
  {
    category: "Academic Support",
    subcategory: "Subject Difficulty & Mentoring",
    departmentName: "Academic Mentoring Cell",
    action: "Connect with an academic mentor for subject & study support",
    keywords: [
      /\b(math(ematics)?|calculus|physics|coding|programming|subject|coursework|syllabus|assignment|homework|lab\s+work|grades?|failing|struggling\s+(to\s+understand|with\s+class)|lecture|tutor|academic\s+(pressure|help|mentor)|exam\s+prep(aration)?|worried\s+about\s+my\s+exam)\b/i,
      /(गणित|पढ़ाई|असाइनमेंट|विषय\s+समझ|परीक्षा\s+की\s+तैयारी)/i,
      /(ଗଣିତ|ପାଠପଢ଼ା|ବିଷୟ\s+ବୁଝିବା|ପରୀକ୍ଷା)/i,
    ],
    weight: 2.8,
    baseUrgency: "Medium",
  },

  // Career and Placement
  {
    category: "Career and Placement",
    subcategory: "Placements, Internships & Career Guidance",
    departmentName: "Career Development & Placement Cell",
    action: "Schedule guidance with the Career Development & Placement Cell",
    keywords: [
      /\b(career|placement|internship|resume|cv|interview|job|campus\s+recruit|higher\s+studies|portfolio|linkedin)\b/i,
      /(प्लेसमेंट|इंटर्नशिप|करियर|नौकरी|रिज्यूमे)/i,
      /(କ୍ୟାରିଅର|ପ୍ଲେସମେଣ୍ଟ|ଇଣ୍ଟର୍ନସିପ୍|ଚାକିରି)/i,
    ],
    weight: 3.1,
    baseUrgency: "Low",
  },

  // Hostel and Accommodation
  {
    category: "Hostel and Accommodation",
    subcategory: "Hostel Facilities & Roommate Mediation",
    departmentName: "Hostel & Residential Life",
    action: "Route to Hostel & Residential Life Coordinators",
    keywords: [
      /\b(hostel|dorm|dormitory|roommate|room\s+(maintenance|allotment|transfer|leak|fan|water|ac)|mess\s+food|warden|accommodation\s+(problem|issue|transfer|allotment)|housing)\b/i,
      /(हॉस्टल|कमरा|रूममेट|वार्डन|मेस)/i,
      /(ହଷ୍ଟେଲ|ରୁମ୍|ରୁମମେଟ୍|ୱାର୍ଡେନ)/i,
    ],
    weight: 3.1,
    baseUrgency: "Medium",
  },

  // Administrative Assistance
  {
    category: "Administrative Assistance",
    subcategory: "Records, Certificates & Documentation",
    departmentName: "Student Records & Administration",
    action: "Process through Student Records & Administration Desk",
    keywords: [
      /\b(bonafide(\s+certificate)?|certificate|transcript|id\s+card|student\s+record|misspelled|name\s+correction|surname\s+spelling|marksheet|noc|transfer\s+certificate|registrar)\b/i,
      /(बोनाफाइड|सर्टिफिकेट|मार्कशीट|दस्तावेज़|नाम\s+सुधार)/i,
      /(ବୋନାଫାଇଡ|ସାର୍ଟିଫିକେଟ|ମାର୍କସିଟ|ପ୍ରମାଣପତ୍ର)/i,
    ],
    weight: 3.5,
    baseUrgency: "Low",
  },

  // Technical Support
  {
    category: "Technical Support",
    subcategory: "Portal, LMS & Campus IT",
    departmentName: "Campus IT & Digital Learning Desk",
    action: "Route to Campus IT & Digital Learning Desk",
    keywords: [
      /\b(login|password|portal\s+(login|error|issue|problem|down|access)|lms|moodle|canvas|wifi|wi-fi|internet|email\s+sync|mfa|2fa|two[-\s]?factor|software\s+license|account\s+locked|invalid\s+credentials)\b/i,
      /(लॉगिन|पासवर्ड|पोर्टल|वाई-फाई|वाईफाई|तकनीकी)/i,
      /(ଲଗଇନ୍|ପାସୱାର୍ଡ|ପୋର୍ଟାଲ|ୱାଇଫାଇ)/i,
    ],
    weight: 3.2,
    baseUrgency: "Medium",
  },

  // Social and Personal Support
  {
    category: "Social and Personal Support",
    subcategory: "Campus Adjustment & Peer Support",
    departmentName: "Peer Support & Student Transition",
    action: "Connect with Peer Support & Student Transition Mentors",
    keywords: [
      /\b(adjust(ing)?\s+to\s+college|make\s+friends|homesick|peer\s+support|peer\s+mentor|club|social\s+(circle|life)|new\s+to\s+campus|fitting\s+in|family\s+problem)\b/i,
      /(दोस्त|कॉलेज\s+के\s+माहौल|घर\s+की\s+याद)/i,
      /(ସାଙ୍ଗ|ନୂଆ\s+ପରିବେଶ|ଘର\s+କଥା)/i,
    ],
    weight: 2.7,
    baseUrgency: "Low",
  },
];

export function detectLanguage(text: string): SupportedLanguage {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasOdia = /[\u0B00-\u0B7F]/.test(text);
  const hasLatin = /[A-Za-z]{3,}/.test(text);

  if ((hasDevanagari || hasOdia) && hasLatin) {
    // Check if there are multiple meaningful Latin words beyond just acronyms
    const latinWords = text.match(/[A-Za-z]{3,}/g) ?? [];
    if (latinWords.length >= 2) return "mixed";
  }
  if (hasDevanagari) return "hi";
  if (hasOdia) return "or";
  return "en";
}

function isVagueOrAmbiguous(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  const words = normalized.split(/\s+/).filter(Boolean);
  const genericPhrases = [
    /^(i\s+need\s+(some\s+)?help\.?)$/i,
    /^(help\s+me\.?)$/i,
    /^(i\s+am\s+having\s+a\s+(hard|difficult|tough)\s+time\.?)$/i,
    /^(i\s+(don'?t|do\s+not)\s+know\s+(whom|who)\s+to\s+contact\.?)$/i,
    /^(can\s+someone\s+talk\s+to\s+me\??)$/i,
    /^(not\s+sure\s+what\s+to\s+do\.?)$/i,
    /^(मुझे\s+मदद\s+चाहिए|कुछ\s+समझ\s+नहीं\s+आ\s+रहा)\.?$/i,
    /^(ମୋତେ\s+ସାହାଯ୍ୟ\s+ଦରକାର)\.?$/i,
  ];
  if (genericPhrases.some((rx) => rx.test(normalized))) return true;
  if (words.length <= 4 && !CATEGORY_RULES.some((r) => r.keywords.some((k) => k.test(text)))) {
    return true;
  }
  return false;
}

export function classifyConcernDeterministic(
  rawDescription: string,
  preferredLanguage: SupportedLanguage = "en"
): AIAnalysisResult {
  const text = rawDescription.trim();
  const detectedLang = detectLanguage(text);

  const isCritical = CRITICAL_SAFETY_PATTERNS.some((rx) => rx.test(text));
  const isHighKeyword = HIGH_URGENCY_PATTERNS.some((rx) => rx.test(text));

  // Score every category
  const scores = new Map<
    SupportCategory,
    { score: number; rule: RulePattern; matched: string[] }
  >();

  for (const rule of CATEGORY_RULES) {
    const matched: string[] = [];
    let hits = 0;
    for (const rx of rule.keywords) {
      const m = text.match(rx);
      if (m) {
        hits += 1;
        matched.push(m[0]);
      }
    }
    if (hits > 0) {
      const score = rule.weight + (hits - 1) * 0.9;
      const existing = scores.get(rule.category);
      if (!existing || score > existing.score) {
        scores.set(rule.category, {
          score,
          rule,
          matched: existing ? [...existing.matched, ...matched] : matched,
        });
      } else {
        existing.score += hits * 0.5;
        existing.matched.push(...matched);
      }
    }
  }

  const ranked = Array.from(scores.values()).sort((a, b) => b.score - a.score);

  // Ambiguous / unclassified handling
  if (ranked.length === 0 || isVagueOrAmbiguous(text)) {
    const urgency: UrgencyLevel = isCritical
      ? "Critical"
      : isHighKeyword
        ? "High"
        : "Medium";

    const clarificationQuestion =
      preferredLanguage === "hi"
        ? "हम आपकी सही मदद करना चाहते हैं। क्या आप थोड़ा बता सकते हैं कि यह बात पढ़ाई, फीस, स्वास्थ्य, हॉस्टल या व्यक्तिगत सहायता से जुड़ी है?"
        : preferredLanguage === "or"
          ? "ଆପଣଙ୍କୁ ସଠିକ୍ ସହାୟତା ଦେବା ପାଇଁ, ଦୟାକରି ଟିକେ ଜଣାନ୍ତୁ ଏହା ପାଠପଢ଼ା, ଆର୍ଥିକ, ହଷ୍ଟେଲ, ସ୍ୱାସ୍ଥ୍ୟ ନା ବ୍ୟକ୍ତିଗତ ବିଷୟ ସହ ଜଡ଼ିତ?"
          : "We want to connect you with the best person right away. Could you share a little more about whether this relates to classes, finances, wellbeing, hostel, or something else?";

    return {
      category: isCritical ? "Mental Wellbeing" : "Other / Unclassified",
      subcategory: isCritical ? "Immediate Crisis Support" : "General Triage & Clarification",
      urgency,
      suggested_department: isCritical
        ? "Student Wellbeing & Counseling Center"
        : "General Support Triage Desk",
      suggested_action: isCritical
        ? "Display emergency contacts and route immediately to authorized counselor"
        : "Route to Designated General Triage Officer for warm human review",
      reason: isCritical
        ? "Detected urgent distress phrasing requiring immediate human and emergency support."
        : "Your message is brief or open-ended, so a human triage coordinator will review it carefully rather than guessing.",
      confidence: isCritical ? 0.85 : 0.42,
      requires_human_review: true,
      clarification_needed: !isCritical,
      clarification_question: isCritical ? null : clarificationQuestion,
      detected_language: detectedLang,
      translated_summary:
        detectedLang === "en"
          ? null
          : `[Auto-summary of ${detectedLang.toUpperCase()} input] Student requested general guidance / support.`,
      sensitivity_level: isCritical ? "critical" : "standard",
      matched_signals: isCritical ? ["critical_crisis_phrase"] : ["ambiguous_open_ended"],
      provider: "deterministic-fallback",
      model: "campuscare-triage-v1",
    };
  }

  // Safeguarding always takes precedence if Harassment and Safety matched alongside another (e.g. Hostel + Harassment)
  const safeguardingMatch = ranked.find((r) => r.rule.category === "Harassment and Safety");
  const primary = safeguardingMatch ?? ranked[0];
  const secondary = ranked.find((r) => r.rule.category !== primary.rule.category);
  const isMixed = Boolean(secondary && secondary.score >= 2.7);

  let urgency: UrgencyLevel = primary.rule.baseUrgency;
  if (isCritical) {
    urgency = "Critical";
  } else if (isHighKeyword && urgency !== "Critical") {
    urgency = "High";
  } else if (isMixed && urgency === "Low") {
    urgency = "Medium";
  }

  const sensitivity_level: SensitivityLevel =
    primary.rule.category === "Harassment and Safety"
      ? urgency === "Critical"
        ? "critical"
        : "safeguarding"
      : urgency === "Critical"
        ? "critical"
        : primary.rule.category === "Mental Wellbeing" ||
            primary.rule.category === "Health and Accessibility"
          ? "sensitive"
          : "standard";

  const rawConfidence = Math.min(0.95, 0.68 + primary.score * 0.055);
  const confidence = isMixed ? Math.min(rawConfidence, 0.78) : Number(rawConfidence.toFixed(2));

  const requires_human_review =
    sensitivity_level !== "standard" ||
    urgency === "Critical" ||
    confidence < 0.75 ||
    isMixed;

  const reasonParts = [
    `Identified ${primary.rule.category} (${primary.rule.subcategory}) based on: ${primary.matched.slice(0, 3).join(", ")}.`,
  ];
  if (isMixed && secondary) {
    reasonParts.push(
      `Also noted secondary theme (${secondary.rule.category}); flagged for human coordination so both needs are addressed.`
    );
  }

  const translated_summary =
    detectedLang === "en"
      ? null
      : `[Translated Summary (${detectedLang.toUpperCase()})] Student described ${primary.rule.subcategory.toLowerCase()} (${primary.rule.category}). Original text preserved.`;

  return {
    category: primary.rule.category,
    subcategory: primary.rule.subcategory,
    urgency,
    suggested_department: primary.rule.departmentName,
    suggested_action: primary.rule.action,
    reason: reasonParts.join(" "),
    confidence,
    requires_human_review,
    clarification_needed: false,
    clarification_question: null,
    detected_language: detectedLang,
    translated_summary,
    sensitivity_level,
    matched_signals: primary.matched.slice(0, 5),
    provider: "deterministic-fallback",
    model: "campuscare-triage-v1",
  };
}
