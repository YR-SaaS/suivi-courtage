export function ajouterJoursCalendaires(dateStr, jours) {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  d.setDate(d.getDate() + jours);
  return d;
}

export function soustraireJoursOuvres(dateStr, joursOuvres) {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;

  let restants = joursOuvres;
  while (restants > 0) {
    d.setDate(d.getDate() - 1);
    const jourSemaine = d.getDay();
    if (jourSemaine !== 0 && jourSemaine !== 6) {
      restants -= 1;
    }
  }
  return d;
}

export function formatDateFr(dateObj) {
  if (!dateObj) return null;
  return dateObj.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function calculerEcheances(dateReceptionOffre, dateSignatureNotaire) {
  return {
    dateScrivener: ajouterJoursCalendaires(dateReceptionOffre, 11),
    dateValiditeOffre: ajouterJoursCalendaires(dateReceptionOffre, 30),
    limiteAppelFondsJ6: soustraireJoursOuvres(dateSignatureNotaire, 6),
    limiteApportJ4: soustraireJoursOuvres(dateSignatureNotaire, 4),
  };
}