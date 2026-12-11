/**
 * The built-in list of services: the 78 that Sam kept from the full list (Dec 2026). Users tick
 * them for each service and as extras; clients use these words in their texts, so the AI matches
 * on them too. Keys are stable: services store them, so never change or reuse a key.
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

/** A service is one of these three, picked first when it's added (Services screen, Dec 2026). */
export const SERVICE_TYPES = ["Standard", "GFE", "PSE"] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export function isServiceType(v: unknown): v is ServiceType {
  return typeof v === "string" && (SERVICE_TYPES as readonly string[]).includes(v);
}

/** The lengths every service is priced for, each with an incall and an outcall price. */
export const SERVICE_MINUTES: readonly number[] = [15, 30, 60];

/** Longer lengths a service can add to its price table. */
export const LONGER_MINUTES: readonly number[] = [45, 90, 120, 180, 240];

export interface ListItem {
  key: string;
  category: string;
  name: string;
  /** Acronyms and the words clients use. */
  words: readonly string[];
  noProtection: boolean;
  /** How the item is written on cards and bookings, e.g. "DFK". */
  label: string;
  /** Shown under the item, e.g. "Agreed in advance". */
  note?: string;
}

type Row = [key: string, name: string, words: string[], opts?: { flag?: boolean; note?: string }];

const NO_PROTECTION = { flag: true };

