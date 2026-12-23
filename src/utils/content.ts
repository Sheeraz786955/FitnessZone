import type { GymSettings } from "../types";
import { pkr } from "./fees";
export function publicContent(s: GymSettings) {
  const facilities = s.facilities.length
    ? s.facilities
    : ["Free weights", "Cardio equipment", "Personal training space"];
  const list = s.faqs.length
    ? s.faqs
    : [
        {
          question: "When can I train?",
          answer:
            "Visit any day between " +
            s.openingTime +
            " and " +
            s.closingTime +
            " (Karachi time).",
        },
        {
          question: "Which membership lengths are available?",
          answer:
            "Choose one, three, six or twelve calendar months. See Membership Plans for current availability.",
        },
        {
          question: "Do I pay admission each time I renew?",
          answer:
            "No. Once your admission fee is paid or waived, it stays settled.",
        },
        {
          question: "Is personal training included?",
          answer: s.personalTrainingEnabled
            ? "Coaching is optional and costs " +
              pkr(s.personalTrainerMonthlyFee) +
              " per month for your full membership term."
            : "Personal training is currently unavailable.",
        },
      ];
  const benefits = s.benefits.length
    ? s.benefits
    : [
        "Open seven days a week",
        "Four membership options",
        ...(s.personalTrainingEnabled ? ["Optional personal coaching"] : []),
      ];
  return { facilities, benefits, faqs: list };
}
