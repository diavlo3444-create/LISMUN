import { QUESTIONS_BY_TRACK, isNAValue, isValidHttpUrl } from './intake';
import type { ApplicationTrack, ConferenceApplication } from './types';

export type ExperienceCategoryKey =
  | 'mun'
  | 'leadership'
  | 'department'
  | 'similarActivities'
  | 'supportingEvidence';

export interface ExperienceCategoryScore {
  key: ExperienceCategoryKey;
  label: string;
  score: number;
  maxScore: number;
  matchedEvidence: string[];
}

export interface ExperienceScoreBreakdown {
  mun: ExperienceCategoryScore;
  leadership: ExperienceCategoryScore;
  department: ExperienceCategoryScore;
  similarActivities: ExperienceCategoryScore;
  supportingEvidence: ExperienceCategoryScore;
}

export interface ExperienceSourceField {
  label: string;
  value: string;
  kind: 'primary' | 'secondary' | 'portfolio' | 'attachment';
}

export interface RankedApplicantResult {
  application: ConferenceApplication;
  rank: number;
  totalScore: number;
  coreScore: number;
  insufficientInfo: boolean;
  experienceTier: 'strong' | 'moderate' | 'limited' | 'insufficient';
  experienceSummary: string;
  achievements: string[];
  rankingReasons: string[];
  breakdown: ExperienceScoreBreakdown;
  sourceFields: ExperienceSourceField[];
}

interface SignalRule {
  id: string;
  label: string;
  points: number;
  pattern: RegExp;
  isAchievement?: boolean;
}

const MAX_SCORES: Record<ExperienceCategoryKey, number> = {
  mun: 30,
  leadership: 25,
  department: 25,
  similarActivities: 12,
  supportingEvidence: 8,
};

// Keys explicitly excluded because they are medical, availability, device yes/no, or pure hypotheticals.
const CONFIDENTIAL_MEDICAL_KEYS = new Set<string>();
for (const list of Object.values(QUESTIONS_BY_TRACK)) {
  for (const q of list) {
    if (q.confidentialMedical) {
      CONFIDENTIAL_MEDICAL_KEYS.add(q.id);
    }
  }
}
CONFIDENTIAL_MEDICAL_KEYS.add('security_allergies_has');
CONFIDENTIAL_MEDICAL_KEYS.add('security_allergies_details');

const EXCLUDED_ANSWER_KEYS = new Set<string>([
  ...CONFIDENTIAL_MEDICAL_KEYS,
  'volunteer_pressure_handling',
  'volunteer_active_argument',
  'volunteer_conflict_disrespect',
  'volunteer_medical_emergency',
  'volunteer_conflict',
  'volunteer_emergency',
  'volunteer_professionalism',
  'security_high_pressure',
  'security_unsafe_report',
  'security_negligent_teammate',
  'security_emergency',
  'security_bullying',
  'security_teamwork',
  'security_additional_info_has',
  'press_fact_checking',
  'press_availability',
  'media_upload_device',
  'media_attend_conference',
  'media_attend_orientation',
  'committee_preferences',
]);

const PRIMARY_ANSWER_LABELS: Record<string, string> = {
  press_editorial_experience: 'Editorial & Newsroom Formats',
  media_equipment: 'Media Equipment',
  volunteer_qualifications: 'Volunteer Qualifications & Experience',
  volunteer_skills: 'Special Skills & Strengths',
  media_storytelling: 'Visual Storytelling Experience',
  media_editorial: 'Editorial Experience',
  media_anything_else: 'Additional Media Notes',
  security_additional_info_details: 'Additional Security Notes',
};

const SECONDARY_ANSWER_LABELS: Record<string, string> = {
  media_why_you: 'Why Choose You (Media)',
  media_why_team: 'Motivation (Media)',
  press_why_join: 'Motivation (Press)',
  security_why_team: 'Motivation (Security)',
  security_why_join: 'Motivation (Security)',
  security_difference: 'Distinguishing Strengths (Security)',
  security_motivation: 'Motivation & Commitment',
  volunteer_why_lismun: 'Motivation (Volunteers)',
};

const MEDICAL_KEY_PATTERN = /medical|allerg|medication|health|excuse|diagnosis|illness|asthma|insulin|epipen/i;

const EXPERIENCE_KEY_PATTERN = /experience|background|previous|role|leadership|achievement|award|portfolio|club|activity|history|qualification|certif|equipment|skill/i;

const PURE_NEGATION_EXACT_PATTERN = /^(?:none|n\/?a|nil|no|nothing|nope|zero|0|-+|—+|\.+|not\s+applicable|no\s+experience|no\s+previous\s+experience|no\s+mun\s+experience|no\s+prior\s+experience|i\s+have\s+no\s+experience|i\s+have\s+no\s+previous\s+experience|first\s+time(?:\s+applying|\s+doing\s+mun|\s+ever)?|my\s+first\s+(?:mun|time|conference)|never\s+(?:done|attended|participated)(?:\s+in)?(?:\s+a|\s+an|\s+any)?\s*(?:mun|conference|event)?|this\s+(?:is|will\s+be)\s+my\s+first(?:\s+mun|\s+conference|\s+time)?)$/i;

