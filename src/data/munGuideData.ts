export interface GuideCategory {
  id: string;
  label: string;
  roman: string;
  blurb: string;
}

export interface GuideEntry {
  id: string;
  term: string;
  category: string;
  summary: string;
  details: string[];
  example?: string;
  tip?: string;
  aka?: string[];
  related?: string[];
}

export interface MotionRow {
  motion: string;
  purpose: string;
  typicalVote: string;
  entryId: string;
}

export interface DelegatePhrase {
  situation: string;
  phrase: string;
}

export const GUIDE_DISCLAIMER: string = "Rules of procedure differ between conferences. Everything here describes the common, widely used version of MUN. Always read the specific conference’s rules of procedure and background guide, and follow your chairs if they do something differently.";

export const GUIDE_CATEGORIES: GuideCategory[] = [
  {
    "id": "basics",
    "label": "The Basics",
    "roman": "I",
    "blurb": "What MUN is and the words you will hear on day one."
  },
  {
    "id": "roles",
    "label": "People & Roles",
    "roman": "II",
    "blurb": "Who is in the room and what each person does."
  },
  {
    "id": "documents",
    "label": "Documents",
    "roman": "III",
    "blurb": "The papers you read, write and submit."
  },
  {
    "id": "procedure",
    "label": "Procedure",
    "roman": "IV",
    "blurb": "How a session is run, step by step."
  },
  {
    "id": "motions",
    "label": "Motions",
    "roman": "V",
    "blurb": "The formal requests that move debate forward."
  },
  {
    "id": "resolutions",
    "label": "Resolutions",
    "roman": "VI",
    "blurb": "How ideas become a document the committee votes on."
  },
  {
    "id": "diplomacy",
    "label": "Diplomacy & Skills",
    "roman": "VII",
    "blurb": "Blocs, lobbying, speeches and etiquette."
  }
];

