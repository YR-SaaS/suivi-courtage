export const ETAPES_DEFAUT = {
  montage: {
    titre: '1. Montage et étude du dossier',
    statut: 'en_cours',
    sousEtapes: {
      rdv1_proposition: { label: '1er RDV : remise de la proposition de financement', fait: true },
      coordonnees_notaire: { label: 'Transmission des coordonnées du notaire', fait: false },
      rdv2_pieces: { label: '2e RDV : remise des justificatifs nécessaires au montage', fait: false },
      envoi_banque: { label: 'Envoi du dossier au service crédit / partenaire bancaire', fait: false },
    },
  },
  assurances: {
    titre: '2. Assurances (en parallèle)',
    statut: 'a_faire',
    assurancePret: {
      label: 'Assurance de prêt',
      proposition: false,
      adhesionSignee: false,
      accordAssureur: false,
    },
    assuranceBiens: {
      label: 'Assurance de biens et de la famille (habitation)',
      proposition: false,
      souscrite: false,
      priseEffetSignature: true,
    },
  },
  offrePret: {
    titre: '3. Offre de prêt (Loi Scrivener)',
    statut: 'a_faire',
    offreEmise: false,
    conformiteConfirmee: false,
  },
  notaire: {
    titre: '4. Préparation de la signature chez le notaire',
    statut: 'a_faire',
    appelFondsJ6Recu: false,
    apportJ4Effectue: false,
  },
  signature: {
    titre: '5. Déblocage des fonds et signature',
    statut: 'a_faire',
    fondsDisponibles: false,
    acteSigne: false,
  },
};

export const CORRESPONDANTS_DEFAUT = {
  courtier: { nom: '', telephone: '', email: '' },
  banque: { service: 'Service Crédits Clients', conseiller: '', telephone: '', email: '' },
  notaire: { etude: '', notaire: '', telephone: '', email: '' },
};

export function normaliserEtapes(etapesJson) {
  const raw = etapesJson && typeof etapesJson === 'object' ? etapesJson : {};
  return {
    montage: {
      ...ETAPES_DEFAUT.montage,
      ...(raw.montage || {}),
      sousEtapes: {
        ...ETAPES_DEFAUT.montage.sousEtapes,
        ...(raw.montage?.sousEtapes || {}),
      },
    },
    assurances: {
      ...ETAPES_DEFAUT.assurances,
      ...(raw.assurances || {}),
      assurancePret: {
        ...ETAPES_DEFAUT.assurances.assurancePret,
        ...(raw.assurances?.assurancePret || {}),
      },
      assuranceBiens: {
        ...ETAPES_DEFAUT.assurances.assuranceBiens,
        ...(raw.assurances?.assuranceBiens || {}),
      },
    },
    offrePret: { ...ETAPES_DEFAUT.offrePret, ...(raw.offrePret || {}) },
    notaire: { ...ETAPES_DEFAUT.notaire, ...(raw.notaire || {}) },
    signature: { ...ETAPES_DEFAUT.signature, ...(raw.signature || {}) },
  };
}

export function normaliserCorrespondants(corrJson) {
  const raw = corrJson && typeof corrJson === 'object' ? corrJson : {};
  return {
    courtier: { ...CORRESPONDANTS_DEFAUT.courtier, ...(raw.courtier || {}) },
    banque: { ...CORRESPONDANTS_DEFAUT.banque, ...(raw.banque || {}) },
    notaire: { ...CORRESPONDANTS_DEFAUT.notaire, ...(raw.notaire || {}) },
  };
}