const CATEGORIES: [string, Row[]][] = [
  [
    "Kissing and cuddling",
    [
      ["light_kissing", "Kissing", ["kissing", "LFK"]],
      ["passionate_kissing", "Passionate kissing", ["passionate kissing"]],
      ["french_kissing", "FK", ["FK", "French kissing"]],
      ["deep_french_kissing", "DFK", ["DFK", "deep French kissing"]],
      ["cuddling_touching", "Cuddling and touching", ["cuddling", "cuddles", "touching"]],
    ],
  ],
  [
    "Tease and show",
    [
      ["teasing", "Teasing", ["teasing", "tease"]],
      ["strip_tease", "Strip tease", ["strip tease", "striptease", "strip"]],
      ["lingerie_request", "Sexy lingerie", ["lingerie", "stockings", "heels"]],
      ["dirty_talk", "Dirty talk", ["dirty talk", "talk dirty"]],
      ["shower_together", "Sexy shower for 2", ["shower"]],
    ],
  ],
  [
    "Massage",
    [
      ["massage", "Massage", ["massage", "rub"]],
      ["body_to_body", "Body slide", ["body slide", "B2B", "body to body"]],
      ["massage_with_release", "Happy ending", ["happy ending", "HE"]],
      ["prostate_massage", "Prostate massage", ["prostate", "P-spot"]],
    ],
  ],
  [
    "Hands",
    [
      ["hand_relief", "HJ", ["HJ", "hand job", "handjob", "hand relief"]],
      ["masturbation", "Masturbation", ["masturbation"]],
      ["mutual_masturbation", "Mutual masturbation", ["mutual masturbation"]],
      ["fisting", "Fisting", ["fisting"]],
    ],
  ],
  [
    "Oral",
    [
      ["bj", "BJ", ["BJ", "blow job", "blowjob"]],
      ["oral_with_protection", "CBJ", ["CBJ", "OWC", "covered oral"]],
      ["oral_without_protection", "BBBJ", ["BBBJ", "OWO"], NO_PROTECTION],
      ["natural_oral", "Natural oral", ["natural oral", "natural"], NO_PROTECTION],
      ["sixty_nine", "Mutual French (oral)", ["69", "sixty-nine", "mutual French"]],
      [
        "mutual_natural_oral",
        "Mutual natural oral",
        ["mutual natural", "natural 69"],
        NO_PROTECTION,
      ],
      ["gagging", "Gagging", ["gagging"]],
      ["fire_and_ice", "Fire and ice (hot and cold BJ)", ["fire and ice", "hot and cold"]],
      ["bls", "BLS", ["BLS", "ball licking"]],
      ["tea_bagging", "Tea bagging", ["tea bagging", "teabagging"]],
      ["oral_on_me", "DATY", ["DATY", "going down"]],
    ],
  ],
  [
    "Finishing",
    [
      ["oral_to_completion", "CIM", ["CIM", "BBBJTC"], NO_PROTECTION],
      ["swallow", "CIMWS", ["CIMWS", "swallow"], NO_PROTECTION],
      ["snowballing", "Snowballing", ["snowballing", "snowball"], NO_PROTECTION],
      ["finish_on_body", "COB", ["COB"]],
      ["finish_on_face", "COF", ["COF"]],
      ["facial", "Facial", ["facial"]],
      ["pearl_necklace", "Pearl necklace", ["pearl necklace"]],
    ],
  ],
  [
    "Full service",
    [
      ["full_service", "Full service", ["FS", "full service"]],
      ["doggy_style", "Doggy style", ["doggy", "doggy style"]],
      ["multiple_positions", "Multiple positions", ["multiple positions"]],
      ["double_penetration", "DP", ["DP", "double penetration"]],
      ["spanish", "Spanish", ["Spanish"]],
      ["squirting", "Squirting", ["squirting", "squirt"]],
    ],
  ],
  [
    "Anal",
    [
      ["greek", "Greek", ["Greek", "A-level", "anal"]],
      ["anal_play", "Anal play", ["anal play"]],
      ["anal_play_on_me", "Anal play (on me)", []],
      ["anal_play_on_you", "Anal play (on you)", []],
      ["rimming", "Rimming", ["rimming", "rim"], NO_PROTECTION],
      ["rimming_receive", "Rimming (on me)", [], NO_PROTECTION],
      ["rimming_give", "Rimming (on you)", [], NO_PROTECTION],
      ["atm", "ATM", ["ATM"], NO_PROTECTION],
    ],
  ],
  [
    "Toys and strap-on",
    [
      ["toys", "Toys", ["toys", "sex toys", "vibrator"]],
      ["strap_on_on_me", "Strap-on (on me)", []],
      ["strap_on", "Strap-on (on you)", ["pegging", "strap-on", "strap on"]],
    ],
  ],
  [
    "Role play",
    [
      ["role_play", "Role play", ["role play", "roleplay", "RP"]],
      ["costume_or_uniform", "Costumes", ["costume", "costumes", "uniform"]],
      ["milf", "MILF", ["MILF"]],
    ],
  ],
  [
    "Kink and BDSM",
    [
      ["bdsm", "BDSM", ["BDSM"]],
      ["bondage", "Bondage", ["bondage", "tie up", "restraints"]],
      ["spanking_on_me", "Spanking (on me)", ["spanking", "spank"]],
      ["ball_busting", "Ball busting", ["ball busting", "ballbusting"]],
      ["submission", "Submissive", ["submissive", "sub"]],
    ],
  ],
  [
    "Fetish",
    [
      ["fetish", "Fetish", ["fetish", "kink", "kinky"]],
      ["foot_fetish", "Foot fetish", ["feet", "foot fetish", "foot worship"]],
      ["cross_dressing", "Cross dressing", ["cross dressing", "crossdressing", "CD"]],
      ["golden_shower", "GS", ["GS", "WS", "watersports", "golden shower"]],
      ["gs_on_me", "GS (on me)", []],
      ["gs_on_you", "GS (on you)", []],
      ["brown_showers", "Brown showers", ["brown shower", "brown showers", "scat"]],
    ],
  ],
  [
    "Couples and groups",
    [
      ["couples", "Couples", ["couples", "couple"]],
      ["bi_duo", "Bi twin (double)", ["bi twin", "bi double", "bi duo"]],
      ["mff", "MFF", ["MFF"]],
      ["ffm", "FFM", ["FFM"]],
      ["mmf", "MMF", ["MMF"]],
    ],
  ],
  [
    "Time and company",
    [
      ["escort", "Escort", ["escort"]],
      ["dinner_companion", "Dinner companion", ["dinner", "dinner date"]],
      ["overnight", "Overnight", ["overnight"]],
    ],
  ],
  [
    "Filming and photos",
    [
      ["filming", "Filming", ["filming", "video"], { note: "Agreed in advance" }],
      [
        "photography",
        "Photography",
        ["photos", "photography", "pics"],
        { note: "Agreed in advance" },
      ],
    ],
  ],
];

export const SERVICE_LIST: readonly ListItem[] = CATEGORIES.flatMap(([category, rows]) =>
  rows.map(([key, name, words, opts]) => ({
    key,
    category,
    name,
    words,
    noProtection: opts?.flag ?? false,
    label: name,
    ...(opts?.note ? { note: opts.note } : {}),
  })),
);

export const SERVICE_CATEGORIES: readonly string[] = CATEGORIES.map(([c]) => c);

const BY_KEY = new Map(SERVICE_LIST.map((i) => [i.key, i]));
export function listItem(key: string): ListItem | undefined {
  return BY_KEY.get(key);
}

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
