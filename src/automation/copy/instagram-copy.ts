import {
  CATEGORY_LABELS,
  type InstagramCopySpec,
  instagramCopySpecSchema,
  type TopicBankEntry,
} from '../schema/automation.schema';

/**
 * Generates an organic, educational, natural Spanish Instagram Reels caption
 * tightly coupled to the exact topic and video script (strictly <= 2200 chars).
 */
export function generateInstagramCopy(
  topic: TopicBankEntry,
  igHandle = '@fotoaprendizaje',
): InstagramCopySpec {
  const catInfo = CATEGORY_LABELS[topic.category];

  const hookLine = `${topic.hookHeadline} ${topic.hookSubheadline}`;
  const learningSummary = `${topic.explainerNarration} En este video de ${catInfo.name.toLowerCase()} repasamos ${topic.steps
    .map((s) => s.title.replace(/^\d+\.\s*/, '').toLowerCase())
    .join(', ')} para que puedas aplicarlo desde tu próxima sesión.`;
  const practicalTip = `Consejo práctico: ${topic.practicalTip}`;
  const engagementQuestion = topic.interactionQuestion;
  const followCta = `Guarda este video para volver a consultarlo y sigue a ${igHandle} si quieres seguir aprendiendo fotografía con explicaciones claras y reales cada semana.`;

  const hashtags = topic.hashtags.slice(0, 7);
  const fullCaption = [
    hookLine,
    '',
    learningSummary,
    '',
    practicalTip,
    '',
    engagementQuestion,
    '',
    followCta,
    '',
    hashtags.join(' '),
  ]
    .join('\n')
    .trim();

  return instagramCopySpecSchema.parse({
    hookLine,
    learningSummary,
    practicalTip,
    engagementQuestion,
    followCta,
    hashtags,
    fullCaption,
    characterCount: fullCaption.length,
  });
}
