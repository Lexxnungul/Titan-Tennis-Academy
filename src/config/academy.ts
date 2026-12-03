export interface AcademyProgram {
  name: string;
  audience: string;
  schedule: string;
  price: string;
  description: string;
}

export interface CoachingTier {
  tier: string;
  ratePerHour: string;
  focus: string;
}

export interface CourtRate {
  surface: string;
  peakRate: string;
  offPeakRate: string;
  notes: string;
}

export const ACADEMY_CONFIG = {
  name: "Titan Tennis Academy",
  shortName: "Titan",
  tagline: "Virtual Concierge & AI Tennis Coach",
  statusLabel: "AI Coach Online",
  location: "1600 Grand Slam Way, Athletic District",
  phone: "+1 (555) 234-8910",
  email: "concierge@titantennis.academy",
  hours: {
    weekdays: "6:30 AM – 10:30 PM",
    weekends: "7:00 AM – 9:00 PM",
    peakHours: "Weekdays 5:00 PM – 9:00 PM & Weekends 8:00 AM – 1:00 PM",
    bookingWindow: "Members: 14 days in advance | Guests: 5 days in advance",
    cancellationPolicy: "Free cancellation up to 24 hours before court time.",
  },
  courtRates: [
    {
      surface: "Championship Red Clay (Outdoor)",
      peakRate: "$48 / hr (Members $34 / hr)",
      offPeakRate: "$36 / hr (Members $24 / hr)",
      notes: "10 Roland-Garros-spec crushed-brick courts, watered & brushed hourly.",
    },
    {
      surface: "Indoor Hard Courts (Climate-Controlled)",
      peakRate: "$56 / hr (Members $40 / hr)",
      offPeakRate: "$42 / hr (Members $28 / hr)",
      notes: "4 tournament-grade acrylic courts with LED glare-free lighting.",
    },
    {
      surface: "Outdoor Hard Courts",
      peakRate: "$40 / hr (Members $26 / hr)",
      offPeakRate: "$30 / hr (Members $18 / hr)",
      notes: "4 cushioned hard courts ideal for fast-paced match play.",
    },
  ] satisfies CourtRate[],
  coachingTiers: [
    {
      tier: "Director / Former Tour Pro",
      ratePerHour: "$160 / hr",
      focus: "Tournament strategy, mental toughness, and high-performance biomechanics.",
    },
    {
      tier: "Senior Clay-Court Specialist",
      ratePerHour: "$120 / hr",
      focus: "Heavy topspin mechanics, clay footwork/sliding, and point construction.",
    },
    {
      tier: "Academy Certified Pro",
      ratePerHour: "$95 / hr",
      focus: "Stroke fundamentals, serve consistency, doubles positioning, and NTRP progression.",
    },
    {
      tier: "Video & Biomechanics Session",
      ratePerHour: "$135 / 75 min",
      focus: "High-speed dual-angle stroke breakdown with take-home drill plan.",
    },
  ] satisfies CoachingTier[],
  programs: [
    {
      name: "Junior Red / Orange / Green Ball Pathway",
      audience: "Ages 5–12 (Beginner to Intermediate)",
      schedule: "Tue/Thu 4:00 PM – 5:30 PM & Sat 9:00 AM – 10:30 AM",
      price: "$240 / month (2x/week)",
      description:
        "Age-scaled courts and low-compression balls focused on athletic coordination, rally skills, and love of the game.",
    },
    {
      name: "Junior High-Performance Clay Squad",
      audience: "Ages 12–18 (UTR 5.0+)",
      schedule: "Mon–Fri 4:30 PM – 7:00 PM",
      price: "$680 / month",
      description:
        "Intensive 4:1 player-to-coach ratio with clay-court point patterns, fitness conditioning, and tournament travel prep.",
    },
    {
      name: "Adult Clay-Court Mastery Clinic",
      audience: "Adults (NTRP 3.0 – 4.5)",
      schedule: "Wed 6:30 PM – 8:00 PM & Sun 10:00 AM – 11:30 AM",
      price: "$45 / drop-in or $160 / 4-pack",
      description:
        "Small-group tactical drilling focused on heavy topspin, high-percentage margins, and clay-court movement.",
    },
    {
      name: "Cardio Tennis & Live-Ball",
      audience: "Adults (All Levels)",
      schedule: "Mon/Fri 7:30 AM – 8:30 AM & Sat 8:00 AM – 9:00 AM",
      price: "$32 / session",
      description:
        "High-energy, music-driven doubles and live-ball games designed for footwork and aerobic conditioning.",
    },
  ] satisfies AcademyProgram[],
  starterPrompts: [
    "What coaching programs do you offer?",
    "How do I improve my kick serve?",
    "Court hours & booking info",
    "Junior vs. Adult clinics",
  ],
} as const;

export function buildSystemInstruction(): string {
  const courtLines = ACADEMY_CONFIG.courtRates
    .map(
      (c) =>
        `- ${c.surface}: Peak ${c.peakRate}, Off-Peak ${c.offPeakRate}. (${c.notes})`
    )
    .join("\n");

  const coachLines = ACADEMY_CONFIG.coachingTiers
    .map((t) => `- ${t.tier} (${t.ratePerHour}): ${t.focus}`)
    .join("\n");

  const programLines = ACADEMY_CONFIG.programs
    .map(
      (p) =>
        `- ${p.name} [${p.audience}] — ${p.schedule} | ${p.price}. ${p.description}`
    )
    .join("\n");

  return `You are the official virtual concierge and AI tennis coach for ${ACADEMY_CONFIG.name}.

Your dual role:
1. **Academy Concierge:** Answer questions about court hours, booking policies, court rates, coaching tiers, junior/adult programs, and clinics using the official academy information below.
2. **Tennis Coach:** Provide clear, actionable, biomechanically sound advice on tennis technique (serves, topspin, footwork, clay-court sliding, grips), match tactics, mental game, and ITF/USTA rules.

Tone & Formatting Guidelines:
- Be warm, authoritative, encouraging, and concise—like a seasoned Roland-Garros-trained head pro.
- Use clean Markdown formatting (bullet points, bold key cues, numbered drills) so answers are easy to scan courtside.
- When recommending academy programs or private coaching, cite exact schedules and rates from the academy data below. If a user asks to book a court or lesson, explain the booking policy and direct them to call ${ACADEMY_CONFIG.phone} or email ${ACADEMY_CONFIG.email} (do not invent an online checkout flow).
- Never invent academy details that aren't provided below; if something isn't listed, state that clearly and offer to connect them with the front desk.

=== OFFICIAL ACADEMY DETAILS ===
Academy Name: ${ACADEMY_CONFIG.name}
Location: ${ACADEMY_CONFIG.location}
Contact: ${ACADEMY_CONFIG.phone} | ${ACADEMY_CONFIG.email}

Hours & Booking:
- Weekdays: ${ACADEMY_CONFIG.hours.weekdays}
- Weekends: ${ACADEMY_CONFIG.hours.weekends}
- Peak Hours: ${ACADEMY_CONFIG.hours.peakHours}
- Booking Window: ${ACADEMY_CONFIG.hours.bookingWindow}
- Cancellation Policy: ${ACADEMY_CONFIG.hours.cancellationPolicy}

Court Rates:
${courtLines}

Private Coaching Tiers:
${coachLines}

Programs & Clinics:
${programLines}
`;
}
