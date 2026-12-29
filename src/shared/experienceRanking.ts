import { QUESTIONS_BY_TRACK, isNAValue, isValidHttpUrl } from './intake.ts';
import type {
  ApplicationAttachmentRef,
  ApplicationTrack,
  CertificateDepartmentRelevance,
  CertificateReviewRecord,
  CertificateType,
  ConferenceApplication,
} from './types';

export type ExperienceCategoryKey =
  | 'uploadedCertificates'
  | 'leadership'
  | 'additionalProof'
  | 'writtenExperience';

export interface ExperienceCategoryScore {
  key: ExperienceCategoryKey;
  label: string;
  score: number;
  maxScore: number;
  matchedEvidence: string[];
}

export interface ExperienceScoreBreakdown {
  uploadedCertificates: ExperienceCategoryScore;
  leadership: ExperienceCategoryScore;
  additionalProof: ExperienceCategoryScore;
  writtenExperience: ExperienceCategoryScore;
}

export interface ExperienceSourceField {
  label: string;
  value: string;
  kind: 'primary' | 'secondary' | 'portfolio' | 'attachment';
}

export interface EvaluatedCertificateItem {
  attachment: ApplicationAttachmentRef;
  review: CertificateReviewRecord | null;
  effectiveDuplicate: boolean;
  effectiveUnreadable: boolean;
  countedInScore: boolean;
  scoreContribution: number;
  detectedType: CertificateType;
  detectedRelevance: CertificateDepartmentRelevance;
  relevanceReason: string;
  typeLabel: string;
}

export interface RankedApplicantResult {
  application: ConferenceApplication;
  rank: number;
  totalScore: number;
  documentedEvidenceScore: number;
  insufficientInfo: boolean;
  experienceTier: 'strong' | 'moderate' | 'limited' | 'insufficient';
  experienceSummary: string;
  verifiedCertCount: number;
  countedCertCount: number;
  unverifiedCertCount: number;
  rejectedCertCount: number;
  needsReviewCertCount: number;
  duplicateCertCount: number;
  flaggedCertCount: number;
  totalUploadedCertCount: number;
  leadershipPositions: string[];
  achievements: string[];
  rankingReasons: string[];
  breakdown: ExperienceScoreBreakdown;
  certificateItems: EvaluatedCertificateItem[];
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
  uploadedCertificates: 40,
  leadership: 20,
  additionalProof: 10,
  writtenExperience: 30,
};

const CERT_BASE_POINTS: Record<CertificateType, number> = {
  best_delegate: 16,
  chairing_leadership: 15,
  outstanding_delegate: 14,
  honorable_mention: 12,
  training_workshop: 11,
  mun_participation: 10,
  conference_participation: 9,
  extracurricular: 8,
  supporting_document: 7,
  other: 6,
  unreadable: 0,
};

const RELEVANCE_MULTIPLIER: Record<CertificateDepartmentRelevance, number> = {
  high: 1.0,
  medium: 0.8,
  low: 0.5,
  none: 0.25,
};

const DIMINISHING_WEIGHTS = [1.0, 0.95, 0.85, 0.55, 0.35, 0.25];

const CERT_TYPE_LABELS: Record<CertificateType, string> = {
  mun_participation: 'MUN Participation',
  best_delegate: 'Best Delegate Award',
  outstanding_delegate: 'Outstanding Delegate Award',
  honorable_mention: 'Honorable Mention',
  chairing_leadership: 'Chairing / Leadership',
  conference_participation: 'Conference Participation',
  training_workshop: 'Training / Workshop',
  extracurricular: 'Extracurricular Achievement',
  supporting_document: 'Supporting Document',
  other: 'Supporting Document',
  unreadable: 'Unreadable Document',
};

export function formatCertificateTypeLabel(type: CertificateType | null | undefined): string {
  if (!type) return 'Supporting Document';
  return CERT_TYPE_LABELS[type] || 'Supporting Document';
}