export const GUIDE_ENTRIES: GuideEntry[] = [
  {
    "id": "what-is-mun",
    "term": "Model United Nations (MUN)",
    "category": "basics",
    "summary": "A role-play simulation where students act as diplomats and debate real world problems the way the United Nations does.",
    "details": [
      "In MUN you do not argue your own opinions. You are assigned a country (or sometimes a character or organisation) and you speak, negotiate and vote the way that country would. The goal is to work with other delegates to agree on written solutions.",
      "A typical conference lasts one to four days. You research beforehand, give speeches, negotiate in small groups, write a document together, and vote on it.",
      "You learn public speaking, research, writing, teamwork and negotiation, which is why people enjoy it even if they never plan to become diplomats."
    ],
    "example": "You are assigned Brazil in a committee about ocean plastic. Even if you personally would support a strict global ban, you argue for what Brazil’s government would actually support.",
    "tip": "You do not need to be a great speaker or know politics to start. Most delegates begin as complete beginners.",
    "aka": [
      "MUN",
      "model UN",
      "what is mun"
    ],
    "related": [
      "delegate",
      "committee",
      "country-policy"
    ]
  },
  {
    "id": "conference",
    "term": "Conference",
    "category": "basics",
    "summary": "The whole MUN event, made up of several committees that meet over one or more days.",
    "details": [
      "A conference is organised by a Secretariat. Each delegate joins one committee, and all committees meet at the same time in different rooms. There is usually an opening ceremony and a closing ceremony for everyone.",
      "Within a conference the time is split into sessions (for example Session I on the morning of Day 1)."
    ],
    "related": [
      "secretariat",
      "committee",
      "session"
    ]
  },
  {
    "id": "committee",
    "term": "Committee",
    "category": "basics",
    "summary": "A smaller room of delegates simulating one UN body or other organisation, debating one or more topics.",
    "details": [
      "Each committee has its own topic(s), its own chairs and its own members. A committee might simulate the General Assembly, the Security Council, the World Health Organization, a historical cabinet or a fictional crisis team.",
      "You only debate and vote inside your own committee. What happens in other committees does not affect yours."
    ],
    "example": "DISEC (Disarmament and International Security Committee) debates weapons and security. UNHRC debates human rights.",
    "related": [
      "agenda",
      "general-assembly",
      "security-council",
      "crisis-committee"
    ]
  },
  {
    "id": "agenda",
    "term": "Agenda / Topic",
    "category": "basics",
    "summary": "The issue(s) your committee is there to discuss, such as climate migration or cyber warfare.",
    "details": [
      "Some committees have one topic. Others have two or three, and delegates vote at the start on which one to discuss first. This is called setting the agenda.",
      "Your chairs publish the topics in advance in the background guide so you have time to research."
    ],
    "related": [
      "background-guide",
      "setting-the-agenda"
    ]
  },
  {
    "id": "session",
    "term": "Session",
    "category": "basics",
    "summary": "One block of formal committee time, usually a couple of hours, between breaks.",
    "details": [
      "A conference day is divided into sessions. The chair opens each session, takes attendance and continues the debate where the last session ended."
    ],
    "related": [
      "conference",
      "roll-call"
    ]
  },
  {
    "id": "country-policy",
    "term": "Country Policy (Foreign Policy)",
    "category": "basics",
    "summary": "What your assigned country’s government officially believes and does about the topic.",
    "details": [
      "Everything you say in committee should match your country’s real stance. To find it, research its past votes at the UN, treaties it has signed or refused to sign, statements by its leaders and its relationships with other countries.",
      "Staying in character is what makes MUN realistic. If your country would never support something, you do not support it even if you agree with it personally."
    ],
    "tip": "Start with three questions: Has my country voted on this before? Who are my allies on this topic? Who are my opponents?",
    "aka": [
      "stance",
      "national position",
      "country position",
      "foreign policy"
    ],
    "related": [
      "position-paper",
      "bloc",
      "what-is-mun"
    ]
  },
  {
    "id": "general-assembly",
    "term": "General Assembly (GA)",
    "category": "basics",
    "summary": "The largest UN body, where every member state has one vote. It makes recommendations, not binding laws.",
    "details": [
      "In MUN, GA-style committees (often called DISEC, SOCHUM, ECOFIN and so on, matching the real six main committees) have many delegates and usually write resolutions that \"urge\", \"recommend\" and \"encourage\" rather than \"demand\"."
    ],
    "related": [
      "security-council",
      "resolution",
      "committee"
    ]
  },
  {
    "id": "security-council",
    "term": "Security Council (UNSC)",
    "category": "basics",
    "summary": "A small committee focused on peace and security, with five permanent members who hold veto power.",
    "details": [
      "The real Security Council has 15 members: five permanent (China, France, Russia, the United Kingdom, the United States) and ten elected for two-year terms. It can issue binding decisions, so MUN versions of it are usually smaller and more intense.",
      "A resolution only passes if enough members vote yes and none of the five permanent members votes no."
    ],
    "related": [
      "veto",
      "general-assembly",
      "committee"
    ]
  },
  {
    "id": "veto",
    "term": "Veto",
    "category": "basics",
    "summary": "The power of the five permanent Security Council members to block a resolution by voting no.",
    "details": [
      "Even if every other member votes yes, one \"no\" from a permanent member stops the resolution. Abstaining is not a veto.",
      "Veto power only exists in committees that copy the Security Council’s rules. In most other committees it does not exist."
    ],
    "related": [
      "security-council",
      "voting-procedure"
    ]
  },
  {
    "id": "crisis-committee",
    "term": "Crisis Committee",
    "category": "basics",
    "summary": "A fast-moving committee where new emergencies are announced during the conference and delegates respond immediately.",
    "details": [
      "Instead of writing one long resolution, crisis delegates usually write short directives (specific orders or actions) and often play individual characters such as ministers or generals rather than countries.",
      "A behind-the-scenes team called the crisis staff or back room decides how the world reacts to your actions."
    ],
    "related": [
      "directive",
      "committee"
    ]
  },
  {
    "id": "secretariat",
    "term": "Secretariat",
    "category": "basics",
    "summary": "The team of organisers who plan and run the whole conference.",
    "details": [
      "The Secretariat is led by the Secretary-General. It recruits chairs, writes the schedule, handles registration and solves problems on the day."
    ],
    "related": [
      "secretary-general",
      "conference"
    ]
  },
  {
    "id": "delegate",
    "term": "Delegate",
    "category": "roles",
    "summary": "A student representing a country (or character) in committee. That is you.",
    "details": [
      "Delegates research, give speeches, negotiate with each other, write documents and vote. You are addressed by your country name, for example \"the delegate of Japan\", not by your real name."
    ],
    "related": [
      "delegation",
      "what-is-mun"
    ]
  },
  {
    "id": "delegation",
    "term": "Delegation",
    "category": "roles",
    "summary": "A group of students from the same school or team attending together, or the set of delegates representing one country across committees.",
    "details": [
      "Some conferences let a school bring a delegation and assign it several countries. Each member then sits in a different committee as that country.",
      "A \"double delegation\" means two students share one country in the same committee."
    ],
    "related": [
      "delegate",
      "conference"
    ]
  },
  {
    "id": "chair",
    "term": "Chair",
    "category": "roles",
    "summary": "The person running your committee. They control the debate, enforce the rules and keep everyone on time.",
    "details": [
      "Chairs recognise speakers, rule on points and motions, count votes, and score or give feedback to delegates. They are usually experienced MUN students or teachers who know the rules of procedure well.",
      "Address the chair respectfully, for example \"Honourable Chair\" or \"Madam/Mister Chair\", depending on the conference."
    ],
    "tip": "If you are confused about procedure, it is completely fine to politely ask the chair. Chairs prefer a question to a mistake.",
    "aka": [
      "president",
      "moderator",
      "chairperson"
    ],
    "related": [
      "dais",
      "chair-report",
      "rapporteur"
    ]
  },
  {
    "id": "dais",
    "term": "Dais",
    "category": "roles",
    "summary": "The front desk of the room, and a name for the team of chairs sitting there.",
    "details": [
      "People say \"address the dais\" or \"send a note to the dais\" to mean the chairs. The dais can include a head chair, a vice or co-chair and a rapporteur."
    ],
    "related": [
      "chair",
      "rapporteur"
    ]
  },
  {
    "id": "rapporteur",
    "term": "Rapporteur",
    "category": "roles",
    "summary": "A member of the dais who keeps the speakers list, takes notes and records votes.",
    "details": [
      "Not every committee has one. When it does, the rapporteur helps the chair with attendance, the speakers list and paperwork."
    ],
    "related": [
      "dais",
      "speakers-list"
    ]
  },
  {
    "id": "secretary-general",
    "term": "Secretary-General (SG)",
    "category": "roles",
    "summary": "The student leader in charge of the whole conference.",
    "details": [
      "The Secretary-General represents the conference, gives the opening and closing speeches and leads the Secretariat team."
    ],
    "related": [
      "secretariat",
      "conference"
    ]
  },
  {
    "id": "observer",
    "term": "Observer",
    "category": "roles",
    "summary": "A participant that can speak but not vote, such as the Vatican (Holy See), Palestine or certain organisations.",
    "details": [
      "Observers can give speeches and join negotiations like normal delegates but cannot vote on substantive matters such as resolutions."
    ],
    "related": [
      "present-and-voting",
      "voting-procedure"
    ]
  },
  {
    "id": "background-guide",
    "term": "Background Guide",
    "category": "documents",
    "summary": "A document written by the chairs that explains the committee and the topics so delegates can start researching.",
    "details": [
      "It usually covers the history of the issue, the current situation, past UN actions, key terms, questions a resolution should answer and suggestions for further reading.",
      "It is the single most important thing to read before the conference."
    ],
    "aka": [
      "study guide",
      "topic guide",
      "committee guide",
      "chair report"
    ],
    "tip": "Read it twice: once to understand the topic, once to collect questions about how your country fits in.",
    "related": [
      "chair-report",
      "position-paper",
      "agenda"
    ]
  },
  {
    "id": "chair-report",
    "term": "Chair Report",
    "category": "documents",
    "summary": "The chairs’ written overview of a topic, giving delegates the facts and framing they need before the conference.",
    "details": [
      "Many conferences call this the background guide or study guide. Some use \"chair report\" for the written overview and \"background guide\" for a longer file, while others use the two names interchangeably.",
      "In every version, its job is the same: to give delegates a common, neutral starting point. It does not tell you what your country should say. That is your research."
    ],
    "tip": "Check the exact name your conference uses. If you are unsure, ask your chair what they mean.",
    "aka": [
      "chair’s report",
      "chairs report",
      "topic overview"
    ],
    "related": [
      "background-guide",
      "chair",
      "position-paper"
    ]
  },
  {
    "id": "position-paper",
    "term": "Position Paper",
    "category": "documents",
    "summary": "A short document (usually one page) stating your country’s position on each topic and what it wants the committee to do.",
    "details": [
      "Most conferences require you to submit one before the event. Chairs use it to see how prepared you are, and it is often counted towards awards.",
      "A good structure has three parts per topic: (1) background and how the issue affects your country, (2) your country’s past actions and policy, and (3) specific solutions you will propose.",
      "It is written in the third person and in formal language, for example \"The Republic of Kenya believes...\" not \"I think...\"."
    ],
    "example": "Opening line: \"The Federative Republic of Brazil recognises ocean plastic pollution as a threat to coastal economies and marine biodiversity, and has supported regional cleanup initiatives since 2015.\"",
    "tip": "Use real facts, cite your sources, and end with concrete solutions. Vague papers are the most common mistake.",
    "aka": [
      "position statement",
      "country paper",
      "policy paper",
      "pp"
    ],
    "related": [
      "country-policy",
      "background-guide",
      "opening-speech"
    ]
  },
  {
    "id": "resolution",
    "term": "Resolution",
    "category": "documents",
    "summary": "The formal document a committee votes on. It lists the problem and the actions the committee recommends.",
    "details": [
      "A resolution is one long sentence split into clauses. It begins with preambulatory clauses that set the scene and continues with operative clauses that say what should be done.",
      "Delegates first write a working paper, which becomes a draft resolution once it has enough sponsors and signatories and the chair approves it. If a majority votes yes, it becomes a resolution."
    ],
    "tip": "The strongest resolutions are specific: who does what, with what money, by when.",
    "related": [
      "working-paper",
      "draft-resolution",
      "preambulatory-clause",
      "operative-clause"
    ]
  },
  {
    "id": "working-paper",
    "term": "Working Paper",
    "category": "documents",
    "summary": "An early, informal draft of ideas that a bloc writes before it becomes a formal draft resolution.",
    "details": [
      "Working papers have no strict format. They are used to collect ideas and gather support. Once chairs approve the format and enough countries sign on, a working paper can be introduced as a draft resolution."
    ],
    "related": [
      "draft-resolution",
      "bloc",
      "resolution"
    ]
  },
  {
    "id": "draft-resolution",
    "term": "Draft Resolution",
    "category": "documents",
    "summary": "A working paper that has been approved by the chairs and introduced to the committee for debate and voting.",
    "details": [
      "It must follow the formal resolution format, list its sponsors and signatories, and be introduced with a motion. After that, the committee debates it and may amend it before voting."
    ],
    "related": [
      "working-paper",
      "sponsor",
      "signatory",
      "amendment"
    ]
  },
  {
    "id": "preambulatory-clause",
    "term": "Preambulatory Clause",
    "category": "documents",
    "summary": "An opening clause that explains why the resolution exists. It states facts and past actions, and does not demand anything.",
    "details": [
      "Preambulatory clauses start with an italicised or underlined phrase and end with a comma. Common starters include: Recalling, Noting with concern, Recognising, Alarmed by, Reaffirming, Bearing in mind, Deeply concerned, Aware of.",
      "They cannot be amended once the draft has been introduced."
    ],
    "example": "Noting with concern that more than eight million tonnes of plastic enter the oceans each year,",
    "related": [
      "operative-clause",
      "resolution"
    ]
  },
  {
    "id": "operative-clause",
    "term": "Operative Clause",
    "category": "documents",
    "summary": "A numbered clause that states what action the committee recommends or demands.",
    "details": [
      "Operative clauses start with an action verb such as Calls upon, Encourages, Urges, Requests, Recommends, Establishes, Condemns, Decides. They are numbered, and each ends with a semicolon except the last, which ends with a full stop.",
      "Sub-clauses (a, b, c) can be used to give detail."
    ],
    "example": "1. Calls upon all Member States to reduce single-use plastics by 50 percent before 2035;",
    "tip": "A General Assembly committee can only recommend. Only bodies like the Security Council can \"decide\" or \"demand\". Match your verb to your committee’s power.",
    "related": [
      "preambulatory-clause",
      "resolution",
      "amendment"
    ]
  },
  {
    "id": "sponsor",
    "term": "Sponsor",
    "category": "documents",
    "summary": "A country that helped write the draft resolution and fully supports it.",
    "details": [
      "Sponsors are the authors. They defend the draft in debate, answer questions about it and decide whether to accept friendly amendments. Most conferences require a minimum number of sponsors and signatories before a draft can be introduced."
    ],
    "related": [
      "signatory",
      "draft-resolution",
      "friendly-amendment"
    ]
  },
  {
    "id": "signatory",
    "term": "Signatory",
    "category": "documents",
    "summary": "A country that signs a draft resolution just to see it debated, not necessarily because it agrees.",
    "details": [
      "Signing means \"I want this discussed\". It does not force you to vote yes later. Signatories help a draft reach the minimum support it needs to be introduced."
    ],
    "tip": "Sign drafts you are curious about. You can still vote against them.",
    "related": [
      "sponsor",
      "draft-resolution"
    ]
  },
  {
    "id": "directive",
    "term": "Directive",
    "category": "documents",
    "summary": "A short written order used in crisis committees to take a specific action.",
    "details": [
      "Directives are usually a few lines long and say who does what. They are sent to the crisis staff or voted on by the committee, and the results appear in the next update."
    ],
    "related": [
      "crisis-committee"
    ]
  },
  {
    "id": "amendment",
    "term": "Amendment",
    "category": "documents",
    "summary": "A change to the operative clauses of a draft resolution proposed after it has been introduced.",
    "details": [
      "Amendments can add, remove or change an operative clause. They come in two types: friendly and unfriendly."
    ],
    "related": [
      "friendly-amendment",
      "unfriendly-amendment",
      "draft-resolution"
    ]
  },
  {
    "id": "friendly-amendment",
    "term": "Friendly Amendment",
    "category": "documents",
    "summary": "An amendment that all the sponsors agree with, so it is added without a vote.",
    "details": [
      "Once every sponsor approves it, the chair simply adds it to the draft resolution."
    ],
    "related": [
      "unfriendly-amendment",
      "sponsor",
      "amendment"
    ]
  },
  {
    "id": "unfriendly-amendment",
    "term": "Unfriendly Amendment",
    "category": "documents",
    "summary": "An amendment that at least one sponsor disagrees with, so the committee must vote on it.",
    "details": [
      "It needs enough signatories to be introduced. The committee may hold a short debate, then vote. If it passes, it becomes part of the draft."
    ],
    "related": [
      "friendly-amendment",
      "amendment",
      "voting-procedure"
    ]
  },
  {
    "id": "rules-of-procedure",
    "term": "Rules of Procedure (RoP)",
    "category": "procedure",
    "summary": "The set of rules that decides who can speak, when, and how decisions are made in committee.",
    "details": [
      "Every conference publishes its own RoP. They cover how motions work, how long speeches last, how much support is needed to pass things, and what points are allowed."
    ],
    "tip": "Read the RoP once before your first session and keep a one-page summary beside you.",
    "aka": [
      "RoP",
      "rules",
      "parliamentary procedure"
    ],
    "related": [
      "motion",
      "point-of-order"
    ]
  },
  {
    "id": "roll-call",
    "term": "Roll Call",
    "category": "procedure",
    "summary": "The chair reads the country names aloud to record who is present at the start of a session.",
    "details": [
      "When your country is called you respond with either \"Present\" or \"Present and Voting\". The difference matters later when it comes to voting."
    ],
    "related": [
      "present-and-voting",
      "quorum"
    ]
  },
  {
    "id": "present-and-voting",
    "term": "Present vs. Present and Voting",
    "category": "procedure",
    "summary": "Two answers at roll call: \"Present\" lets you abstain on substantive votes, \"Present and Voting\" means you must vote yes or no.",
    "details": [
      "A delegate who says \"Present and Voting\" cannot abstain on resolutions. Delegates who say \"Present\" can abstain. Some conferences also let you change to \"Present and Voting\" later."
    ],
    "tip": "If you are not sure what your country will do, \"Present\" gives you freedom to abstain.",
    "related": [
      "roll-call",
      "abstain",
      "voting-procedure"
    ]
  },
  {
    "id": "quorum",
    "term": "Quorum",
    "category": "procedure",
    "summary": "The minimum number of delegates that must be in the room for the committee to hold a session.",
    "details": [
      "It is often one third of members for debate to start and half plus one for voting on resolutions, but this differs between conferences."
    ],
    "related": [
      "roll-call",
      "simple-majority"
    ]
  },
  {
    "id": "setting-the-agenda",
    "term": "Setting the Agenda",
    "category": "procedure",
    "summary": "The first vote of a committee, deciding which topic to discuss first when there is more than one.",
    "details": [
      "A delegate makes a motion to set the agenda to topic A or topic B. After a few speeches for and against, the committee votes. The topic that wins is debated first."
    ],
    "related": [
      "agenda",
      "motion-to-set-the-agenda"
    ]
  },
  {
    "id": "speakers-list",
    "term": "Speakers List",
    "category": "procedure",
    "summary": "The queue of delegates waiting to give a formal speech, in the order they asked.",
    "details": [
      "The list is open at the start of debate. You raise your placard to be added. Speeches are timed, usually 60 to 90 seconds. When the list is empty, debate on that topic ends."
    ],
    "tip": "Get on the list early. Speeches at the start set the tone, and late speeches are heard by a tired room.",
    "aka": [
      "general speakers list",
      "GSL",
      "formal debate"
    ],
    "related": [
      "yield",
      "rapporteur",
      "opening-speech"
    ]
  },
  {
    "id": "yield",
    "term": "Yield",
    "category": "procedure",
    "summary": "Giving away any time you have left after your speech.",
    "details": [
      "There are three common yields: yield to another delegate (they use the time), yield to questions (other delegates ask you questions, and your answers use your time) and yield to the chair (the time is given up)."
    ],
    "example": "\"The delegate of Brazil yields the floor to questions\" or \"yields her time to the delegate of Chile.\"",
    "related": [
      "speakers-list",
      "point-of-information"
    ]
  },
  {
    "id": "point-of-order",
    "term": "Point of Order",
    "category": "procedure",
    "summary": "A way to tell the chair that a rule of procedure has been broken or applied wrongly.",
    "details": [
      "Use it only when the rules are not being followed, such as a speaker going over time or a vote being counted incorrectly. It is not for asking questions about the topic."
    ],
    "example": "\"Point of order. The speaker has exceeded their time.\"",
    "related": [
      "point-of-inquiry",
      "point-of-personal-privilege",
      "rules-of-procedure"
    ]
  },
  {
    "id": "point-of-inquiry",
    "term": "Point of Parliamentary Inquiry",
    "category": "procedure",
    "summary": "A question to the chair about the rules or what is happening right now.",
    "details": [
      "Use it when you are lost or you want to know how a procedure works, for example \"What happens if my motion fails?\" It cannot interrupt a speaker."
    ],
    "aka": [
      "point of inquiry",
      "parliamentary inquiry"
    ],
    "related": [
      "point-of-order",
      "chair"
    ]
  },
  {
    "id": "point-of-personal-privilege",
    "term": "Point of Personal Privilege",
    "category": "procedure",
    "summary": "A request to fix something that stops you from taking part, like a speaker you cannot hear or a room that is too cold.",
    "details": [
      "It is the only point that may interrupt a speaker, so use it only for real problems. It is not for opinions or complaints about other delegates."
    ],
    "example": "\"Point of personal privilege. Could the speaker please use the microphone?\"",
    "related": [
      "point-of-order"
    ]
  },
  {
    "id": "point-of-information",
    "term": "Point of Information",
    "category": "procedure",
    "summary": "A question to a speaker about what they just said, asked after they yield to questions.",
    "details": [
      "Keep it short and phrased as a question. Remember that it is a question, not a speech. Good questions challenge a delegate’s facts or ask how their idea would work."
    ],
    "example": "\"Given that your plan needs funding, which countries will pay for it?\"",
    "related": [
      "yield",
      "right-of-reply"
    ]
  },
  {
    "id": "right-of-reply",
    "term": "Right of Reply",
    "category": "procedure",
    "summary": "A request to respond when another delegate insults your country or its honour.",
    "details": [
      "It is for serious personal or national insults, not for disagreeing with someone’s argument. The chair decides whether to grant it and may limit the reply to a short time."
    ],
    "related": [
      "point-of-personal-privilege",
      "diplomatic-language"
    ]
  },
  {
    "id": "voting-procedure",
    "term": "Voting Procedure",
    "category": "procedure",
    "summary": "The formal vote on a draft resolution or amendment, held after debate has closed.",
    "details": [
      "During voting, nobody may enter or leave the room and no notes are passed. Delegates vote yes, no or abstain by raising their placards. Some conferences also allow \"yes with rights\" or \"no with rights\" so you can explain your vote afterwards.",
      "A roll call vote can be requested, where each country is called alphabetically and answers out loud."
    ],
    "related": [
      "simple-majority",
      "two-thirds-majority",
      "abstain",
      "division-of-the-question"
    ]
  },
  {
    "id": "simple-majority",
    "term": "Simple Majority",
    "category": "procedure",
    "summary": "More than half of the members who are present and voting must say yes.",
    "details": [
      "It is the standard threshold for most motions and for resolutions in most committees. Abstentions usually do not count."
    ],
    "example": "20 members present and voting means 11 votes are needed.",
    "related": [
      "two-thirds-majority",
      "abstain"
    ]
  },
  {
    "id": "two-thirds-majority",
    "term": "Two-Thirds Majority",
    "category": "procedure",
    "summary": "At least two out of every three members present and voting must say yes.",
    "details": [
      "It is used for important or irreversible decisions, such as closing debate in some rules, or in committees that require a higher bar for resolutions."
    ],
    "example": "21 members present and voting means 14 yes votes are needed.",
    "related": [
      "simple-majority",
      "voting-procedure"
    ]
  },
  {
    "id": "abstain",
    "term": "Abstain",
    "category": "procedure",
    "summary": "To choose neither yes nor no during a vote.",
    "details": [
      "Abstaining is only allowed for delegates who said \"Present\" at roll call. It signals that your country does not oppose the resolution but is not ready to support it either."
    ],
    "related": [
      "present-and-voting",
      "voting-procedure"
    ]
  },
  {
    "id": "division-of-the-question",
    "term": "Division of the Question",
    "category": "procedure",
    "summary": "A request to vote on parts of a resolution separately instead of voting on the whole thing at once.",
    "details": [
      "It is used when a delegate likes most of a draft but not one clause. The committee votes first on whether to divide it. If the motion passes, each part is voted on, and only the parts that pass go into the final resolution."
    ],
    "related": [
      "voting-procedure",
      "operative-clause"
    ]
  },
  {
    "id": "motion",
    "term": "Motion",
    "category": "motions",
    "summary": "A formal request made by a delegate to do something specific, such as start a discussion or end debate.",
    "details": [
      "The chair first asks for motions, then lets the committee vote. The most disruptive motion is usually voted on first. Passing a motion needs a simple majority unless the rules say otherwise.",
      "A common format is: \"Motion to [do something] for [amount of time]\". Many motions need you to say how long it should last."
    ],
    "tip": "Do not make motions just to speak. Make motions that help your bloc, and watch what others are proposing.",
    "related": [
      "moderated-caucus",
      "unmoderated-caucus",
      "motion-to-close-debate"
    ]
  },
  {
    "id": "moderated-caucus",
    "term": "Moderated Caucus",
    "category": "motions",
    "summary": "A short, structured debate on a narrow sub-topic, where the chair calls on speakers one at a time.",
    "details": [
      "The delegate proposing it states the total time, the time per speaker and the sub-topic. For example: \"Motion for a ten minute moderated caucus with 45 seconds per speaker on funding mechanisms.\"",
      "It is faster and more focused than the general speakers list. Delegates raise their placards and the chair chooses who speaks."
    ],
    "tip": "Propose a sub-topic your country has something to say about. Being the first speaker lets you frame the discussion.",
    "aka": [
      "mod",
      "mod caucus",
      "moderated"
    ],
    "related": [
      "unmoderated-caucus",
      "motion",
      "speakers-list"
    ]
  },
  {
    "id": "unmoderated-caucus",
    "term": "Unmoderated Caucus",
    "category": "motions",
    "summary": "A break from formal debate where delegates get up, walk around and talk to each other freely.",
    "details": [
      "This is when blocs form, ideas are traded and working papers are written. There are no formal speeches. The proposer says how long it should last, for example 15 minutes."
    ],
    "tip": "Move around and talk to many delegates. Do not stay in one corner with friends.",
    "aka": [
      "unmod",
      "unmoderated",
      "informal caucus"
    ],
    "related": [
      "moderated-caucus",
      "bloc",
      "lobbying"
    ]
  },
  {
    "id": "motion-to-set-the-agenda",
    "term": "Motion to Set the Agenda",
    "category": "motions",
    "summary": "A motion at the start of the committee that picks which topic gets debated first.",
    "details": [
      "It is normally the first motion of the conference. The committee hears a couple of speeches for and against and then votes."
    ],
    "related": [
      "setting-the-agenda",
      "agenda"
    ]
  },
  {
    "id": "motion-to-close-debate",
    "term": "Motion to Close Debate",
    "category": "motions",
    "summary": "A motion to stop discussing and move to voting on the draft resolutions.",
    "details": [
      "Because it ends discussion, it often needs a two-thirds majority and the chair may allow a few speakers against it first. When it passes, the committee goes straight into voting procedure."
    ],
    "tip": "Only propose it when your bloc has the votes and time is running out.",
    "aka": [
      "close debate",
      "move to voting"
    ],
    "related": [
      "voting-procedure",
      "motion"
    ]
  },
  {
    "id": "motion-to-introduce",
    "term": "Motion to Introduce a Draft Resolution",
    "category": "motions",
    "summary": "A motion to formally bring an approved draft resolution to the floor for discussion.",
    "details": [
      "It can be made once the chairs have approved the draft. After it passes, the sponsors present the draft and the committee debates it."
    ],
    "related": [
      "draft-resolution",
      "sponsor"
    ]
  },
  {
    "id": "motion-to-suspend",
    "term": "Motion to Suspend / Adjourn",
    "category": "motions",
    "summary": "Suspending pauses the meeting for a break (like lunch). Adjourning ends the session until the next one.",
    "details": [
      "Suspend for a short break within the day. Adjourn at the end of the day or at the end of the conference."
    ],
    "related": [
      "session",
      "motion"
    ]
  },
  {
    "id": "motion-to-table",
    "term": "Motion to Table / Reconsider",
    "category": "motions",
    "summary": "Tabling puts a topic or document on hold. Reconsidering re-opens a decision that was already made.",
    "details": [
      "Both are rarely used, and many conferences limit or ban them. They usually need a high majority."
    ],
    "related": [
      "motion",
      "two-thirds-majority"
    ]
  },
  {
    "id": "resolution-lifecycle",
    "term": "From Idea to Resolution",
    "category": "resolutions",
    "summary": "The usual path a solution takes: research, negotiate, write, approve, debate, vote.",
    "details": [
      "First delegates give speeches and learn who agrees with them. Then, in unmoderated caucuses, blocs form and write a working paper. After chair approval it is introduced as a draft resolution. The committee debates and may amend it, and finally votes. If it gets enough votes it becomes a resolution."
    ],
    "tip": "Start talking to other delegates in the first hour. The blocs formed early usually write the resolutions that pass.",
    "related": [
      "working-paper",
      "draft-resolution",
      "resolution",
      "bloc"
    ]
  },
  {
    "id": "resolution-format",
    "term": "How a Resolution Looks",
    "category": "resolutions",
    "summary": "A heading, a list of preambulatory clauses, then numbered operative clauses.",
    "details": [
      "The heading names the committee, the topic, the sponsors and signatories. Preambulatory clauses follow, each ending with a comma. Operative clauses come next, numbered and ending with a semicolon, and the last one ends with a full stop.",
      "The whole resolution is technically a single sentence."
    ],
    "example": "Committee: General Assembly. Topic: Ocean Plastic. Sponsors: Brazil, Kenya. Signatories: Norway, Japan. Preambulatory clause: Recalling ... Operative clause: 1. Calls upon ...",
    "related": [
      "preambulatory-clause",
      "operative-clause",
      "sponsor"
    ]
  },
  {
    "id": "bloc",
    "term": "Bloc",
    "category": "resolutions",
    "summary": "A group of countries that share similar views and work together on a resolution.",
    "details": [
      "Blocs often form around regions (like the African Union), alliances (like NATO), or shared interests (like oil exporters). A committee usually has two to four main blocs and each writes its own working paper.",
      "Blocs are also how you win votes. Your resolution needs a majority, so you need friends."
    ],
    "tip": "Join a bloc where your country has real influence. Being a leader in a small bloc is better than being a follower in a big one.",
    "aka": [
      "alliance",
      "group",
      "coalition"
    ],
    "related": [
      "lobbying",
      "merging",
      "unmoderated-caucus"
    ]
  },
  {
    "id": "merging",
    "term": "Merging",
    "category": "resolutions",
    "summary": "Combining two similar working papers or drafts into one so that more countries support a single document.",
    "details": [
      "Merging avoids splitting the vote and gives both blocs shared credit. Chairs often encourage it when drafts overlap."
    ],
    "related": [
      "bloc",
      "working-paper",
      "lobbying"
    ]
  },
  {
    "id": "lobbying",
    "term": "Lobbying",
    "category": "resolutions",
    "summary": "Talking to other delegates, mostly in unmoderated caucuses, to persuade them to support your ideas.",
    "details": [
      "Good lobbying is listening first: find out what each country needs, then show how your idea helps them. It is how most resolutions get their sponsors and signatories."
    ],
    "related": [
      "unmoderated-caucus",
      "bloc",
      "signatory"
    ]
  },
  {
    "id": "opening-speech",
    "term": "Opening Speech",
    "category": "diplomacy",
    "summary": "Your first speech in committee, stating your country’s position on the topic.",
    "details": [
      "It lasts about one minute. A simple structure works well: a hook (a fact or a question), your country’s position, one or two solutions, and an invitation to cooperate."
    ],
    "example": "\"Honourable Chair, fellow delegates. Every minute, a truckload of plastic enters our oceans. Kenya has banned plastic bags since 2017 and calls on all nations to follow.\"",
    "tip": "Say who you want to work with. It is the fastest way to attract allies.",
    "related": [
      "position-paper",
      "speakers-list",
      "lobbying"
    ]
  },
  {
    "id": "diplomatic-language",
    "term": "Diplomatic Language",
    "category": "diplomacy",
    "summary": "A formal, polite way of speaking that avoids insults and refers to others by country.",
    "details": [
      "Refer to yourself as \"this delegation\" or by your country name instead of \"I\". Call others \"the delegate of ...\". Disagree politely: \"My delegation respectfully disagrees...\" instead of \"That is wrong\"."
    ],
    "related": [
      "right-of-reply",
      "mun-etiquette"
    ]
  },
  {
    "id": "mun-etiquette",
    "term": "MUN Etiquette & Dress Code",
    "category": "diplomacy",
    "summary": "The expected behaviour: dress formally, be respectful, stay on topic, and use placards properly.",
    "details": [
      "Western business attire is the usual dress code (suit, blazer, formal shirt or equivalent). Raise your placard to speak, do not interrupt, do not use your phone during formal debate and thank the chair when recognised.",
      "Notes can be passed through the chairs or admin staff. Keep them professional."
    ],
    "related": [
      "diplomatic-language",
      "chair"
    ]
  },
  {
    "id": "placard",
    "term": "Placard",
    "category": "diplomacy",
    "summary": "The card with your country’s name that you raise to speak, to vote or to make a motion.",
    "details": [
      "Keep it visible on your desk. Raising it is how you signal the chair. Wave it only to make a point or a motion."
    ],
    "related": [
      "speakers-list",
      "voting-procedure"
    ]
  },
  {
    "id": "research",
    "term": "How to Research Your Country",
    "category": "diplomacy",
    "summary": "A simple checklist for turning a country name into a clear stance.",
    "details": [
      "Start with the background guide, then check: your country’s UN voting record, official government statements, treaties it signed, major news about it and the topic, and facts such as population, economy and region.",
      "Note down a few allies, a few opponents and two or three real, specific solutions you can propose."
    ],
    "tip": "Reliable sources: the UN website and UN Digital Library, your country’s foreign ministry, major news outlets, and reports from organisations like the World Bank and WHO.",
    "related": [
      "country-policy",
      "position-paper"
    ]
  }
];

