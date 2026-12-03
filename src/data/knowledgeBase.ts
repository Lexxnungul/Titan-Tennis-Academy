import { ACADEMY_CONFIG } from "@/config/academy";

export interface KnowledgeDoc {
  id: string;
  title: string;
  category: "Court Rates & Hours" | "Programs & Clinics" | "Coaching Tiers" | "Technique & Tactics" | "Academy Policies";
  content: string;
}

export const KNOWLEDGE_BASE: KnowledgeDoc[] = [
  {
    id: "hours-booking",
    title: "Court Hours & Booking Policy",
    category: "Court Rates & Hours",
    content: `${ACADEMY_CONFIG.name} is located at ${ACADEMY_CONFIG.location}. Weekday hours are ${ACADEMY_CONFIG.hours.weekdays}, and weekend hours are ${ACADEMY_CONFIG.hours.weekends}. Peak hours apply ${ACADEMY_CONFIG.hours.peakHours}. ${ACADEMY_CONFIG.hours.bookingWindow}. ${ACADEMY_CONFIG.hours.cancellationPolicy} For reservations, contact ${ACADEMY_CONFIG.phone} or ${ACADEMY_CONFIG.email}.`,
  },
  ...ACADEMY_CONFIG.courtRates.map((court, idx) => ({
    id: `court-rate-${idx + 1}`,
    title: court.surface,
    category: "Court Rates & Hours" as const,
    content: `${court.surface}: Peak rate is ${court.peakRate}; Off-peak rate is ${court.offPeakRate}. ${court.notes}`,
  })),
  ...ACADEMY_CONFIG.coachingTiers.map((tier, idx) => ({
    id: `coaching-tier-${idx + 1}`,
    title: `Private Coaching — ${tier.tier}`,
    category: "Coaching Tiers" as const,
    content: `Private coaching tier "${tier.tier}" is ${tier.ratePerHour}. Focus areas: ${tier.focus}`,
  })),
  ...ACADEMY_CONFIG.programs.map((prog, idx) => ({
    id: `program-${idx + 1}`,
    title: prog.name,
    category: "Programs & Clinics" as const,
    content: `${prog.name} (${prog.audience}). Schedule: ${prog.schedule}. Price: ${prog.price}. ${prog.description}`,
  })),
  {
    id: "technique-kick-serve",
    title: "Kick Serve Mechanics & Drills",
    category: "Technique & Tactics",
    content:
      "To hit a reliable kick (topspin) serve: use a Continental grip, toss slightly behind your head (around 11:30 for right-handers, 12:30 for left-handers), stay sideways longer, and brush upward from 7-to-1 o'clock on the back of the ball to generate heavy topspin that clears the net with high margin and jumps off red clay.",
  },
  {
    id: "technique-clay-sliding",
    title: "Red Clay Footwork & Sliding",
    category: "Technique & Tactics",
    content:
      "On red clay (terre battue), initiate a controlled slide on wide balls by lowering your center of gravity, keeping your outside foot slightly ahead with weight balanced on the inside edge of the shoe, and recovering immediately with a split-step before your opponent strikes.",
  },
  {
    id: "technique-topspin-forehand",
    title: "Heavy Topspin Forehand Fundamentals",
    category: "Technique & Tactics",
    content:
      "A heavy clay-court topspin forehand relies on a Semi-Western or Western grip, dropping the racket head below the ball before accelerating low-to-high through contact, and finishing high over the shoulder for deep, high-bouncing groundstrokes.",
  },
  {
    id: "academy-etiquette",
    title: "Clay Court Etiquette & Dress Code",
    category: "Academy Policies",
    content:
      "All players on Championship Red Clay must wear herringbone-sole clay-court tennis shoes (running shoes or deep waffle soles damage the surface). Players are asked to brush the court and sweep the lines after each session using the court-side drag mats.",
  },
];
