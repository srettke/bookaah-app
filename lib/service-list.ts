/**
 * The built-in list of services and acronyms (scope v1.6, section 4.4.1). Users build their
 * services from it; clients use these words in their texts, so the AI matches on them too.
 * Keys are stable: services store them, so never change or reuse a key.
 */

export const AU_STATES = ["WA", "NT", "SA", "QLD", "NSW", "ACT", "VIC", "TAS"] as const;
export type AuState = (typeof AU_STATES)[number];

export function isAuState(v: unknown): v is AuState {
  return typeof v === "string" && (AU_STATES as readonly string[]).includes(v);
}

/**
 * Where services without protection are an offence, so they are switched off for bookings there
 * (scope 4.4 and 16). The ACT is confirmed; the lawyer may add more.
 */
export const NO_PROTECTION_BLOCKED_STATES: readonly AuState[] = ["ACT"];

export interface ListItem {
  key: string;
  category: string;
  name: string;
  /** Acronyms and the words clients use, as in the scope's list. */
  words: readonly string[];
  noProtection: boolean;
  /** How the item is written on cards and bookings, e.g. "DFK". */
  label: string;
  /** Shown under the item, e.g. "Agreed in advance". */
  note?: string;
}

type Row = [
  key: string,
  name: string,
  words: string[],
  opts?: { flag?: boolean; label?: string; note?: string },
];

const CATEGORIES: [string, Row[]][] = [
  [
    "Kissing",
    [
      ["light_kissing", "Light kissing", ["LFK", "kissing", "pecks"], { label: "Kissing" }],
      ["deep_french_kissing", "Deep French kissing", ["DFK", "FK", "French kissing"]],
    ],
  ],
  [
    "Oral",
    [
      ["oral_with_protection", "Oral with protection", ["CBJ", "OWC", "covered oral"]],
      [
        "oral_without_protection",
        "Oral without protection",
        ["BBBJ", "OWO", "natural"],
        { flag: true },
      ],
      ["oral_to_completion", "Oral to completion", ["BBBJTC", "CIM"], { flag: true }],
      ["swallow", "Swallow", ["CIMWS"], { flag: true }],
      ["deep_throat", "Deep throat", ["DT"]],
      ["finish_on_face", "Finish on face", ["COF", "facial"]],
      ["finish_on_body", "Finish on body", ["COB"]],
      ["oral_on_me", "Oral on me", ["DATY", "going down"]],
      ["sixty_nine", "69", ["69", "sixty-nine"], { label: "69" }],
      ["rimming_give", "Rimming (I give)", ["Rim", "rimming"], { flag: true, label: "Rimming" }],
      ["rimming_receive", "Rimming (I receive)", ["Rim me"], { flag: true, label: "Rim me" }],
    ],
  ],
  [
    "Full service",
    [
      ["full_service", "Full service", ["FS"]],
      [
        "full_service_without_protection",
        "Full service without protection",
        ["BBFS", "bareback"],
        { flag: true },
      ],
      ["more_than_one_finish", "More than one finish", ["MSOG"]],
      ["greek", "Greek", ["A-level", "anal"], { label: "Greek" }],
    ],
  ],
  [
    "Hands and toys",
    [
      ["hand_relief", "Hand relief", ["HJ", "hand release"]],
      ["toys_on_me", "Toys on me", ["Toys"], { label: "Toys on me" }],
      ["toys_on_you", "Toys on you", ["Toys"], { label: "Toys on you" }],
      ["strap_on", "Strap-on", ["Pegging"], { label: "Strap-on" }],
      ["prostate_massage", "Prostate massage", ["P-spot"], { label: "Prostate massage" }],
      ["squirting", "Squirting", ["Squirt"], { label: "Squirting" }],
    ],
  ],
  [
    "Massage",
    [
      ["massage", "Massage", ["Rub"], { label: "Massage" }],
      ["sensual_massage", "Sensual massage", ["Sensual"], { label: "Sensual massage" }],
      ["body_to_body", "Body-to-body", ["B2B", "body slide"]],
      ["nuru_massage", "Nuru massage", ["Nuru"], { label: "Nuru" }],
      ["tantric_massage", "Tantric massage", ["Tantra"], { label: "Tantric" }],
      ["lingam_massage", "Lingam massage", ["Lingam"], { label: "Lingam" }],
      ["massage_with_release", "Massage with release", ["HE", "happy ending"]],
      [
        "four_hands_massage",
        "Four-hands massage",
        ["4 hands", "duo massage"],
        { label: "Four hands" },
      ],
    ],
  ],
  [
    "Kink and fetish",
    [
      ["kinky_fun", "Kinky fun", ["Kink", "kinky"], { label: "Kinky fun" }],
      ["domination", "Domination", ["Dom", "domme", "femdom"], { label: "Domination" }],
      ["submission", "Submission", ["Sub"], { label: "Submission" }],
      ["light_bondage", "Light bondage", ["Restraints", "tie up"], { label: "Light bondage" }],
      ["spanking", "Spanking", ["Spank"], { label: "Spanking" }],
      ["slapping", "Slapping", ["Slap"], { label: "Slapping" }],
      ["hair_pulling", "Hair pulling", ["Hair pull"], { label: "Hair pulling" }],
      ["role_play", "Role play (adult scenarios)", ["RP"], { label: "Role play" }],
      ["dirty_talk", "Dirty talk", ["Talk dirty"], { label: "Dirty talk" }],
      ["foot_fetish", "Foot fetish", ["Feet", "foot worship"], { label: "Foot fetish" }],
      ["golden_shower", "Golden shower", ["GS", "WS", "watersports"]],
      ["fetish_wear", "Fetish wear", ["Latex", "leather", "PVC"], { label: "Fetish wear" }],
      ["cross_dressing", "Cross-dressing", ["CD"]],
      ["other_fetish", "Other fetish", [], { label: "Other fetish", note: "Describe it" }],
    ],
  ],
  [
    "Experience",
    [
      ["gfe", "Girlfriend experience", ["GFE"]],
      ["bfe", "Boyfriend experience", ["BFE"]],
      ["pse", "Porn star experience", ["PSE"]],
      ["slow_and_sensual", "Slow and sensual", ["Unrushed"], { label: "Slow and sensual" }],
      ["strip_tease", "Strip tease", ["Strip"], { label: "Strip tease" }],
      ["lap_dance", "Lap dance", ["Lap dance"], { label: "Lap dance" }],
      ["lingerie_request", "Lingerie request", ["Stockings", "heels"], { label: "Lingerie" }],
      ["costume_or_uniform", "Costume or uniform", ["Costume", "uniform"], { label: "Costume" }],
      ["shower_together", "Shower together", ["Shower"], { label: "Shower together" }],
      ["bath_or_spa", "Bath or spa together", ["Spa"], { label: "Bath or spa" }],
      [
        "photos_or_filming",
        "Photos or filming",
        ["photos", "filming"],
        { label: "Photos or filming", note: "Agreed in advance" },
      ],
    ],
  ],
  [
    "Couples and groups",
    [
      ["couples", "Couples", ["MF couple"], { label: "Couples" }],
      ["duo", "Duo with another provider", ["Duo", "FFM"], { label: "Duo" }],
      ["bi_duo", "Bi duo", ["Bi"], { label: "Bi duo" }],
      ["threesome", "Threesome", ["MFM", "FFM", "3some"], { label: "Threesome" }],
    ],
  ],
];

