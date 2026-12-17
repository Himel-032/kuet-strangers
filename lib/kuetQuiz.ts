export interface KuetQuestion {
  id: string;
  topic: string;
  prompt: string;
  options: string[];
  correctOption: string;
}

interface RawKuetQuestion {
  id: string;
  topic: string;
  prompt: string;
  correctOption: string;
  distractors: readonly [string, string, string];
}

const KUET_QUESTION_BANK: readonly RawKuetQuestion[] = [
  {
    id: "halls-count",
    topic: "Halls",
    prompt: "How many residential student halls are on the KUET campus?",
    correctOption: "7 halls",
    distractors: ["4 halls", "11 halls", "15 halls"],
  },
  {
    id: "current-vc",
    topic: "Administration",
    prompt: "Who is the current Vice-Chancellor of KUET?",
    correctOption: "Prof. Dr. Muhammad Mashud",
    distractors: [
      "Prof. Dr. A. B. M. Badruzzaman",
      "Prof. Dr. Niaz Ahmed Khan",
      "Prof. Dr. Saleh Hasan Naqib",
    ],
  },
  {
    id: "dept-count",
    topic: "Departments",
    prompt: "How many academic departments operate at KUET in total?",
    correctOption: "20 departments",
    distractors: ["10 departments", "28 departments", "34 departments"],
  },
  {
    id: "dept-le",
    topic: "Departments",
    prompt:
      "Which of the following is an undergraduate engineering department at KUET?",
    correctOption: "Leather Engineering (LE)",
    distractors: [
      "Naval Architecture & Marine Engineering",
      "Nuclear Engineering",
      "Aeronautical Engineering",
    ],
  },
  {
    id: "dept-becm",
    topic: "Departments",
    prompt:
      "Which department is part of KUET's Faculty of Civil Engineering?",
    correctOption: "Building Engineering & Construction Management (BECM)",
    distractors: [
      "Water Resources Engineering (WRE)",
      "Mining & Mineral Engineering",
      "Oceanography",
    ],
  },
  {
    id: "hall-female",
    topic: "Halls",
    prompt: "Which residential hall at KUET is dedicated to female students?",
    correctOption: "Rokeya Hall",
    distractors: [
      "Sufia Kamal Hall",
      "Pritilata Hall",
      "Shamsun Nahar Hall",
    ],
  },
  {
    id: "hall-male",
    topic: "Halls",
    prompt: "Which of these is one of the residential halls inside KUET?",
    correctOption: "Khan Jahan Ali Hall",
    distractors: [
      "Suhrawardy Hall",
      "Salimullah Muslim Hall",
      "Shahidullah Hall",
    ],
  },
  {
    id: "campus-gate",
    topic: "Campus",
    prompt: "Which highway stop sits right outside KUET's main campus gate?",
    correctOption: "Fulbarigate",
    distractors: ["Sonadanga", "Rupsha Ghat", "Shibpur"],
  },
];

/** Pure FNV-1a 32-bit hash for deterministic per-tab random draw without impure Math.random() in render. */
function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function nextPrng(state: number): number {
  let x = state || 0x9e3779b9;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return x >>> 0;
}

/**
 * Picks 1 random KUET question (with shuffled multiple-choice options) seeded by the tab's
 * CSPRNG `clientId` and `attemptIndex`, ensuring consecutive attempts never repeat the same question.
 */
export function pickRandomKuetQuestion(
  clientId: string,
  attemptIndex: number
): KuetQuestion {
  const count = KUET_QUESTION_BANK.length;
  const baseIndex = hashSeed(`${clientId}::base`) % count;

  // Step through coprime stride so each retry is guaranteed to show a different question
  const stride = 3; // gcd(3, 8) === 1
  const questionIndex = (baseIndex + attemptIndex * stride) % count;
  const raw = KUET_QUESTION_BANK[questionIndex];

  const options = [raw.correctOption, ...raw.distractors];
  let rng = hashSeed(`${clientId}::shuffle::${attemptIndex}::${raw.id}`);

  for (let i = options.length - 1; i > 0; i -= 1) {
    rng = nextPrng(rng);
    const j = rng % (i + 1);
    const tmp = options[i];
    options[i] = options[j];
    options[j] = tmp;
  }

  return {
    id: raw.id,
    topic: raw.topic,
    prompt: raw.prompt,
    options,
    correctOption: raw.correctOption,
  };
}