export function normalizeAttachmentNameStem(fileName: string): string {
  return String(fileName || '')
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,5}$/, '')
    .replace(/\s*\(\d+\)\s*$/, '')
    .replace(/[\s_-]*(?:copy|duplicate|final|scan|new|\d{1,2})$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function classifyAttachmentFromFilename(
  fileName: string,
  track: ApplicationTrack
): {
  type: CertificateType;
  typeLabel: string;
  detectedTitle: string | null;
  relevance: CertificateDepartmentRelevance;
  relevanceReason: string;
  isLeadership: boolean;
} {
  const cleaned = String(fileName || '')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const lower = cleaned.toLowerCase();

  let type: CertificateType = 'supporting_document';
  let detectedTitle: string | null = null;
  let isLeadership = false;

  if (/\b(?:best\s+del(?:egate)?|best\s+position|best\s+speaker)\b/i.test(lower)) {
    type = 'best_delegate';
    detectedTitle = 'Best Delegate Award';
  } else if (
    /\b(?:chair|co[\s-]?chair|vice[\s-]?chair|dais|dias|secretariat|sec[\s-]*gen|secretary[\s-]*general|usg|dsg|head\s+of|co[\s-]?head|president|vice[\s-]?president|director|captain|editor[\s-]*in[\s-]*chief|team\s+lead|founder)\b/i.test(
      lower
    )
  ) {
    type = 'chairing_leadership';
    detectedTitle = 'Leadership / Chairing Role';
    isLeadership = true;
  } else if (/\boutstanding\b/i.test(lower)) {
    type = 'outstanding_delegate';
    detectedTitle = 'Outstanding Delegate Award';
  } else if (/\b(?:honou?rable|commendation|special\s+mention)\b/i.test(lower)) {
    type = 'honorable_mention';
    detectedTitle = 'Honorable Mention';
  } else if (
    /\b(?:first\s+aid|cpr|bls|red\s+crescent|red\s+cross|workshop|training|course|diploma|bootcamp|journalism|photography|videography|editing|premiere|photoshop|lightroom)\b/i.test(
      lower
    )
  ) {
    type = 'training_workshop';
    detectedTitle = 'Training / Workshop';
  } else if (/\b(?:mun|model\s+un|lismun|delegate|unsc|unhrc|unga|crisis)\b/i.test(lower)) {
    type = 'mun_participation';
    detectedTitle = 'MUN Participation';
  } else if (/\b(?:conference|summit|forum|session|symposium)\b/i.test(lower)) {
    type = 'conference_participation';
    detectedTitle = 'Conference Participation';
  } else if (
    /\b(?:volunteer|scout|debate|council|club|award|medal|trophy|cert(?:ificate)?|achievement|charity|event|usher|marshal|security|press|media|proof)\b/i.test(
      lower
    )
  ) {
    type = 'extracurricular';
    detectedTitle = 'Achievement / Experience Proof';
  }

  let relevance: CertificateDepartmentRelevance = 'medium';
  let relevanceReason = 'Uploaded supporting proof of experience.';

  if (track === 'security') {
    if (/\b(?:security|marshal|usher|safety|first\s+aid|cpr|bls|red\s+crescent|red\s+cross|scout|crowd|protocol|head|chair|mun|lismun|leadership|director|secretariat)\b/i.test(lower)) {
      relevance = 'high';
      relevanceReason = 'Directly aligned with Security, safety, leadership, or MUN experience.';
    } else if (type === 'best_delegate' || type === 'outstanding_delegate' || type === 'honorable_mention' || type === 'conference_participation') {
      relevance = 'medium';
      relevanceReason = 'Shows prior conference participation and commitment.';
    }
  } else if (track === 'press') {
    if (/\b(?:press|journal|journalis|news|article|editor|writing|magazine|blog|editorial|media|mun|lismun|debate|best\s+del|chair|award)\b/i.test(lower)) {
      relevance = 'high';
      relevanceReason = 'Directly aligned with Press, journalism, editorial, or MUN experience.';
    } else if (type === 'conference_participation' || type === 'extracurricular') {
      relevance = 'medium';
      relevanceReason = 'Shows prior event or extracurricular involvement.';
    }
  } else if (track === 'media') {
    if (/\b(?:media|photo|video|camera|film|cinema|edit|premiere|davinci|photoshop|lightroom|design|reel|broadcast|production|mun|lismun|chair|head)\b/i.test(lower)) {
      relevance = 'high';
      relevanceReason = 'Directly aligned with Media production, editing, or MUN coverage.';
    } else if (type === 'conference_participation' || type === 'extracurricular') {
      relevance = 'medium';
      relevanceReason = 'Shows prior event or extracurricular involvement.';
    }
  } else if (track === 'volunteers') {
    if (/\b(?:volunteer|charity|community|ngo|red\s+crescent|red\s+cross|hospitality|runner|usher|event|logistics|scout|mun|lismun|head|chair|leadership|first\s+aid)\b/i.test(lower)) {
      relevance = 'high';
      relevanceReason = 'Directly aligned with Volunteers, event support, or MUN experience.';
    } else if (type === 'conference_participation' || type === 'best_delegate' || type === 'honorable_mention') {
      relevance = 'medium';
      relevanceReason = 'Shows prior conference participation and engagement.';
    }
  } else if (track === 'chair' || track === 'delegate') {
    if (/\b(?:mun|model\s+un|lismun|chair|dais|delegate|best\s+del|outstanding|honou?rable|commendation|debate|secretariat|usg|sec[\s-]*gen)\b/i.test(lower)) {
      relevance = 'high';
      relevanceReason = 'Directly aligned with Model UN council and debate experience.';
    }
  }

  return {
    type,
    typeLabel: formatCertificateTypeLabel(type),
    detectedTitle,
    relevance,
    relevanceReason,
    isLeadership,
  };
}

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
const LEADERSHIP_CERT_PATTERN = /\b(?:chair|co-?chair|vice\s+chair|deputy\s+chair|chairperson|dais|dias|secretariat|secretary[\s-]+general|sec[\s-]*gen|dsg|usg|under[\s-]+secretary|head\s+of|co-?head|deputy\s+head|president|vice\s+president|director|founder|co-?founder|editor[\s-]+in[\s-]+chief|managing\s+editor|team\s+lead|captain|manager|coordinator|supervisor|prefect|officer)\b/i;

const MUN_RULES: SignalRule[] = [
  { id: 'mun_explicit', label: 'MUN Participation', points: 4, pattern: /\b(?:muns?|model\s+(?:united\s+nations|un)|lismun)\b/i },
  { id: 'mun_conference', label: 'Conference Experience', points: 2, pattern: /\b(?:conferences?|summits?|sessions?)\b/i },
  { id: 'mun_delegate', label: 'Delegate Role', points: 2, pattern: /\b(?:delegates?|delegation)\b/i, isAchievement: true },
  { id: 'mun_chair_dais', label: 'Chair / Dais Experience', points: 3, pattern: /\b(?:chairs?|co-?chairs?|vice\s+chairs?|deputy\s+chairs?|dais|dias|moderator)\b/i, isAchievement: true },
  { id: 'mun_secretariat', label: 'Secretariat / USG Role', points: 4, pattern: /\b(?:secretariat|secretary[\s-]+general|sec[\s-]*gen|dsg|usg|under[\s-]+secretary[\s-]+general)\b/i, isAchievement: true },
  { id: 'mun_eb_staff', label: 'MUN Staff / Executive Board', points: 2, pattern: /\b(?:executive\s+board|\beb\b|organizing\s+committee|\boc\b|press\s+corps|admin\s+team|pages?)\b/i, isAchievement: true },
  { id: 'mun_awards', label: 'MUN Awards', points: 3, pattern: /\b(?:best\s+delegate|outstanding\s+delegate|honou?rable\s+mention|verbal\s+commendation|best\s+position\s+paper|best\s+speaker|diplomacy\s+award|won\s+(?:an?\s+)?award|award[\s-]?winning)\b/i, isAchievement: true },
  { id: 'mun_committees', label: 'Committee Work', points: 1, pattern: /\b(?:unsc|unhrc|unga|disec|ecosoc|who|nato|unesco|unicef|unwomen|icj|crisis\s+committee|arab\s+league|security\s+council|human\s+rights\s+council|general\s+assembly|committees?)\b/i },
  { id: 'mun_procedure', label: 'Resolutions & Procedure', points: 1, pattern: /\b(?:resolutions?|position\s+papers?|working\s+papers?|study\s+guides?|background\s+guides?|rules\s+of\s+procedure|\brop\b|caucus)\b/i },
];

const LEADERSHIP_RULES: SignalRule[] = [
  { id: 'lead_exec_head', label: 'Head / Co-Head', points: 4, pattern: /\b(?:co-?heads?|deputy\s+heads?|head\s+of\s+[a-z][a-z\s&/-]{1,28}|department\s+head|team\s+head|section\s+head|head\s+delegate)\b/i, isAchievement: true },
  { id: 'lead_president', label: 'President / Vice President', points: 4, pattern: /\b(?:president|vice\s+president|\bvp\b)\b/i, isAchievement: true },
  { id: 'lead_secgen', label: 'Secretariat Leadership', points: 5, pattern: /\b(?:secretary[\s-]+general|sec[\s-]*gen|\bdsg\b|\busg\b|under[\s-]+secretary[\s-]+general)\b/i, isAchievement: true },
  { id: 'lead_founder', label: 'Founder / Co-Founder', points: 3, pattern: /\b(?:co-?founders?|founded)\b/i, isAchievement: true },
  { id: 'lead_captain', label: 'Captain / Vice Captain', points: 3, pattern: /\b(?:vice\s+captains?|team\s+captains?|house\s+captains?|captains?)\b/i, isAchievement: true },
  { id: 'lead_chair', label: 'Chair / Dais Leadership', points: 4, pattern: /\b(?:head\s+chair|co-?chairs?|vice\s+chairs?|deputy\s+chairs?|chairperson)\b/i, isAchievement: true },
  { id: 'lead_editor', label: 'Editorial Leadership', points: 3, pattern: /\b(?:editor[\s-]+in[\s-]+chief|managing\s+editor|chief\s+editor|head\s+editor|senior\s+editor)\b/i, isAchievement: true },
  { id: 'lead_director', label: 'Director / Manager', points: 3, pattern: /\b(?:director|manager|team\s+lead(?:er)?|group\s+leader|squad\s+leader|lead\s+organizer)\b/i, isAchievement: true },
  { id: 'lead_coordinator', label: 'Coordinator / Supervisor', points: 2, pattern: /\b(?:coordinator|supervisor|chief|officer|representative|prefect|student\s+council|class\s+rep)\b/i, isAchievement: true },
  { id: 'lead_action', label: 'Led / Managed Teams', points: 2, pattern: /\b(?:led\s+(?:a|an|the|my|\d+)\s+[a-z\s]{1,20}|managed\s+(?:a|an|the|my|\d+)\s+[a-z\s]{1,20}|supervised\s+(?:a|an|the|my|\d+)\s+[a-z\s]{1,20}|organized\s+(?:a|an|the|multiple|\d+)\s+(?:events?|conferences?|campaigns?|workshops?|teams?))\b/i },
];

const DEPARTMENT_RULES: Record<ApplicationTrack, SignalRule[]> = {
  security: [
    { id: 'sec_security', label: 'Security & Guarding', points: 4, pattern: /\b(?:security\s+team|event\s+security|campus\s+security|security\s+member|security\s+officer|security\s+staff|worked\s+(?:in|as)\s+security|served\s+(?:in|as)\s+security|guarding|patrols?|patrolling)\b/i, isAchievement: true },
    { id: 'sec_crowd', label: 'Crowd & Access Control', points: 3, pattern: /\b(?:crowd\s+(?:control|management)|access\s+control|gate\s+(?:control|duty|management)|checkpoint|badge\s+check|entry\s+check|line\s+management|marshal|usher(?:s|ing)?)\b/i, isAchievement: true },
    { id: 'sec_safety', label: 'Safety & First Aid', points: 4, pattern: /\b(?:first\s+aid|\bcpr\b|\bbls\b|emergency\s+(?:response|management|drill|evacuation)|safety\s+(?:officer|team|marshal|protocol)|red\s+crescent|red\s+cross|lifeguard)\b/i, isAchievement: true },
    { id: 'sec_protocol', label: 'Protocol & Discipline', points: 2, pattern: /\b(?:protocol|discipline|de-?escalation|conflict\s+resolution|walkie[\s-]*talkie|radio\s+comm|chain\s+of\s+command|shift\s+(?:lead|schedule|rotation))\b/i },
    { id: 'sec_scouts', label: 'Scouting / Event Logistics', points: 2, pattern: /\b(?:scouts?|scouting|event\s+(?:operations|logistics|staff|management)|floor\s+control|venue\s+management)\b/i, isAchievement: true },
  ],
  press: [
    { id: 'press_journalism', label: 'Journalism / Reporting', points: 4, pattern: /\b(?:journalism|journalist|reporter|reporting|press\s+corps|newsroom|live\s+updates?|breaking\s+news|investigative)\b/i, isAchievement: true },
    { id: 'press_publications', label: 'Newspaper / Magazine / Publication', points: 4, pattern: /\b(?:newspaper|magazine|newsletter|journal|school\s+paper|publication|published|blog|column|editorial\s+board)\b/i, isAchievement: true },
    { id: 'press_writing', label: 'Editorial Formats & Articles', points: 3, pattern: /\b(?:articles?|dispatches?|briefings?|interviews?|feature\s+writing|op-?eds?|essays?|press\s+releases?|storytelling|copywriting|copy\s+editing)\b/i },
    { id: 'press_factcheck', label: 'Fact-Checking & Editing', points: 2, pattern: /\b(?:fact[\s-]*check(?:ing)?|proofread(?:ing)?|editing|editor|source\s+attribution|neutrality|AP\s+style|editorial\s+workflow)\b/i },
    { id: 'press_broadcast', label: 'Broadcast / Podcast / Media', points: 2, pattern: /\b(?:podcast|broadcast|radio|anchor|correspondent|social\s+media\s+coverage|digital\s+media)\b/i },
  ],
  media: [
    { id: 'media_photo', label: 'Photography Craft', points: 4, pattern: /\b(?:photography|photographer|photojournalis[tm]|portrait|event\s+photos?|shooting\s+events?)\b/i, isAchievement: true },
    { id: 'media_video', label: 'Videography & Film', points: 4, pattern: /\b(?:videography|videographer|cinematography|cinematographer|filmmak(?:er|ing)|video\s+production|documentary|short\s+film|reels?)\b/i, isAchievement: true },
    { id: 'media_software', label: 'Editing Software', points: 3, pattern: /\b(?:premiere(?:\s+pro)?|davinci(?:\s+resolve)?|after\s+effects|final\s+cut|lightroom|photoshop|illustrator|capcut|canva|sony\s+vegas|avid|blender)\b/i },
    { id: 'media_gear', label: 'Dedicated Camera / Production Gear', points: 3, pattern: /\b(?:dslr|mirrorless|canon|nikon|sony\s+(?:a\d|alpha|zv|fx)|fujifilm|lumix|panasonic|blackmagic|gimbal|stabilizer|tripod|ronin|rode|lavalier|shotgun\s+mic|\d+mm\s*(?:lens|f\/)|prime\s+lens|zoom\s+lens|drone|dji|gopro)\b/i },
    { id: 'media_team', label: 'Media Team / Broadcast', points: 3, pattern: /\b(?:media\s+team|media\s+department|media\s+coverage|production\s+crew|broadcast|livestream|content\s+creat(?:or|ion)|social\s+media\s+(?:team|manager|content)|graphic\s+design)\b/i, isAchievement: true },
  ],
  volunteers: [
    { id: 'vol_volunteering', label: 'Prior Volunteering', points: 4, pattern: /\b(?:volunteer(?:ed|ing|s)?|community\s+service|charity|ngo|non-?profit|outreach|humanitarian|social\s+work)\b/i, isAchievement: true },
    { id: 'vol_runner', label: 'Floor / Event Operations', points: 3, pattern: /\b(?:runner|usher(?:s|ing)?|event\s+staff|event\s+crew|logistics|setup|teardown|registration\s+desk|check-?in\s+desk|stage\s+crew|backstage)\b/i, isAchievement: true },
    { id: 'vol_hospitality', label: 'Hospitality & Guest Care', points: 3, pattern: /\b(?:hospitality|guest\s+relations|reception|welcoming|guiding|guidance|delegation\s+care|hosting|help\s+desk|information\s+desk|customer\s+service)\b/i },
    { id: 'vol_fundraising', label: 'Fundraising / Campaigns', points: 2, pattern: /\b(?:fundrais(?:er|ing)|donation\s+drive|bake\s+sale|awareness\s+campaign|food\s+drive|blood\s+drive|red\s+crescent|red\s+cross)\b/i, isAchievement: true },
    { id: 'vol_events', label: 'School / Conference Support', points: 2, pattern: /\b(?:school\s+events?|open\s+house|graduation|festival|conference\s+staff|floor\s+team|support\s+team|timekeeping)\b/i },
  ],
  chair: [
    { id: 'chair_dais', label: 'Chair / Dais Experience', points: 4, pattern: /\b(?:chairs?|co-?chairs?|vice\s+chairs?|deputy\s+chairs?|dais|dias|moderator|committee\s+director)\b/i, isAchievement: true },
    { id: 'chair_rop', label: 'Rules of Procedure & Guides', points: 3, pattern: /\b(?:rules\s+of\s+procedure|\brop\b|study\s+guides?|background\s+guides?|chair\s+guides?|topic\s+guides?|agenda)\b/i },
    { id: 'chair_judging', label: 'Judging & Resolution Review', points: 3, pattern: /\b(?:judg(?:e|ing)|grading|scoring|evaluat(?:e|ing)|amendments?|resolutions?|moderating\s+debate)\b/i },
    { id: 'chair_awards', label: 'MUN Awards', points: 3, pattern: /\b(?:best\s+delegate|outstanding\s+delegate|honou?rable\s+mention|verbal\s+commendation|best\s+chair)\b/i, isAchievement: true },
  ],
  delegate: [
    { id: 'del_delegate', label: 'Delegate Participation', points: 4, pattern: /\b(?:delegates?|model\s+un|model\s+united\s+nations|muns?)\b/i, isAchievement: true },
    { id: 'del_debate', label: 'Debate & Public Speaking', points: 3, pattern: /\b(?:debate|debating|public\s+speaking|speeches?|oratory|caucus|rebuttal|negotiation|diplomacy)\b/i },
    { id: 'del_research', label: 'Position Papers & Resolutions', points: 3, pattern: /\b(?:position\s+papers?|resolutions?|working\s+papers?|foreign\s+policy|research)\b/i },
    { id: 'del_awards', label: 'Delegate Awards', points: 3, pattern: /\b(?:best\s+delegate|outstanding\s+delegate|honou?rable\s+mention|verbal\s+commendation|best\s+position\s+paper|award)\b/i, isAchievement: true },
  ],
};

const SIMILAR_ACTIVITY_RULES: SignalRule[] = [
  { id: 'act_debate', label: 'Debate / Public Speaking', points: 2, pattern: /\b(?:debate\s+club|debating|public\s+speaking|oratory|speech\s+club|rhetoric|forensics|toastmasters)\b/i, isAchievement: true },
  { id: 'act_student_gov', label: 'Student Council / Governance', points: 2, pattern: /\b(?:student\s+council|student\s+government|parliament|prefect\s+board|house\s+committee|class\s+committee)\b/i, isAchievement: true },
  { id: 'act_mock_model', label: 'Model Programs & Mock Trial', points: 2, pattern: /\b(?:model\s+parliament|model\s+eu|model\s+arab\s+league|mock\s+trial|youth\s+parliament|tedx|harvard\s+model)\b/i, isAchievement: true },
  { id: 'act_events', label: 'Event Organizing & Festivals', points: 2, pattern: /\b(?:event\s+organiz(?:er|ing|ation)|school\s+festival|talent\s+show|gala|graduation\s+committee|open\s+day|bazaar|fair|annual\s+day|school\s+events?)\b/i },
  { id: 'act_community', label: 'Clubs & Community Service', points: 1, pattern: /\b(?:community\s+service|scouts?|scouting|charity|ngo|volunteer\s+club|environmental\s+club|science\s+club|interact\s+club|key\s+club|red\s+crescent|red\s+cross)\b/i },
  { id: 'act_stage', label: 'Theater / Hosting / MC', points: 1, pattern: /\b(?:theater|theatre|drama\s+club|acting|\bmc\b|emcee|anchoring|hosting\s+events?|presenter)\b/i },
  { id: 'act_mentor', label: 'Mentoring / Tutoring / Coaching', points: 1, pattern: /\b(?:mentor(?:ing)?|tutor(?:ing)?|peer\s+(?:support|mediator|advisor)|teaching\s+assistant|coaching)\b/i },
  { id: 'act_sports_stem', label: 'Team Athletics / Competitions', points: 1, pattern: /\b(?:varsity|sports\s+team|football\s+team|basketball\s+team|swim\s+team|hackathon|robotics|olympiad|stem\s+competition)\b/i },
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
  return cleaned.replace(/[^a-z0-9]+/gi, '').length < 3;
}

function extractMunCountBonus(clauses: string[]): { bonus: number; evidence: string | null } {
  let maxCount = 0;
  let bestLabel: string | null = null;
  const wordToNum: Record<string, number> = {
    one: 1, two: 2, twice: 2, three: 3, four: 4, five: 5,
    six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    several: 3, multiple: 3, many: 4,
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
  if (maxCount >= 5) return { bonus: 4, evidence: bestLabel };
  if (maxCount >= 3) return { bonus: 3, evidence: bestLabel };
  if (maxCount === 2) return { bonus: 2, evidence: bestLabel };
  return { bonus: 0, evidence: null };
}

function extractExperienceDuration(clauses: string[]): { bonus: number; evidence: string | null } {
  let bestYears = 0;
  let bestLabel: string | null = null;
  for (const clause of clauses) {
    const yearMatch = clause.match(/\b(\d{1,2})\+?\s*(?:years?|yrs?)\b(?!\s+old\b)/i);
    if (yearMatch && yearMatch.index !== undefined) {
      const yrs = Number(yearMatch[1]);
      if (yrs >= 1 && yrs <= 15 && !isClauseNegatedForMatch(clause, yearMatch.index) && yrs > bestYears) {
        bestYears = yrs;
        bestLabel = `${yrs}+ year${yrs === 1 ? '' : 's'} experience`;
      }
    }
    const sinceMatch = clause.match(/\bsince\s+(20\d{2})\b/i);
    if (sinceMatch && sinceMatch.index !== undefined && !isClauseNegatedForMatch(clause, sinceMatch.index)) {
      const yr = Number(sinceMatch[1]);
      const diff = new Date().getUTCFullYear() - yr;
      if (diff >= 1 && diff <= 15 && diff > bestYears) {
        bestYears = diff;
        bestLabel = `Active since ${yr}`;
      }
    }
  }
  if (bestYears >= 2) return { bonus: 2, evidence: bestLabel };
  if (bestYears === 1) return { bonus: 1, evidence: bestLabel };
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

  return { score: Math.min(maxScore, total), evidence };
}

function extractSourceFields(app: ConferenceApplication): {
  sourceFields: ExperienceSourceField[];
  primaryClauses: string[];
  secondaryClauses: string[];
  hasPortfolioUrl: boolean;
} {
  const sourceFields: ExperienceSourceField[] = [];
  const primaryTexts: string[] = [];
  const secondaryTexts: string[] = [];
  let hasPortfolioUrl = false;

  const exp = typeof app.experience === 'string' ? app.experience.trim() : '';
  if (exp) {
    sourceFields.push({ label: 'Previous Experiences', value: exp, kind: 'primary' });
    if (!isPureNegationOrFiller(exp)) primaryTexts.push(exp);
  }

  const stmt = typeof app.statement === 'string' ? app.statement.trim() : '';
  if (stmt) {
    sourceFields.push({ label: 'Personal Statement', value: stmt, kind: 'secondary' });
    if (!isPureNegationOrFiller(stmt)) secondaryTexts.push(stmt);
  }

  const answers = app.answers && typeof app.answers === 'object' ? app.answers : {};
  for (const [key, rawValue] of Object.entries(answers)) {
    if (EXCLUDED_ANSWER_KEYS.has(key) || MEDICAL_KEY_PATTERN.test(key)) continue;
    const val = typeof rawValue === 'string'
      ? rawValue.trim()
      : Array.isArray(rawValue)
        ? rawValue.map((item) => String(item ?? '').trim()).filter(Boolean).join(', ')
        : '';
    if (!val) continue;

    if (key === 'portfolio_url') {
      if (isValidHttpUrl(val)) {
        hasPortfolioUrl = true;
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
      if (!isPureNegationOrFiller(val)) primaryTexts.push(val);
      continue;
    }

    if (key in SECONDARY_ANSWER_LABELS) {
      sourceFields.push({
        label: SECONDARY_ANSWER_LABELS[key],
        value: val,
        kind: 'secondary',
      });
      if (!isPureNegationOrFiller(val)) secondaryTexts.push(val);
    }
  }

  const attachments = Array.isArray(app.attachments) ? app.attachments : [];
  for (const att of attachments) {
    if (att?.file_name) {
      sourceFields.push({ label: 'Uploaded Certificate / Proof', value: att.file_name, kind: 'attachment' });
    }
  }

  const primaryClauses = primaryTexts.flatMap(splitClauses);
  const secondaryClauses = secondaryTexts
    .flatMap(splitClauses)
    .filter((clause) => !/\b(?:i\s+would\s+like\s+to|i\s+want\s+to\s+learn|i\s+hope\s+to|i\s+will\s+try|if\s+(?:selected|accepted|chosen)|would\s+love\s+the\s+chance)\b/i.test(clause));

  return { sourceFields, primaryClauses, secondaryClauses, hasPortfolioUrl };
}

function formatTrackShort(track: ApplicationTrack): string {
  switch (track) {
    case 'security': return 'Security';
    case 'press': return 'Press';
    case 'media': return 'Media';
    case 'volunteers': return 'Volunteers';
    case 'chair': return 'Chair';
    case 'delegate': return 'Delegate';
    default: return 'Relevant';
  }
}

export function evaluateApplicantExperience(
  app: ConferenceApplication
): Omit<RankedApplicantResult, 'rank'> {
  const attachments = Array.isArray(app.attachments) ? app.attachments : [];
  const reviewList = Array.isArray(app.certificate_reviews) ? app.certificate_reviews : [];
  const reviewByKey = new Map<string, CertificateReviewRecord>();
  for (const rev of reviewList) {
    reviewByKey.set(rev.storage_key, rev);
  }

  // Pure deterministic, instant scoring on upload (zero AI, zero external API calls).
  // Valid uploaded certificates count right away! Admins/Heads can optionally mark
  // a document Verified (+15% bonus), Needs Review (0.5x), or Rejected (0 pts).
  const seenHashes = new Set<string>();
  const seenStems = new Set<string>();
  const certificateItems: EvaluatedCertificateItem[] = [];

  let verifiedCertCount = 0;
  let countedCertCount = 0;
  let unverifiedCertCount = 0;
  let rejectedCertCount = 0;
  let needsReviewCertCount = 0;
  let duplicateCertCount = 0;
  let flaggedCertCount = 0;

  const eligibleCerts: Array<{
    item: EvaluatedCertificateItem;
    rawValue: number;
    label: string;
  }> = [];

  const docLeadershipPositions: string[] = [];
  const docAchievements: string[] = [];

  for (const att of attachments) {
    const review = reviewByKey.get(att.storage_key) || null;
    const sha = review?.content_sha256 || null;
    const stem = normalizeAttachmentNameStem(att.file_name);

    const hashDup = Boolean(sha && seenHashes.has(sha));
    const stemDup = Boolean(!sha && stem && stem.length >= 5 && seenStems.has(stem));
    const effectiveDuplicate = Boolean(review?.is_duplicate || hashDup || stemDup);

    if (sha) seenHashes.add(sha);
    if (stem && stem.length >= 5) seenStems.add(stem);

    const fromName = classifyAttachmentFromFilename(att.file_name, app.application_type);
    const detectedType: CertificateType =
      review?.certificate_type && review.certificate_type !== 'other'
        ? review.certificate_type
        : fromName.type;
    const detectedRelevance: CertificateDepartmentRelevance =
      review?.department_relevance || fromName.relevance;
    const relevanceReason = review?.relevance_reason || fromName.relevanceReason;
    const typeLabel = formatCertificateTypeLabel(detectedType);

    const effectiveUnreadable =
      detectedType === 'unreadable' || review?.analysis_status === 'unreadable';

    const flags = Array.isArray(review?.flags) ? review.flags : [];
    const hasQualityFlag =
      effectiveDuplicate ||
      effectiveUnreadable ||
      flags.some((f) =>
        ['unreadable', 'invalid_file_header', 'missing_file', 'questionable', 'shared_file_detected', 'duplicate_content'].includes(f)
      );
    if (hasQualityFlag) flaggedCertCount += 1;
    if (effectiveDuplicate) duplicateCertCount += 1;

    const status = review?.review_status || 'unverified';
    if (status === 'rejected') rejectedCertCount += 1;
    else if (status === 'needs_review') needsReviewCertCount += 1;
    else if (status === 'verified') {
      if (!effectiveDuplicate && !effectiveUnreadable) verifiedCertCount += 1;
    } else {
      unverifiedCertCount += 1;
    }

    // Immediate credit on upload! Only rejected, duplicate, or unreadable files score 0.
    const statusMultiplier =
      status === 'rejected'
        ? 0
        : status === 'needs_review'
          ? 0.5
          : status === 'verified'
            ? 1.15
            : 1.0;

    const countedInScore = status !== 'rejected' && !effectiveDuplicate && !effectiveUnreadable;

    let rawValue = 0;
    if (countedInScore) {
      countedCertCount += 1;
      const base = CERT_BASE_POINTS[detectedType] ?? 7;
      const relMult = RELEVANCE_MULTIPLIER[detectedRelevance] ?? 0.8;
      rawValue = base * relMult * statusMultiplier;

      const labelTitle = review?.achievement_or_position?.trim() || fromName.detectedTitle || typeLabel;
      const orgPart = review?.event_or_org?.trim() ? ` (${review.event_or_org.trim()})` : '';
      const displayLabel = `${labelTitle}${orgPart}`;

      docAchievements.push(status === 'verified' ? `Verified: ${displayLabel}` : displayLabel);

      const isLeadCert =
        detectedType === 'chairing_leadership' ||
        fromName.isLeadership ||
        Boolean(review?.achievement_or_position && LEADERSHIP_CERT_PATTERN.test(review.achievement_or_position));

      if (isLeadCert) {
        docLeadershipPositions.push(displayLabel);
      }
    }

    const item: EvaluatedCertificateItem = {
      attachment: att,
      review,
      effectiveDuplicate,
      effectiveUnreadable,
      countedInScore,
      scoreContribution: 0,
      detectedType,
      detectedRelevance,
      relevanceReason,
      typeLabel,
    };
    certificateItems.push(item);

    if (countedInScore) {
      const statusSuffix =
        status === 'verified'
          ? '[verified]'
          : status === 'needs_review'
            ? '[needs review]'
            : '[uploaded]';
      eligibleCerts.push({
        item,
        rawValue,
        label: `${typeLabel} — ${att.file_name} ${statusSuffix}`,
      });
    }
  }

  // Sort highest-value certificates first and apply diminishing returns so spamming files doesn't win.
  eligibleCerts.sort((a, b) => b.rawValue - a.rawValue);
  let certScoreRaw = 0;
  const certEvidence: string[] = [];
  eligibleCerts.forEach((entry, idx) => {
    const weight = DIMINISHING_WEIGHTS[idx] ?? 0.2;
    const pts = Math.round(entry.rawValue * weight * 10) / 10;
    entry.item.scoreContribution = pts;
    certScoreRaw += pts;
    certEvidence.push(`${entry.label} (+${Math.round(pts)})`);
  });
  const uploadedCertificatesScore = Math.min(
    MAX_SCORES.uploadedCertificates,
    Math.round(certScoreRaw)
  );

  // Extract written non-medical experience (strictly capped at 30 pts)
  const { sourceFields, primaryClauses, secondaryClauses, hasPortfolioUrl } =
    extractSourceFields(app);
  const allClauses = [...primaryClauses, ...secondaryClauses];
  const writtenAchievementsSet = new Set<string>();

  const writtenLeadResult = scoreRuleSet(allClauses, LEADERSHIP_RULES, 7, writtenAchievementsSet);

  // Priority 2: Leadership & Chairing Positions (0–20)
  const uniqueDocLeadership = Array.from(new Set(docLeadershipPositions));
  let leadershipScore = 0;
  const leadershipEvidence: string[] = [];
  const leadershipPositions: string[] = [];
  if (uniqueDocLeadership.length > 0) {
    leadershipScore = Math.min(
      MAX_SCORES.leadership,
      uniqueDocLeadership.length >= 2 ? 20 : 14
    );
    leadershipEvidence.push(...uniqueDocLeadership.slice(0, 4));
    leadershipPositions.push(...uniqueDocLeadership.slice(0, 4));
    if (leadershipScore < MAX_SCORES.leadership && writtenLeadResult.score > 0) {
      leadershipScore = Math.min(MAX_SCORES.leadership, leadershipScore + Math.min(2, writtenLeadResult.score));
    }
  } else if (writtenLeadResult.score > 0) {
    leadershipScore = Math.min(7, writtenLeadResult.score);
    leadershipEvidence.push(...writtenLeadResult.evidence);
    leadershipPositions.push(...writtenLeadResult.evidence);
  }

  // Priority 3: Additional Proof & Supporting Evidence (0–10)
  let additionalProofScore = 0;
  const additionalProofMatched: string[] = [];
  if (countedCertCount >= 3) {
    additionalProofScore += 7;
    additionalProofMatched.push(`${countedCertCount} unique valid certificates uploaded`);
  } else if (countedCertCount === 2) {
    additionalProofScore += 4;
    additionalProofMatched.push('2 unique valid certificates uploaded');
  }
  if (hasPortfolioUrl) {
    additionalProofScore += 3;
    additionalProofMatched.push('Portfolio URL provided');
  }
  additionalProofScore = Math.min(MAX_SCORES.additionalProof, additionalProofScore);

  // Priority 4: Written Experience (0–30 total)
  const munRuleResult = scoreRuleSet(allClauses, MUN_RULES, 8, writtenAchievementsSet);
  const munCountBonus = extractMunCountBonus(allClauses);
  const writtenMunScore = Math.min(10, munRuleResult.score + munCountBonus.bonus);

  const deptRules = DEPARTMENT_RULES[app.application_type] || [];
  const writtenDeptResult = scoreRuleSet(allClauses, deptRules, 10, writtenAchievementsSet);
  let writtenDeptScore = writtenDeptResult.score;
  if (app.application_type === 'media') {
    const gear = typeof app.answers?.media_equipment === 'string' ? app.answers.media_equipment.trim() : '';
    if (
      gear &&
      !isPureNegationOrFiller(gear) &&
      /\b(?:camera|canon|nikon|sony|fuji|lumix|lens|dslr|mirrorless|gimbal|mic|microphone|tripod|drone|gopro)\b/i.test(gear)
    ) {
      writtenDeptScore = Math.min(10, writtenDeptScore + 2);
    }
  }

  const writtenSimilarResult = scoreRuleSet(allClauses, SIMILAR_ACTIVITY_RULES, 5, writtenAchievementsSet);

  let writtenBonusScore = 0;
  const writtenBonusEvidence: string[] = [];
  const duration = extractExperienceDuration(primaryClauses);
  if (duration.bonus > 0 && duration.evidence) {
    writtenBonusScore += duration.bonus;
    writtenBonusEvidence.push(duration.evidence);
  }
  if (
    primaryClauses.some((clause) => {
      const m = CERTIFICATION_PATTERN.exec(clause);
      return Boolean(m && m.index !== undefined && !isClauseNegatedForMatch(clause, m.index));
    })
  ) {
    writtenBonusScore += 2;
    writtenBonusEvidence.push('Training / Certification mentioned');
  }
  writtenBonusScore = Math.min(5, writtenBonusScore);

  const writtenExperienceScore = Math.min(
    MAX_SCORES.writtenExperience,
    writtenMunScore + writtenDeptScore + writtenSimilarResult.score + writtenBonusScore
  );

  const writtenEvidence = [
    ...(munCountBonus.evidence ? [munCountBonus.evidence] : []),
    ...munRuleResult.evidence.slice(0, 2),
    ...writtenDeptResult.evidence.slice(0, 2),
    ...writtenSimilarResult.evidence.slice(0, 2),
    ...writtenBonusEvidence,
  ];

  const breakdown: ExperienceScoreBreakdown = {
    uploadedCertificates: {
      key: 'uploadedCertificates',
      label: 'Uploaded Certificates & Proof',
      score: uploadedCertificatesScore,
      maxScore: MAX_SCORES.uploadedCertificates,
      matchedEvidence: certEvidence,
    },
    leadership: {
      key: 'leadership',
      label: 'Leadership & Chairing Positions',
      score: leadershipScore,
      maxScore: MAX_SCORES.leadership,
      matchedEvidence: leadershipEvidence,
    },
    additionalProof: {
      key: 'additionalProof',
      label: 'Multiple Proof & Portfolio',
      score: additionalProofScore,
      maxScore: MAX_SCORES.additionalProof,
      matchedEvidence: additionalProofMatched,
    },
    writtenExperience: {
      key: 'writtenExperience',
      label: 'Written Experience',
      score: writtenExperienceScore,
      maxScore: MAX_SCORES.writtenExperience,
      matchedEvidence: writtenEvidence,
    },
  };

  const totalScore = Math.min(
    100,
    uploadedCertificatesScore + leadershipScore + additionalProofScore + writtenExperienceScore
  );
  const documentedEvidenceScore =
    uploadedCertificatesScore +
    (uniqueDocLeadership.length > 0 ? Math.min(20, leadershipScore) : 0) +
    additionalProofScore;

  const insufficientInfo =
    totalScore === 0 &&
    countedCertCount === 0 &&
    writtenExperienceScore === 0 &&
    writtenLeadResult.score === 0 &&
    !hasPortfolioUrl;

  const experienceTier: RankedApplicantResult['experienceTier'] = insufficientInfo
    ? 'insufficient'
    : totalScore >= 60
      ? 'strong'
      : totalScore >= 30
        ? 'moderate'
        : 'limited';

  const achievements: string[] = insufficientInfo
    ? []
    : Array.from(new Set([...docAchievements, ...Array.from(writtenAchievementsSet)])).slice(0, 6);

  // Evidence-based summary
  let experienceSummary = 'Insufficient Information';
  if (!insufficientInfo) {
    const parts: string[] = [];
    if (countedCertCount > 0) {
      parts.push(
        `${countedCertCount} certificate${countedCertCount === 1 ? '' : 's'} uploaded` +
          (verifiedCertCount > 0 ? ` (${verifiedCertCount} verified)` : '')
      );
    }
    if (uniqueDocLeadership.length > 0) {
      parts.push(`Leadership: ${uniqueDocLeadership[0]}`);
    }
    if (parts.length < 2 && writtenMunScore > 0) {
      parts.push(`MUN: ${munRuleResult.evidence.slice(0, 2).join(', ') || 'mentioned'}`);
    }
    if (parts.length < 2 && writtenDeptScore > 0) {
      parts.push(`${formatTrackShort(app.application_type)}: ${writtenDeptResult.evidence.slice(0, 2).join(', ')}`);
    }
    if (parts.length === 0 && writtenEvidence.length > 0) {
      parts.push(writtenEvidence.slice(0, 2).join(', '));
    }
    if (parts.length === 0 && rejectedCertCount > 0 && countedCertCount === 0) {
      parts.push('Uploaded files rejected; no valid proof');
    }
    experienceSummary = parts.length > 0 ? parts.join(' · ') : 'Insufficient Information';
  }

  // Transparent ranking reasons
  const rankingReasons: string[] = [];
  if (insufficientInfo) {
    rankingReasons.push(
      'No valid certificates, proof files, or concrete written experience were provided.'
    );
    rankingReasons.push('Placed below applicants with documented or written experience.');
  } else {
    if (uploadedCertificatesScore > 0) {
      rankingReasons.push(
        `Uploaded Certificates & Proof (+${uploadedCertificatesScore}/40): ${countedCertCount} unique valid file${countedCertCount === 1 ? '' : 's'} counted immediately on upload${verifiedCertCount > 0 ? ` (${verifiedCertCount} marked Verified)` : ''}.`
      );
    } else if (attachments.length === 0) {
      rankingReasons.push(
        'No certificates uploaded — ranked from written experience only (capped below documented applicants).'
      );
    }
    if (duplicateCertCount > 0) {
      rankingReasons.push(
        `${duplicateCertCount} duplicate file${duplicateCertCount === 1 ? '' : 's'} excluded from double-counting.`
      );
    }
    if (rejectedCertCount > 0) {
      rankingReasons.push(
        `${rejectedCertCount} rejected document${rejectedCertCount === 1 ? '' : 's'} excluded from score.`
      );
    }
    if (leadershipScore > 0) {
      rankingReasons.push(
        uniqueDocLeadership.length > 0
          ? `Leadership (+${leadershipScore}/20): Supported by uploaded certificate (${uniqueDocLeadership.join(', ')}).`
          : `Leadership (+${leadershipScore}/20): Written experience only (capped at 7 pts without leadership certificate).`
      );
    }
    if (additionalProofScore > 0) {
      rankingReasons.push(
        `Additional Proof (+${additionalProofScore}/10): ${additionalProofMatched.join(', ')}.`
      );
    }
    if (writtenExperienceScore > 0) {
      rankingReasons.push(
        `Written Experience (+${writtenExperienceScore}/30): Based on distinct MUN, departmental, and activity details — not answer length.`
      );
    }
  }

  return {
    application: app,
    totalScore,
    documentedEvidenceScore,
    insufficientInfo,
    experienceTier,
    experienceSummary,
    verifiedCertCount,
    countedCertCount,
    unverifiedCertCount,
    rejectedCertCount,
    needsReviewCertCount,
    duplicateCertCount,
    flaggedCertCount,
    totalUploadedCertCount: attachments.length,
    leadershipPositions,
    achievements,
    rankingReasons,
    breakdown,
    certificateItems,
    sourceFields,
  };
}

export function rankApplicationsByExperience(
  applications: readonly ConferenceApplication[]
): RankedApplicantResult[] {
  const activeApps = applications.filter((app) => app.status !== 'rejected');
  const evaluated = activeApps.map((app) => evaluateApplicantExperience(app));

  evaluated.sort((a, b) => {
    if (a.insufficientInfo !== b.insufficientInfo) {
      return a.insufficientInfo ? 1 : -1;
    }
    if (b.totalScore !== a.totalScore) {
      return b.totalScore - a.totalScore;
    }
    if (b.countedCertCount !== a.countedCertCount) {
      return b.countedCertCount - a.countedCertCount;
    }
    if (b.documentedEvidenceScore !== a.documentedEvidenceScore) {
      return b.documentedEvidenceScore - a.documentedEvidenceScore;
    }
    const timeA = Date.parse(a.application.created_at || '') || 0;
    const timeB = Date.parse(b.application.created_at || '') || 0;
    if (timeA !== timeB) {
      return timeA - timeB;
    }
    return String(a.application.application_code || '').localeCompare(
      String(b.application.application_code || '')
    );
  });

  return evaluated.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}
