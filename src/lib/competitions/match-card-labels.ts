import { getTranslations } from 'next-intl/server';

export async function getCompetitionMatchCardLabels(locale: string) {
  const [home, homepage, match] = await Promise.all([
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'homepage' }),
    getTranslations({ locale, namespace: 'matchDetail' }),
  ]);

  return {
    comingUp: home('comingUp'),
    matchCentre: home('matchCentre'),
    today: homepage('today'),
    tomorrow: homepage('tomorrow'),
    liveTag: match('live'),
    halfTime: match('halfTime'),
    fullTime: match('fullTime'),
  };
}