/** An acronym such as DFK or B2B: capitals and digits, two to six long. */
const isAcronym = (w: string) => /^[A-Z0-9]{2,6}$/.test(w) && /[A-Z]/.test(w);

export const SERVICE_LIST: readonly ListItem[] = CATEGORIES.flatMap(([category, rows]) =>
  rows.map(([key, name, words, opts]) => ({
    key,
    category,
    name,
    words,
    noProtection: opts?.flag ?? false,
    label: opts?.label ?? words.find(isAcronym) ?? name,
    ...(opts?.note ? { note: opts.note } : {}),
  })),
);

export const SERVICE_CATEGORIES: readonly string[] = CATEGORIES.map(([c]) => c);

const BY_KEY = new Map(SERVICE_LIST.map((i) => [i.key, i]));
export function listItem(key: string): ListItem | undefined {
  return BY_KEY.get(key);
}

/** Names offered when building a service (scope 4.4.1). */
export const SERVICE_NAMES: readonly string[] = [
  "Standard",
  "GFE",
  "BFE",
  "PSE",
  "Incall",
  "Outcall",
  "Dinner date",
  "Social date",
  "Overnight",
  "Weekend",
  "Fly me to you",
  "Travel companion",
  "Couples booking",
  "Duo",
  "Non-sexual companionship",
  "Video call",
  "Phone call",
  "Text chat",
];

/** Fee names offered on the Services screen (scope 4.4.1). */
export const FEE_NAMES: readonly string[] = [
  "Travel",
  "After 11 pm",
  "Short notice",
  "Hotel room",
  "Extra time",
];

/** Who the provider sees (scope 4.4). Each is on until switched off. */
export const CLIENT_TYPES = [
  { key: "men", label: "Men" },
  { key: "women", label: "Women" },
  { key: "couples", label: "Couples" },
  { key: "trans_nb", label: "Trans and non-binary clients" },
  { key: "disability", label: "Clients with disability" },
  { key: "first_timers", label: "First-timers" },
  { key: "mature", label: "Mature clients" },
] as const;
export type ClientType = (typeof CLIENT_TYPES)[number]["key"];

/**
 * Left out on purpose (scope 4.4.1): anything involving minors or school role play, drugs,
 * breath play and non-consensual play. Items users add themselves are checked against it.
 */
export const BLOCKED_WORDS: readonly string[] = [
  "minor",
  "minors",
  "underage",
  "under age",
  "under 18",
  "child",
  "children",
  "kid",
  "kids",
  "teen",
  "teens",
  "school",
  "drug",
  "drugs",
  "cocaine",
  "coke",
  "meth",
  "mdma",
  "ecstasy",
  "ghb",
  "chems",
  "breath play",
  "breathplay",
  "choke",
  "choking",
  "strangle",
  "strangling",
  "asphyxiation",
  "rape",
  "non consent",
  "nonconsent",
  "non consensual",
  "nonconsensual",
  "cnc",
  "drugged",
  "unconscious",
];
