/**
 * Parse une valeur de date (Date, chaîne 'YYYY-MM-DD', ISO, timestamp)
 * en objet Date local sans décalage de fuseau horaire pour les formats 'YYYY-MM-DD'.
 * Retourne null si la valeur est vide ou invalide.
 */
function parseDateSafe(input) {
  if (!input) return null;

  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : new Date(input.getTime());
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;

    const matchIsoDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (matchIsoDate) {
      const annee = Number(matchIsoDate[1]);
      const mois = Number(matchIsoDate[2]) - 1;
      const jour = Number(matchIsoDate[3]);
      const d = new Date(annee, mois, jour);
      return Number.isNaN(d.getTime()) ? null : d;
    }

    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if (typeof input === 'number') {
    const d = new Date(input);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if (typeof input === 'object' && typeof input.toDate === 'function') {
    const d = input.toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
  }

  return null;
}

/**
 * Ajoute N jours calendaires à une date (retourne un nouvel objet Date).
 */
export function ajouterJoursCalendaires(dateInput, nbJours) {
  const base = parseDateSafe(dateInput);
  if (!base) return null;

  const resultat = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  resultat.setDate(resultat.getDate() + Number(nbJours || 0));
  return resultat;
}

/**
 * Soustrait N jours ouvrés (lundi-vendredi) à une date cible (retourne un nouvel objet Date).
 */
export function soustraireJoursOuvres(dateInput, nbJoursOuvres) {
  const cible = parseDateSafe(dateInput);
  if (!cible) return null;

  const resultat = new Date(cible.getFullYear(), cible.getMonth(), cible.getDate());
  let restants = Math.max(0, Number(nbJoursOuvres || 0));

  while (restants > 0) {
    resultat.setDate(resultat.getDate() - 1);
    const jourSemaine = resultat.getDay(); // 0 = dimanche, 6 = samedi
    if (jourSemaine !== 0 && jourSemaine !== 6) {
      restants -= 1;
    }
  }

  return resultat;
}

/**
 * Formate une date en français (JJ/MM/AAAA).
 * Retourne une chaîne vide si la date est absente ou invalide.
 */
export function formatDateFr(input) {
  const dateObj = parseDateSafe(input);
  if (!dateObj) return '';

  return dateObj.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Calcule les principales échéances à partir de la date de réception de l'offre
 * et de la date prévisionnelle de signature chez le notaire.
 */
export function calculerEcheances(dateReceptionOffre, dateSignatureNotaire) {
  const reception = parseDateSafe(dateReceptionOffre);
  const signature = parseDateSafe(dateSignatureNotaire);

  const dateScrivener = reception ? ajouterJoursCalendaires(reception, 11) : null;
  const dateValiditeOffre = reception ? ajouterJoursCalendaires(reception, 30) : null;

  const limiteAppelFondsJ6 = signature ? soustraireJoursOuvres(signature, 6) : null;
  const limiteApportJ4 = signature ? soustraireJoursOuvres(signature, 4) : null;

  return {
    dateScrivener,
    dateValiditeOffre,
    limiteAppelFondsJ6,
    limiteApportJ4,
  };
}