export const GUIDE_MOTIONS: MotionRow[] = [
  {
    "motion": "Set the agenda",
    "purpose": "Choose which topic is debated first",
    "typicalVote": "Simple majority",
    "entryId": "motion-to-set-the-agenda"
  },
  {
    "motion": "Moderated caucus",
    "purpose": "Short, focused debate on a sub-topic",
    "typicalVote": "Simple majority",
    "entryId": "moderated-caucus"
  },
  {
    "motion": "Unmoderated caucus",
    "purpose": "Free talking time to form blocs and write papers",
    "typicalVote": "Simple majority",
    "entryId": "unmoderated-caucus"
  },
  {
    "motion": "Introduce a draft resolution",
    "purpose": "Bring an approved draft to the floor",
    "typicalVote": "Simple majority (or none if chair approves)",
    "entryId": "motion-to-introduce"
  },
  {
    "motion": "Close debate",
    "purpose": "Stop talking and move to voting",
    "typicalVote": "Two-thirds majority (often)",
    "entryId": "motion-to-close-debate"
  },
  {
    "motion": "Division of the question",
    "purpose": "Vote on parts of a draft separately",
    "typicalVote": "Simple majority",
    "entryId": "division-of-the-question"
  },
  {
    "motion": "Suspend / adjourn",
    "purpose": "Take a break or end the session",
    "typicalVote": "Simple majority",
    "entryId": "motion-to-suspend"
  }
];

export const GUIDE_PHRASES: DelegatePhrase[] = [
  {
    "situation": "Answering roll call",
    "phrase": "\"Present and Voting.\""
  },
  {
    "situation": "Starting a speech",
    "phrase": "\"Honourable Chair, distinguished delegates...\""
  },
  {
    "situation": "Making a motion",
    "phrase": "\"The delegate of [country] moves for a ten minute moderated caucus, 45 seconds per speaker, on funding.\""
  },
  {
    "situation": "Giving up your time",
    "phrase": "\"The delegate yields the floor to questions.\""
  },
  {
    "situation": "Asking a speaker a question",
    "phrase": "\"Point of information: how will your plan be funded?\""
  },
  {
    "situation": "Fixing a rules problem",
    "phrase": "\"Point of order. The speaker has exceeded their time.\""
  },
  {
    "situation": "Disagreeing politely",
    "phrase": "\"My delegation respectfully disagrees, because...\""
  }
];

export const GUIDE_BEGINNER_PATH: string[] = [
  "what-is-mun",
  "committee",
  "country-policy",
  "position-paper",
  "speakers-list",
  "moderated-caucus",
  "bloc",
  "resolution"
];
