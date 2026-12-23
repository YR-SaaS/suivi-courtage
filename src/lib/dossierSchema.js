export const STATUTS_ETAPE = [
  { value: '', label: 'Non renseigné' },
  { value: 'a_faire', label: 'À faire' },
  { value: 'en_cours', label: 'En cours' },
  { value: 'valide', label: 'Validé' },
];

export const ETAPES_DEFAUT = [
  {
    id: 'point_projet_capacite',
    titre: 'Point sur votre projet et votre capacité de financement',
    statut: '',
    commentaire: '',
  },
  {
    id: 'reception_documents_montage',
    titre: 'Réception des documents nécessaires au montage du dossier',
    statut: '',
    commentaire: '',
  },
  {
    id: 'interrogation_banques',
    titre: 'Interrogation des banques : votre dossier est envoyé dans les banques pour étude',
    statut: '',
    commentaire: '',
  },
  {
    id: 'reception_offres_bancaires',
    titre: 'Réception des offres bancaires',
    statut: '',
    commentaire: '',
  },
  {
    id: 'presentation_offres_assurances',
    titre: 'Présentation des offres et remise des propositions de financement et d\'assurance',
    statut: '',
    commentaire: '',
  },
  {
    id: 'choix_proposition_financement',
    titre: 'Choix de la proposition de financement',
    statut: '',
    commentaire: '',
  },
  {
    id: 'documents_complementaires',
    titre: 'Documents complémentaires à fournir (si besoin)',
    statut: '',
    commentaire: '',
  },
  {
    id: 'rendez_vous_banque',
    titre: 'Rendez-vous en banque',
    statut: '',
    commentaire: '',
  },
  {
    id: 'relecture_documents_bancaires',
    titre: 'Relecture des documents bancaires',
    statut: '',
    commentaire: '',
  },
  {
    id: 'edition_offre_pret',
    titre: 'Edition de l\'offre de prêt',
    statut: '',
    commentaire: '',
  },
  {
    id: 'delai_reflexion_11_jours',
    titre: '11 jours de réflexion',
    statut: '',
    commentaire: '',
  },
  {
    id: 'signature_offre_pret',
    titre: 'Signature de l\'offre de prêt',
    statut: '',
    commentaire: '',
  },
  {
    id: 'envoi_offre_notaire',
    titre: 'Envoi de l\'offre de prêt chez le notaire',
    statut: '',
    commentaire: '',
  },
  {
    id: 'date_signature_notaire',
    titre: 'Positionner la date de signature chez le notaire',
    statut: '',
    commentaire: '',
  },
  {
    id: 'reception_decompte_acquereur',
    titre: 'Réception du décompte acquéreur de la part du notaire',
    statut: '',
    commentaire: '',
  },
  {
    id: 'deblocage_fonds',
    titre: 'Déblocage des fonds',
    statut: '',
    commentaire: '',
  },
];

export const CORRESPONDANTS_DEFAUT = {
  notaire: { notaire: '', telephone: '' },
  banque: { conseiller: '', telephone: '' },
};

const STATUTS_VALIDES = new Set(['', 'a_faire', 'en_cours', 'valide']);

/**
 * Normalise etapes_json sous forme de tableau ordonné de 16 étapes
 * (compatible avec d'anciens dossiers qui auraient un objet ou un tableau).
 */
export function normaliserEtapes(raw) {
  const mapExistant = new Map();

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (item?.id) mapExistant.set(item.id, item);
      else if (item?.titre) mapExistant.set(item.titre, item);
    }
  } else if (raw && typeof raw === 'object') {
    for (const [key, val] of Object.entries(raw)) {
      if (val && typeof val === 'object') {
        mapExistant.set(key, val);
      }
    }
  }

  return ETAPES_DEFAUT.map((defaut) => {
    const existant = mapExistant.get(defaut.id) || mapExistant.get(defaut.titre);
    const statutBrut = typeof existant?.statut === 'string' ? existant.statut.trim() : '';
    const statut = STATUTS_VALIDES.has(statutBrut) ? statutBrut : '';

    return {
      id: defaut.id,
      titre: defaut.titre,
      statut,
      commentaire: typeof existant?.commentaire === 'string' ? existant.commentaire : '',
    };
  });
} // <-- Bien présente avant normaliserCorrespondants

export function normaliserCorrespondants(raw) {
  return {
    notaire: {
      notaire: raw?.notaire?.notaire || '',
      telephone: raw?.notaire?.telephone || '',
    },
    banque: {
      conseiller: raw?.banque?.conseiller || '',
      telephone: raw?.banque?.telephone || '',
    },
  };
}