const NEGATION_PREFIX_PATTERN = /\b(?:no|not|never|none|zero|without|haven't|have\s+not|hasn't|has\s+not|didn't|did\s+not|lack|lacking|first\s+time|will\s+be\s+my\s+first|is\s+my\s+first|hope\s+to\s+be|want\s+to\s+be|would\s+love\s+to\s+be|aspire\s+to\s+be|dream\s+of\s+being|wish\s+to\s+be|looking\s+to\s+become|excited\s+to\s+become|eager\s+to\s+learn|never\s+had|never\s+been)\b/i;

const MUN_RULES: SignalRule[] = [
  { id: 'mun_explicit', label: 'MUN Participation', points: 10, pattern: /\b(?:muns?|model\s+(?:united\s+nations|un)|lismun)\b/i },
  { id: 'mun_conference', label: 'Conference Experience', points: 5, pattern: /\b(?:conferences?|summits?|sessions?)\b/i },
  { id: 'mun_delegate', label: 'Delegate Role', points: 5, pattern: /\b(?:delegates?|delegation)\b/i, isAchievement: true },
  { id: 'mun_chair_dais', label: 'Chair / Dais Experience', points: 10, pattern: /\b(?:chairs?|co-?chairs?|vice\s+chairs?|deputy\s+chairs?|dais|dias|moderator)\b/i, isAchievement: true },
  { id: 'mun_secretariat', label: 'Secretariat / USG Role', points: 12, pattern: /\b(?:secretariat|secretary[\s-]+general|sec[\s-]*gen|dsg|usg|under[\s-]+secretary[\s-]+general)\b/i, isAchievement: true },
  { id: 'mun_eb_staff', label: 'MUN Staff / Executive Board', points: 7, pattern: /\b(?:executive\s+board|\beb\b|organizing\s+committee|\boc\b|press\s+corps|admin\s+team|pages?)\b/i, isAchievement: true },
  { id: 'mun_awards', label: 'MUN Awards & Honors', points: 10, pattern: /\b(?:best\s+delegate|outstanding\s+delegate|honou?rable\s+mention|verbal\s+commendation|best\s+position\s+paper|best\s+speaker|diplomacy\s+award|won\s+(?:an?\s+)?award|award[\s-]?winning)\b/i, isAchievement: true },
  { id: 'mun_committees', label: 'Committee Work', points: 4, pattern: /\b(?:unsc|unhrc|unga|disec|ecosoc|who|nato|unesco|unicef|unwomen|icj|crisis\s+committee|arab\s+league|security\s+council|human\s+rights\s+council|general\s+assembly|committees?)\b/i },
  { id: 'mun_procedure', label: 'Resolutions & Procedure', points: 4, pattern: /\b(?:resolutions?|position\s+papers?|working\s+papers?|study\s+guides?|background\s+guides?|rules\s+of\s+procedure|\brop\b|caucus)\b/i },
];

const LEADERSHIP_RULES: SignalRule[] = [
  { id: 'lead_exec_head', label: 'Head / Co-Head', points: 10, pattern: /\b(?:co-?heads?|deputy\s+heads?|head\s+of\s+[a-z][a-z\s&/-]{1,28}|department\s+head|team\s+head|section\s+head|head\s+delegate)\b/i, isAchievement: true },
  { id: 'lead_president', label: 'President / Vice President', points: 10, pattern: /\b(?:president|vice\s+president|\bvp\b)\b/i, isAchievement: true },
  { id: 'lead_secgen', label: 'Secretariat Leadership', points: 12, pattern: /\b(?:secretary[\s-]+general|sec[\s-]*gen|\bdsg\b|\busg\b|under[\s-]+secretary[\s-]+general)\b/i, isAchievement: true },
  { id: 'lead_founder', label: 'Founder / Co-Founder', points: 9, pattern: /\b(?:co-?founders?|founded)\b/i, isAchievement: true },
  { id: 'lead_captain', label: 'Captain / Vice Captain', points: 7, pattern: /\b(?:vice\s+captains?|team\s+captains?|house\s+captains?|captains?)\b/i, isAchievement: true },
  { id: 'lead_chair', label: 'Chair / Dais Leadership', points: 9, pattern: /\b(?:head\s+chair|co-?chairs?|vice\s+chairs?|deputy\s+chairs?|chairperson)\b/i, isAchievement: true },
  { id: 'lead_editor', label: 'Editorial Leadership', points: 9, pattern: /\b(?:editor[\s-]+in[\s-]+chief|managing\s+editor|chief\s+editor|head\s+editor|senior\s+editor)\b/i, isAchievement: true },
  { id: 'lead_director', label: 'Director / Manager', points: 8, pattern: /\b(?:director|manager|team\s+lead(?:er)?|group\s+leader|squad\s+leader|lead\s+organizer)\b/i, isAchievement: true },
  { id: 'lead_coordinator', label: 'Coordinator / Supervisor', points: 6, pattern: /\b(?:coordinator|supervisor|chief|officer|representative|prefect|student\s+council|class\s+rep)\b/i, isAchievement: true },
  { id: 'lead_action', label: 'Led / Managed Teams', points: 5, pattern: /\b(?:led\s+(?:a|an|the|my|\d+)\s+[a-z\s]{1,20}|managed\s+(?:a|an|the|my|\d+)\s+[a-z\s]{1,20}|supervised\s+(?:a|an|the|my|\d+)\s+[a-z\s]{1,20}|organized\s+(?:a|an|the|multiple|\d+)\s+(?:events?|conferences?|campaigns?|workshops?|teams?))\b/i },
];

const DEPARTMENT_RULES: Record<ApplicationTrack, SignalRule[]> = {
  security: [
    { id: 'sec_security', label: 'Security & Guarding', points: 9, pattern: /\b(?:security\s+team|event\s+security|campus\s+security|security\s+member|security\s+officer|security\s+staff|worked\s+(?:in|as)\s+security|served\s+(?:in|as)\s+security|guarding|patrols?|patrolling)\b/i, isAchievement: true },
    { id: 'sec_crowd', label: 'Crowd & Access Control', points: 7, pattern: /\b(?:crowd\s+(?:control|management)|access\s+control|gate\s+(?:control|duty|management)|checkpoint|badge\s+check|entry\s+check|line\s+management|marshal|usher(?:s|ing)?)\b/i, isAchievement: true },
    { id: 'sec_safety', label: 'Safety & First Aid', points: 8, pattern: /\b(?:first\s+aid|\bcpr\b|\bbls\b|emergency\s+(?:response|management|drill|evacuation)|safety\s+(?:officer|team|marshal|protocol)|red\s+crescent|red\s+cross|lifeguard)\b/i, isAchievement: true },
    { id: 'sec_protocol', label: 'Protocol & Discipline', points: 5, pattern: /\b(?:protocol|discipline|de-?escalation|conflict\s+resolution|walkie[\s-]*talkie|radio\s+comm|chain\s+of\s+command|shift\s+(?:lead|schedule|rotation))\b/i },
    { id: 'sec_scouts', label: 'Scouting / Event Logistics', points: 5, pattern: /\b(?:scouts?|scouting|event\s+(?:operations|logistics|staff|management)|floor\s+control|venue\s+management)\b/i, isAchievement: true },
  ],
  press: [
    { id: 'press_journalism', label: 'Journalism / Reporting', points: 9, pattern: /\b(?:journalism|journalist|reporter|reporting|press\s+corps|newsroom|live\s+updates?|breaking\s+news|investigative)\b/i, isAchievement: true },
    { id: 'press_publications', label: 'Newspaper / Magazine / Publication', points: 8, pattern: /\b(?:newspaper|magazine|newsletter|journal|school\s+paper|publication|published|blog|column|editorial\s+board)\b/i, isAchievement: true },
    { id: 'press_writing', label: 'Editorial Formats & Articles', points: 6, pattern: /\b(?:articles?|dispatches?|briefings?|interviews?|feature\s+writing|op-?eds?|essays?|press\s+releases?|storytelling|copywriting|copy\s+editing)\b/i },
    { id: 'press_factcheck', label: 'Fact-Checking & Editing', points: 5, pattern: /\b(?:fact[\s-]*check(?:ing)?|proofread(?:ing)?|editing|editor|source\s+attribution|neutrality|AP\s+style|editorial\s+workflow)\b/i },
    { id: 'press_broadcast', label: 'Broadcast / Podcast / Media', points: 4, pattern: /\b(?:podcast|broadcast|radio|anchor|correspondent|social\s+media\s+coverage|digital\s+media)\b/i },
  ],
  media: [
    { id: 'media_photo', label: 'Photography Craft', points: 8, pattern: /\b(?:photography|photographer|photojournalis[tm]|portrait|event\s+photos?|shooting\s+events?)\b/i, isAchievement: true },
    { id: 'media_video', label: 'Videography & Film', points: 8, pattern: /\b(?:videography|videographer|cinematography|cinematographer|filmmak(?:er|ing)|video\s+production|documentary|short\s+film|reels?)\b/i, isAchievement: true },
    { id: 'media_software', label: 'Editing Software', points: 7, pattern: /\b(?:premiere(?:\s+pro)?|davinci(?:\s+resolve)?|after\s+effects|final\s+cut|lightroom|photoshop|illustrator|capcut|canva|sony\s+vegas|avid|blender)\b/i },
    { id: 'media_gear', label: 'Dedicated Camera / Production Gear', points: 7, pattern: /\b(?:dslr|mirrorless|canon|nikon|sony\s+(?:a\d|alpha|zv|fx)|fujifilm|lumix|panasonic|blackmagic|gimbal|stabilizer|tripod|ronin|rode|lavalier|shotgun\s+mic|\d+mm\s*(?:lens|f\/)|prime\s+lens|zoom\s+lens|drone|dji|gopro)\b/i },
    { id: 'media_team', label: 'Media Team / Broadcast', points: 6, pattern: /\b(?:media\s+team|media\s+department|media\s+coverage|production\s+crew|broadcast|livestream|content\s+creat(?:or|ion)|social\s+media\s+(?:team|manager|content)|graphic\s+design)\b/i, isAchievement: true },
  ],
  volunteers: [
    { id: 'vol_volunteering', label: 'Prior Volunteering', points: 9, pattern: /\b(?:volunteer(?:ed|ing|s)?|community\s+service|charity|ngo|non-?profit|outreach|humanitarian|social\s+work)\b/i, isAchievement: true },
    { id: 'vol_runner', label: 'Floor / Event Operations', points: 7, pattern: /\b(?:runner|usher(?:s|ing)?|event\s+staff|event\s+crew|logistics|setup|teardown|registration\s+desk|check-?in\s+desk|stage\s+crew|backstage)\b/i, isAchievement: true },
    { id: 'vol_hospitality', label: 'Hospitality & Guest Care', points: 6, pattern: /\b(?:hospitality|guest\s+relations|reception|welcoming|guiding|guidance|delegation\s+care|hosting|help\s+desk|information\s+desk|customer\s+service)\b/i },
    { id: 'vol_fundraising', label: 'Fundraising / Campaigns', points: 5, pattern: /\b(?:fundrais(?:er|ing)|donation\s+drive|bake\s+sale|awareness\s+campaign|food\s+drive|blood\s+drive|red\s+crescent|red\s+cross)\b/i, isAchievement: true },
    { id: 'vol_events', label: 'School / Conference Support', points: 5, pattern: /\b(?:school\s+events?|open\s+house|graduation|festival|conference\s+staff|floor\s+team|support\s+team|timekeeping)\b/i },
  ],
  chair: [
    { id: 'chair_dais', label: 'Chair / Dais Experience', points: 10, pattern: /\b(?:chairs?|co-?chairs?|vice\s+chairs?|deputy\s+chairs?|dais|dias|moderator|committee\s+director)\b/i, isAchievement: true },
    { id: 'chair_rop', label: 'Rules of Procedure & Guides', points: 8, pattern: /\b(?:rules\s+of\s+procedure|\brop\b|study\s+guides?|background\s+guides?|chair\s+guides?|topic\s+guides?|agenda)\b/i },
    { id: 'chair_judging', label: 'Judging & Resolution Review', points: 6, pattern: /\b(?:judg(?:e|ing)|grading|scoring|evaluat(?:e|ing)|amendments?|resolutions?|moderating\s+debate)\b/i },
    { id: 'chair_awards', label: 'MUN Awards', points: 6, pattern: /\b(?:best\s+delegate|outstanding\s+delegate|honou?rable\s+mention|verbal\s+commendation|best\s+chair)\b/i, isAchievement: true },
  ],
  delegate: [
    { id: 'del_delegate', label: 'Delegate Participation', points: 9, pattern: /\b(?:delegates?|model\s+un|model\s+united\s+nations|muns?)\b/i, isAchievement: true },
    { id: 'del_debate', label: 'Debate & Public Speaking', points: 7, pattern: /\b(?:debate|debating|public\s+speaking|speeches?|oratory|caucus|rebuttal|negotiation|diplomacy)\b/i },
    { id: 'del_research', label: 'Position Papers & Resolutions', points: 6, pattern: /\b(?:position\s+papers?|resolutions?|working\s+papers?|foreign\s+policy|research)\b/i },
    { id: 'del_awards', label: 'Delegate Awards', points: 7, pattern: /\b(?:best\s+delegate|outstanding\s+delegate|honou?rable\s+mention|verbal\s+commendation|best\s+position\s+paper|award)\b/i, isAchievement: true },
  ],
};

const SIMILAR_ACTIVITY_RULES: SignalRule[] = [
  { id: 'act_debate', label: 'Debate / Public Speaking', points: 4, pattern: /\b(?:debate\s+club|debating|public\s+speaking|oratory|speech\s+club|rhetoric|forensics|toastmasters)\b/i, isAchievement: true },
  { id: 'act_student_gov', label: 'Student Council / Governance', points: 4, pattern: /\b(?:student\s+council|student\s+government|parliament|prefect\s+board|house\s+committee|class\s+committee)\b/i, isAchievement: true },
  { id: 'act_mock_model', label: 'Model Programs & Mock Trial', points: 4, pattern: /\b(?:model\s+parliament|model\s+eu|model\s+arab\s+league|mock\s+trial|youth\s+parliament|tedx|harvard\s+model)\b/i, isAchievement: true },
  { id: 'act_events', label: 'Event Organizing & Festivals', points: 4, pattern: /\b(?:event\s+organiz(?:er|ing|ation)|school\s+festival|talent\s+show|gala|graduation\s+committee|open\s+day|bazaar|fair|annual\s+day|school\s+events?)\b/i },
  { id: 'act_community', label: 'Clubs & Community Service', points: 3, pattern: /\b(?:community\s+service|scouts?|scouting|charity|ngo|volunteer\s+club|environmental\s+club|science\s+club|interact\s+club|key\s+club|red\s+crescent|red\s+cross)\b/i },
  { id: 'act_stage', label: 'Theater / Hosting / MC', points: 3, pattern: /\b(?:theater|theatre|drama\s+club|acting|\bmc\b|emcee|anchoring|hosting\s+events?|presenter)\b/i },
  { id: 'act_mentor', label: 'Mentoring / Tutoring / Coaching', points: 3, pattern: /\b(?:mentor(?:ing)?|tutor(?:ing)?|peer\s+(?:support|mediator|advisor)|teaching\s+assistant|coaching)\b/i },
  { id: 'act_sports_stem', label: 'Team Athletics / Competitions', points: 3, pattern: /\b(?:varsity|sports\s+team|football\s+team|basketball\s+team|swim\s+team|hackathon|robotics|olympiad|stem\s+competition)\b/i },
];

const CERTIFICATION_PATTERN = /\b(?:certifi(?:ed|cate|cation)|diploma|licensed?|training\s+course|completed\s+(?:a|the)\s+(?:course|training|workshop)|internship|interned|fellowship|bootcamp|workshop)\b/i;

function splitClauses(text: string): string[] {
  return text
    .split(/(?:[.!?\n;•|]+|\b(?:but|however|although|though|yet)\b)/i)
    .map((part) => part.trim())
    .filter(Boolean);
}

function isClauseNegatedForMatch(clause: string, matchIndex: number): boolean {
  const before = clause.slice(Math.max(0, matchIndex - 52), matchIndex);
  return NEGATION_PREFIX_PATTERN.test(before);
}

function isPureNegationOrFiller(value: string): boolean {
  const cleaned = value.trim().replace(/\s+/g, ' ');
  if (!cleaned) return true;
  if (isNAValue(cleaned)) return true;
  if (PURE_NEGATION_EXACT_PATTERN.test(cleaned)) return true;
  const alnum = cleaned.replace(/[^a-z0-9]+/gi, '');
  if (alnum.length < 3) return true;
  return false;
}

function extractMunCountBonus(clauses: string[]): { bonus: number; evidence: string | null } {
  let maxCount = 0;
  let bestLabel: string | null = null;
  const wordToNum: Record<string, number> = {
    one: 1,
    two: 2,
    twice: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    several: 3,
    multiple: 3,
    many: 4,
  };

  for (const clause of clauses) {
    const match = clause.match(
      /\b(\d{1,2}\+?|one|two|three|four|five|six|seven|eight|nine|ten|twice|several|multiple|many)\s*(?:previous\s+|prior\s+|different\s+|local\s+|international\s+)?(?:muns?|conferences?|sessions?)\b/i
    );
    if (!match || match.index === undefined) continue;
    if (isClauseNegatedForMatch(clause, match.index)) continue;
    const rawNum = match[1].toLowerCase().replace('+', '');
    const parsed = /^\d+$/.test(rawNum) ? Number(rawNum) : wordToNum[rawNum] || 0;
    if (parsed >= 2 && parsed > maxCount) {
      maxCount = parsed;
      bestLabel = parsed >= 10 ? '10+ Conferences/MUNs' : `${match[1]} Conferences/MUNs`;
    }
  }

  if (maxCount >= 5) return { bonus: 10, evidence: bestLabel };
  if (maxCount >= 3) return { bonus: 7, evidence: bestLabel };
  if (maxCount === 2) return { bonus: 4, evidence: bestLabel };
  return { bonus: 0, evidence: null };
}

function extractExperienceDuration(clauses: string[]): { bonus: number; evidence: string | null } {
  let bestYears = 0;
  let bestLabel: string | null = null;

  for (const clause of clauses) {
    // Skip age statements like "I am 17 years old"
    const yearMatch = clause.match(/\b(\d{1,2})\+?\s*(?:years?|yrs?)\b(?!\s+old\b)/i);
    if (yearMatch && yearMatch.index !== undefined) {
      const yrs = Number(yearMatch[1]);
      if (yrs >= 1 && yrs <= 15 && !isClauseNegatedForMatch(clause, yearMatch.index)) {
        if (yrs > bestYears) {
          bestYears = yrs;
          bestLabel = `${yrs}+ year${yrs === 1 ? '' : 's'} experience`;
        }
      }
    }
    const sinceMatch = clause.match(/\bsince\s+(20\d{2})\b/i);
    if (sinceMatch && sinceMatch.index !== undefined && !isClauseNegatedForMatch(clause, sinceMatch.index)) {
      const yr = Number(sinceMatch[1]);
      const currentYr = new Date().getUTCFullYear();
      const diff = currentYr - yr;
      if (diff >= 1 && diff <= 15 && diff > bestYears) {
        bestYears = diff;
        bestLabel = `Active since ${yr}`;
      }
    }
  }

  if (bestYears >= 2) return { bonus: 3, evidence: bestLabel };
  if (bestYears === 1) return { bonus: 2, evidence: bestLabel };
  return { bonus: 0, evidence: null };
}

function scoreRuleSet(
  clauses: string[],
  rules: SignalRule[],
  maxScore: number,
  achievementsSet: Set<string>
): { score: number; evidence: string[] } {
  let total = 0;
  const matchedIds = new Set<string>();
  const evidence: string[] = [];

  for (const rule of rules) {
    for (const clause of clauses) {
      const flags = rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`;
      const re = new RegExp(rule.pattern.source, flags);
      let m: RegExpExecArray | null;
      let hit = false;
      while ((m = re.exec(clause)) !== null) {
        if (!isClauseNegatedForMatch(clause, m.index)) {
          hit = true;
          break;
        }
      }
      if (hit && !matchedIds.has(rule.id)) {
        matchedIds.add(rule.id);
        total += rule.points;
        evidence.push(rule.label);
        if (rule.isAchievement) {
          achievementsSet.add(rule.label);
        }
        break;
      }
    }
  }

  return {
    score: Math.min(maxScore, total),
    evidence,
  };
}

function extractSourceFields(app: ConferenceApplication): {
  sourceFields: ExperienceSourceField[];
  primaryClauses: string[];
  secondaryClauses: string[];
  hasPortfolioUrl: boolean;
  portfolioUrl: string | null;
  attachmentCount: number;
} {
  const sourceFields: ExperienceSourceField[] = [];
  const primaryTexts: string[] = [];
  const secondaryTexts: string[] = [];
  let hasPortfolioUrl = false;
  let portfolioUrl: string | null = null;

  const exp = typeof app.experience === 'string' ? app.experience.trim() : '';
  if (exp) {
    sourceFields.push({ label: 'Previous Experiences', value: exp, kind: 'primary' });
    if (!isPureNegationOrFiller(exp)) {
      primaryTexts.push(exp);
    }
  }

  const stmt = typeof app.statement === 'string' ? app.statement.trim() : '';
  if (stmt) {
    sourceFields.push({ label: 'Personal Statement', value: stmt, kind: 'secondary' });
    if (!isPureNegationOrFiller(stmt)) {
      secondaryTexts.push(stmt);
    }
  }

  const answers = app.answers && typeof app.answers === 'object' ? app.answers : {};
  for (const [key, rawValue] of Object.entries(answers)) {
    if (EXCLUDED_ANSWER_KEYS.has(key) || MEDICAL_KEY_PATTERN.test(key)) {
      continue;
    }
    const val = typeof rawValue === 'string'
      ? rawValue.trim()
      : Array.isArray(rawValue)
        ? rawValue.map((item) => String(item ?? '').trim()).filter(Boolean).join(', ')
        : '';
    if (!val) continue;

    if (key === 'portfolio_url') {
      if (isValidHttpUrl(val)) {
        hasPortfolioUrl = true;
        portfolioUrl = val;
        sourceFields.push({ label: 'Portfolio URL', value: val, kind: 'portfolio' });
      }
      continue;
    }

    if (key in PRIMARY_ANSWER_LABELS || EXPERIENCE_KEY_PATTERN.test(key)) {
      sourceFields.push({
        label: PRIMARY_ANSWER_LABELS[key] || key.replace(/_/g, ' '),
        value: val,
        kind: 'primary',
      });
      if (!isPureNegationOrFiller(val)) {
        primaryTexts.push(val);
      }
      continue;
    }

    if (key in SECONDARY_ANSWER_LABELS) {
      sourceFields.push({
        label: SECONDARY_ANSWER_LABELS[key],
        value: val,
        kind: 'secondary',
      });
      if (!isPureNegationOrFiller(val)) {
        secondaryTexts.push(val);
      }
    }
  }

  const attachments = Array.isArray(app.attachments) ? app.attachments : [];
  for (const att of attachments) {
    if (att?.file_name) {
      sourceFields.push({ label: 'Attachment', value: att.file_name, kind: 'attachment' });
    }
  }

  const primaryClauses = primaryTexts.flatMap(splitClauses);
  const secondaryClauses = secondaryTexts
    .flatMap(splitClauses)
    // Filter pure aspirational/hypothetical clauses from secondary motivation answers
    .filter((clause) => !/\b(?:i\s+would\s+like\s+to|i\s+want\s+to\s+learn|i\s+hope\s+to|i\s+will\s+try|if\s+(?:selected|accepted|chosen)|would\s+love\s+the\s+chance)\b/i.test(clause));

  return {
    sourceFields,
    primaryClauses,
    secondaryClauses,
    hasPortfolioUrl,
    portfolioUrl,
    attachmentCount: attachments.length,
  };
}

function extractEquipmentBonus(app: ConferenceApplication): boolean {
  const answers = app.answers && typeof app.answers === 'object' ? app.answers : {};
  const gear = typeof answers.media_equipment === 'string' ? answers.media_equipment.trim() : '';
  if (!gear || isPureNegationOrFiller(gear)) return false;
  return /\b(?:camera|canon|nikon|sony|fuji|lumix|lens|dslr|mirrorless|iphone|phone|gimbal|mic|microphone|tripod|drone|gopro|ipad|macbook|laptop)\b/i.test(
    gear
  );
}

function buildExperienceSummary(
  insufficientInfo: boolean,
  breakdown: ExperienceScoreBreakdown,
  track: ApplicationTrack
): string {
  if (insufficientInfo) return 'Insufficient Information';

  const parts: string[] = [];
  if (breakdown.mun.matchedEvidence.length > 0) {
    parts.push(`MUN: ${breakdown.mun.matchedEvidence.slice(0, 2).join(', ')}`);
  }
  if (breakdown.leadership.matchedEvidence.length > 0) {
    parts.push(`Leadership: ${breakdown.leadership.matchedEvidence.slice(0, 2).join(', ')}`);
  }
  if (breakdown.department.matchedEvidence.length > 0) {
    parts.push(`${formatTrackShort(track)}: ${breakdown.department.matchedEvidence.slice(0, 2).join(', ')}`);
  }
  if (parts.length < 3 && breakdown.similarActivities.matchedEvidence.length > 0) {
    parts.push(`Activities: ${breakdown.similarActivities.matchedEvidence.slice(0, 2).join(', ')}`);
  }
  if (parts.length === 0 && breakdown.supportingEvidence.matchedEvidence.length > 0) {
    parts.push(breakdown.supportingEvidence.matchedEvidence.slice(0, 2).join(', '));
  }

  return parts.length > 0 ? parts.join(' · ') : 'Insufficient Information';
}

function formatTrackShort(track: ApplicationTrack): string {
  switch (track) {
    case 'security':
      return 'Security';
    case 'press':
      return 'Press';
    case 'media':
      return 'Media';
    case 'volunteers':
      return 'Volunteers';
    case 'chair':
      return 'Chair';
    case 'delegate':
      return 'Delegate';
    default:
      return 'Relevant';
  }
}

function buildRankingReasons(
  insufficientInfo: boolean,
  breakdown: ExperienceScoreBreakdown,
  totalScore: number
): string[] {
  if (insufficientInfo) {
    return [
      'No concrete previous MUN, leadership, departmental, or extracurricular experience signals were found in the submitted non-medical application fields.',
      'No supporting portfolio URL or certificate/proof attachments were included.',
      'Placed below applicants with verifiable experience evidence.',
    ];
  }

  const reasons: string[] = [];
  const categories = [
    breakdown.mun,
    breakdown.leadership,
    breakdown.department,
    breakdown.similarActivities,
    breakdown.supportingEvidence,
  ];

  for (const cat of categories) {
    if (cat.score > 0 && cat.matchedEvidence.length > 0) {
      reasons.push(
        `${cat.label} (+${cat.score}/${cat.maxScore}): ${cat.matchedEvidence.join(', ')}.`
      );
    }
  }

  const missing: string[] = [];
  if (breakdown.mun.score === 0) missing.push('MUN history');
  if (breakdown.leadership.score === 0) missing.push('leadership roles');
  if (breakdown.department.score === 0) missing.push('direct departmental experience');
  if (breakdown.supportingEvidence.score === 0) missing.push('attachments or portfolio proof');

  if (missing.length > 0) {
    reasons.push(`Not evidenced in submission: ${missing.join(', ')}.`);
  }

  reasons.push(
    `Score (${totalScore}/100) reflects distinct verified experience signals capped per category — essay length alone does not increase score.`
  );

  return reasons;
}

export function evaluateApplicantExperience(app: ConferenceApplication): Omit<RankedApplicantResult, 'rank'> {
  const {
    sourceFields,
    primaryClauses,
    secondaryClauses,
    hasPortfolioUrl,
    attachmentCount,
  } = extractSourceFields(app);

  // Combine primary + non-hypothetical secondary clauses for concrete role/MUN/tool matching.
  const allClauses = [...primaryClauses, ...secondaryClauses];
  const achievementsSet = new Set<string>();

  // 1. Previous MUN Experience (0–30)
  const munRuleResult = scoreRuleSet(allClauses, MUN_RULES, MAX_SCORES.mun, achievementsSet);
  const munCountBonus = extractMunCountBonus(allClauses);
  const munEvidence = [...munRuleResult.evidence];
  if (munCountBonus.evidence) {
    munEvidence.unshift(munCountBonus.evidence);
    achievementsSet.add(munCountBonus.evidence);
  }
  const munScore = Math.min(MAX_SCORES.mun, munRuleResult.score + munCountBonus.bonus);

  // 2. Leadership Positions (0–25)
  const leadershipResult = scoreRuleSet(allClauses, LEADERSHIP_RULES, MAX_SCORES.leadership, achievementsSet);

  // 3. Department-Relevant Experience (0–25)
  const deptRules = DEPARTMENT_RULES[app.application_type] || [];
  const deptResult = scoreRuleSet(allClauses, deptRules, MAX_SCORES.department, achievementsSet);
  const deptEvidence = [...deptResult.evidence];
  let deptScore = deptResult.score;
  if (app.application_type === 'media' && extractEquipmentBonus(app) && !deptEvidence.includes('Dedicated Camera / Production Gear')) {
    deptEvidence.push('Equipment Listed');
    deptScore = Math.min(MAX_SCORES.department, deptScore + 3);
  }

  // 4. Similar Activities (0–12)
  const similarResult = scoreRuleSet(allClauses, SIMILAR_ACTIVITY_RULES, MAX_SCORES.similarActivities, achievementsSet);

  // 5. Supporting Evidence / Other Relevant Experience (0–8)
  let supportingScore = 0;
  const supportingEvidence: string[] = [];
  if (attachmentCount > 0) {
    supportingScore += attachmentCount >= 2 ? 4 : 3;
    supportingEvidence.push(
      `${attachmentCount} supporting file${attachmentCount === 1 ? '' : 's'}`
    );
  }
  if (hasPortfolioUrl) {
    supportingScore += 3;
    supportingEvidence.push('Portfolio URL provided');
  }
  const duration = extractExperienceDuration(primaryClauses);
  if (duration.bonus > 0 && duration.evidence) {
    supportingScore += duration.bonus;
    supportingEvidence.push(duration.evidence);
  }
  if (primaryClauses.some((clause) => {
    const m = CERTIFICATION_PATTERN.exec(clause);
    return Boolean(m && m.index !== undefined && !isClauseNegatedForMatch(clause, m.index));
  })) {
    supportingScore += 2;
    supportingEvidence.push('Training / Certification');
    achievementsSet.add('Training / Certification');
  }
  supportingScore = Math.min(MAX_SCORES.supportingEvidence, supportingScore);

  const breakdown: ExperienceScoreBreakdown = {
    mun: {
      key: 'mun',
      label: 'Previous MUN Experience',
      score: munScore,
      maxScore: MAX_SCORES.mun,
      matchedEvidence: munEvidence,
    },
    leadership: {
      key: 'leadership',
      label: 'Leadership Positions',
      score: leadershipResult.score,
      maxScore: MAX_SCORES.leadership,
      matchedEvidence: leadershipResult.evidence,
    },
    department: {
      key: 'department',
      label: `${formatTrackShort(app.application_type)} Experience`,
      score: deptScore,
      maxScore: MAX_SCORES.department,
      matchedEvidence: deptEvidence,
    },
    similarActivities: {
      key: 'similarActivities',
      label: 'Similar Activities',
      score: similarResult.score,
      maxScore: MAX_SCORES.similarActivities,
      matchedEvidence: similarResult.evidence,
    },
    supportingEvidence: {
      key: 'supportingEvidence',
      label: 'Proof & Other Experience',
      score: supportingScore,
      maxScore: MAX_SCORES.supportingEvidence,
      matchedEvidence: supportingEvidence,
    },
  };

  const totalScore =
    munScore +
    leadershipResult.score +
    deptScore +
    similarResult.score +
    supportingScore;

  const coreScore = munScore + leadershipResult.score + deptScore;

  const insufficientInfo =
    totalScore === 0 && attachmentCount === 0 && !hasPortfolioUrl;

  const experienceTier: RankedApplicantResult['experienceTier'] = insufficientInfo
    ? 'insufficient'
    : totalScore >= 50
      ? 'strong'
      : totalScore >= 25
        ? 'moderate'
        : 'limited';

  return {
    application: app,
    totalScore,
    coreScore,
    insufficientInfo,
    experienceTier,
    experienceSummary: buildExperienceSummary(insufficientInfo, breakdown, app.application_type),
    achievements: insufficientInfo ? [] : Array.from(achievementsSet).slice(0, 6),
    rankingReasons: buildRankingReasons(insufficientInfo, breakdown, totalScore),
    breakdown,
    sourceFields,
  };
}

export function rankApplicationsByExperience(
  applications: readonly ConferenceApplication[]
): RankedApplicantResult[] {
  const activeApps = applications.filter((app) => app.status !== 'rejected');

  const evaluated = activeApps.map((app) => evaluateApplicantExperience(app));

  evaluated.sort((a, b) => {
    // 1. Applicants with concrete experience always precede Insufficient Information
    if (a.insufficientInfo !== b.insufficientInfo) {
      return a.insufficientInfo ? 1 : -1;
    }
    // 2. Higher total experience score first
    if (b.totalScore !== a.totalScore) {
      return b.totalScore - a.totalScore;
    }
    // 3. Higher core score (MUN + Leadership + Department)
    if (b.coreScore !== a.coreScore) {
      return b.coreScore - a.coreScore;
    }
    // 4. More supporting proof attachments
    const attA = Array.isArray(a.application.attachments) ? a.application.attachments.length : 0;
    const attB = Array.isArray(b.application.attachments) ? b.application.attachments.length : 0;
    if (attB !== attA) {
      return attB - attA;
    }
    // 5. Earlier submission timestamp wins remaining ties
    const timeA = Date.parse(a.application.created_at || '') || 0;
    const timeB = Date.parse(b.application.created_at || '') || 0;
    if (timeA !== timeB) {
      return timeA - timeB;
    }
    // 6. Stable lexical tie-breaker on application code
    return String(a.application.application_code || '').localeCompare(
      String(b.application.application_code || '')
    );
  });

  return evaluated.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}
