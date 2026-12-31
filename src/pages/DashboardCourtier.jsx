import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import {
  ETAPES_DEFAUT,
  CORRESPONDANTS_DEFAUT,
  normaliserEtapes,
} from '../lib/dossierSchema';
import { calculerEcheances, formatDateFr } from '../lib/delaisImmo';

const SNIPPETS_COMMENTAIRES = [
  {
    label: 'Transmis banque',
    texte: 'Dossier complet transmis à la banque. Délai moyen de réponse : 7 à 10 jours ouvrés.',
  },
  {
    label: 'Pièce manquante',
    texte:
      'Il nous manque un justificatif pour finaliser l’étude. Merci de me le transmettre dès que possible.',
  },
  {
    label: 'Accord de principe',
    texte:
      'Bonne nouvelle : la banque a donné son accord de principe. Nous préparons la suite.',
  },
  {
    label: 'Délai Scrivener',
    texte:
      'Offre de prêt reçue : le délai légal de réflexion de 10 jours (loi Scrivener) est en cours.',
  },
  {
    label: 'RDV notaire',
    texte:
      'Les fonds sont prêts à être débloqués. Prochaine étape : signature de l’acte chez le notaire.',
  },
];

function joursAvant(dateVal) {
  if (!dateVal) return null;
  const cible = new Date(dateVal);
  if (Number.isNaN(cible.getTime())) return null;
  const auj = new Date();
  cible.setHours(0, 0, 0, 0);
  auj.setHours(0, 0, 0, 0);
  return Math.ceil((cible.getTime() - auj.getTime()) / (1000 * 60 * 60 * 24));
}

function joursDepuisMaj(dateVal) {
  if (!dateVal) return 0;
  const dt = new Date(dateVal);
  if (Number.isNaN(dt.getTime())) return 0;
  return Math.floor((Date.now() - dt.getTime()) / (1000 * 60 * 60 * 24));
}

function aEcheanceProche(dossier) {
  const echeances = calculerEcheances(
    dossier.date_reception_offre,
    dossier.date_signature_notaire
  );
  const jScrivener = joursAvant(echeances?.dateScrivener);
  const jSignature = joursAvant(dossier.date_signature_notaire);
  return (
    (jScrivener !== null && jScrivener >= 0 && jScrivener <= 7) ||
    (jSignature !== null && jSignature >= 0 && jSignature <= 7)
  );
}

function estEnAttenteBanque(dossier) {
  const etapeEnCours = (dossier.etapes_json || []).find((e) => e.statut === 'en_cours');
  if (!etapeEnCours) return false;
  const titre = (etapeEnCours.titre || '').toLowerCase();
  return titre.includes('banque') || titre.includes('offre') || titre.includes('accord');
}

function aBesoinRelance(dossier) {
  if (dossier.archive) return false;
  const dateRef = dossier.updated_at || dossier.created_at;
  return joursDepuisMaj(dateRef) >= 7;
}

function styleEtapeCard(statut) {
  if (statut === 'valide') return 'border-emerald-200 bg-emerald-50/40';
  if (statut === 'en_cours') return 'border-blue-300 bg-blue-50/50 ring-1 ring-blue-100';
  return 'border-slate-200 bg-white';
}

function styleSelectStatut(statut) {
  if (statut === 'valide') return 'border-emerald-300 bg-emerald-50 text-emerald-800';
  if (statut === 'en_cours') return 'border-blue-300 bg-blue-50 text-blue-800';
  if (statut === 'a_faire') return 'border-slate-300 bg-slate-100 text-slate-700';
  return 'border-slate-200 bg-white text-slate-500';
}

export default function DashboardCourtier() {
  const navigate = useNavigate();

  const [cabinetId, setCabinetId] = useState(null);
  const [dossiers, setDossiers] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState('tous'); // 'tous' | 'en_cours' | 'echeance' | 'archives'

  // Formulaire de création (repliable)
  const [afficherCreation, setAfficherCreation] = useState(false);
  const [clientNom, setClientNom] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [reference, setReference] = useState('');

  // États UI
  const [saving, setSaving] = useState(false);
  const [savedBadge, setSavedBadge] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [messageErreur, setMessageErreur] = useState('');
  const [messageSucces, setMessageSucces] = useState('');
  const [lienCopie, setLienCopie] = useState(false);

  // Mot de passe (panneau repliable)
  const [afficherSecurite, setAfficherSecurite] = useState(false);
  const [doitChangerMdp, setDoitChangerMdp] = useState(false);
  const [nouveauMdp, setNouveauMdp] = useState('');
  const [confirmationMdp, setConfirmationMdp] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [mdpMessage, setMdpMessage] = useState('');
  const [mdpErreur, setMdpErreur] = useState('');

  const afficherBadgeEnregistre = () => {
    setSavedBadge(true);
    window.setTimeout(() => setSavedBadge(false), 2600);
  };

  const chargerDossiers = async (idCabinet, preferId = null) => {
    const { data: liste, error } = await supabase
      .from('dossiers')
      .select('*')
      .eq('cabinet_id', idCabinet)
      .order('created_at', { ascending: false });

    if (error) {
      setMessageErreur('Impossible de charger les dossiers : ' + error.message);
      return;
    }

    const hydrates = (liste || []).map((d) => ({
      ...d,
      archive: Boolean(d.archive),
      etapes_json: normaliserEtapes(d.etapes_json),
    }));

    setDossiers(hydrates);

    if (preferId && hydrates.some((d) => d.id === preferId)) {
      setSelectedId(preferId);
    } else if (hydrates.length > 0) {
      setSelectedId((prev) => (hydrates.some((d) => d.id === prev) ? prev : hydrates[0].id));
    } else {
      setSelectedId(null);
    }
  };

  useEffect(() => {
    const initialiser = async () => {
      setLoading(true);
      setMessageErreur('');

      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData?.user) {
        setMessageErreur('Session introuvable. Veuillez vous reconnecter.');
        setLoading(false);
        return;
      }

      const forceMdp = Boolean(userData.user.user_metadata?.doit_changer_mdp);
      setDoitChangerMdp(forceMdp);
      if (forceMdp) setAfficherSecurite(true);

      const { data: courtier, error: courtierError } = await supabase
        .from('courtiers')
        .select('cabinet_id')
        .eq('id', userData.user.id)
        .single();

      if (courtierError || !courtier?.cabinet_id) {
        setMessageErreur(
          'Compte courtier non lié à un cabinet. Vérifiez la table courtiers dans Supabase.'
        );
        setLoading(false);
        return;
      }

      setCabinetId(courtier.cabinet_id);
      await chargerDossiers(courtier.cabinet_id);
      setLoading(false);
    };

    initialiser();
  }, []);

  const dossiersActifs = useMemo(() => dossiers.filter((d) => !d.archive), [dossiers]);

  const kpis = useMemo(() => {
    return {
      actifs: dossiersActifs.length,
      enAttenteBanque: dossiersActifs.filter(estEnAttenteBanque).length,
      echeances7j: dossiersActifs.filter(aEcheanceProche).length,
    };
  }, [dossiersActifs]);

  const dossiersFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    const filtres = dossiers.filter((d) => {
      const matchRecherche =
        !terme ||
        (d.client_nom || '').toLowerCase().includes(terme) ||
        (d.reference_dossier || '').toLowerCase().includes(terme) ||
        (d.client_email || '').toLowerCase().includes(terme);

      if (!matchRecherche) return false;

      if (filtre === 'archives') return d.archive === true;
      if (d.archive) return false;

      if (filtre === 'en_cours') {
        return (d.etapes_json || []).some((e) => e.statut === 'en_cours');
      }
      if (filtre === 'echeance') {
        return aEcheanceProche(d);
      }
      return true;
    });

    return [...filtres].sort((a, b) => {
      const priorite = (d) => {
        if (d.archive) return 3;
        if (aEcheanceProche(d)) return 0;
        if (aBesoinRelance(d)) return 1;
        return 2;
      };
      const diff = priorite(a) - priorite(b);
      if (diff !== 0) return diff;
      const dateA = new Date(a.updated_at || a.created_at || 0).getTime();
      const dateB = new Date(b.updated_at || b.created_at || 0).getTime();
      return dateB - dateA;
    });
  }, [dossiers, recherche, filtre]);

  const dossierActif = dossiers.find((d) => d.id === selectedId) || null;

  const mettreAJourLocal = (updaterFn) => {
    if (!dossierActif) return;
    setMessageSucces('');
    setDossiers((prev) =>
      prev.map((d) => (d.id === dossierActif.id ? updaterFn(d) : d))
    );
  };

  const setStatutEtape = (etapeId, nouveauStatut) => {
    mettreAJourLocal((d) => ({
      ...d,
      etapes_json: d.etapes_json.map((etape) =>
        etape.id === etapeId ? { ...etape, statut: nouveauStatut } : etape
      ),
    }));
  };

  const setCommentaireEtape = (etapeId, nouveauCommentaire) => {
    mettreAJourLocal((d) => ({
      ...d,
      etapes_json: d.etapes_json.map((etape) =>
        etape.id === etapeId ? { ...etape, commentaire: nouveauCommentaire } : etape
      ),
    }));
  };

  const sauvegarderDossier = async () => {
    if (!dossierActif) return;
    setSaving(true);
    setMessageErreur('');
    setMessageSucces('');

    const maintenant = new Date().toISOString();
    const { error } = await supabase
      .from('dossiers')
      .update({
        date_reception_offre: dossierActif.date_reception_offre || null,
        date_signature_notaire: dossierActif.date_signature_notaire || null,
        etapes_json: dossierActif.etapes_json,
        note_courtier: dossierActif.note_courtier || '',
        updated_at: maintenant,
      })
      .eq('id', dossierActif.id);

    setSaving(false);
    if (error) {
      setMessageErreur('Erreur lors de la sauvegarde : ' + error.message);
      return;
    }

    setDossiers((prev) =>
      prev.map((d) => (d.id === dossierActif.id ? { ...d, updated_at: maintenant } : d))
    );
    afficherBadgeEnregistre();
  };

  const avancerEtapeRapide = async (dossier, event) => {
    if (event) event.stopPropagation();
    const etapesCopie = [...normaliserEtapes(dossier.etapes_json)];
    const idxEnCours = etapesCopie.findIndex((e) => e.statut === 'en_cours');

    if (idxEnCours === -1) {
      const idxSuivant = etapesCopie.findIndex((e) => e.statut !== 'valide');
      if (idxSuivant === -1) return;
      etapesCopie[idxSuivant] = { ...etapesCopie[idxSuivant], statut: 'en_cours' };
    } else {
      etapesCopie[idxEnCours] = { ...etapesCopie[idxEnCours], statut: 'valide' };
      if (idxEnCours + 1 < etapesCopie.length) {
        etapesCopie[idxEnCours + 1] = {
          ...etapesCopie[idxEnCours + 1],
          statut: 'en_cours',
        };
      }
    }

    setSaving(true);
    setMessageErreur('');
    const maintenant = new Date().toISOString();

    const { error } = await supabase
      .from('dossiers')
      .update({
        etapes_json: etapesCopie,
        updated_at: maintenant,
      })
      .eq('id', dossier.id);

    setSaving(false);
    if (error) {
      setMessageErreur('Impossible de faire avancer l’étape : ' + error.message);
      return;
    }

    setDossiers((prev) =>
      prev.map((d) =>
        d.id === dossier.id ? { ...d, etapes_json: etapesCopie, updated_at: maintenant } : d
      )
    );
    afficherBadgeEnregistre();
  };

  const basculerArchive = async (dossier) => {
    setSaving(true);
    setMessageErreur('');
    const nouvelEtat = !dossier.archive;
    const maintenant = new Date().toISOString();

    const { error } = await supabase
      .from('dossiers')
      .update({
        archive: nouvelEtat,
        updated_at: maintenant,
      })
      .eq('id', dossier.id);

    setSaving(false);
    if (error) {
      setMessageErreur('Erreur lors de l’archivage : ' + error.message);
      return;
    }

    setDossiers((prev) =>
      prev.map((d) =>
        d.id === dossier.id ? { ...d, archive: nouvelEtat, updated_at: maintenant } : d
      )
    );
    setMessageSucces(nouvelEtat ? 'Dossier archivé.' : 'Dossier restauré dans les actifs.');
    afficherBadgeEnregistre();
  };

  const creerDossier = async (e) => {
    e.preventDefault();
    if (!cabinetId) {
      setMessageErreur('Cabinet non identifié.');
      return;
    }

    setMessageErreur('');
    setMessageSucces('');

    const { data: created, error } = await supabase
      .from('dossiers')
      .insert({
        cabinet_id: cabinetId,
        reference_dossier: reference.trim() || `DOS-${Date.now().toString().slice(-5)}`,
        client_nom: clientNom.trim(),
        client_email: clientEmail.trim(),
        etapes_json: ETAPES_DEFAUT,
        correspondants_json: CORRESPONDANTS_DEFAUT,
        archive: false,
      })
      .select()
      .single();

    if (error) {
      setMessageErreur('Erreur création dossier : ' + error.message);
      return;
    }

    if (created) {
      setClientNom('');
      setClientEmail('');
      setReference('');
      setAfficherCreation(false);
      setFiltre('tous');
      await chargerDossiers(cabinetId, created.id);
      setMessageSucces('Nouveau dossier créé.');
      afficherBadgeEnregistre();
    }
  };

  const supprimerDossier = async () => {
    if (!dossierActif || !cabinetId) return;

    const confirme = window.confirm(
      `Supprimer définitivement le dossier ${dossierActif.reference_dossier} (${dossierActif.client_nom}) ?`
    );
    if (!confirme) return;

    setDeleting(true);
    setMessageErreur('');
    setMessageSucces('');

    const idASupprimer = dossierActif.id;
    const { error } = await supabase
      .from('dossiers')
      .delete()
      .eq('id', idASupprimer)
      .eq('cabinet_id', cabinetId);

    setDeleting(false);
    if (error) {
      setMessageErreur('Erreur lors de la suppression : ' + error.message);
      return;
    }

    const restants = dossiers.filter((d) => d.id !== idASupprimer);
    setDossiers(restants);
    setSelectedId(restants.length > 0 ? restants[0].id : null);
    setMessageSucces('Dossier supprimé.');
  };

  const copierLienClient = (token) => {
    const url = `${window.location.origin}/suivi?token=${token}`;
    navigator.clipboard.writeText(url);
    setLienCopie(true);
    window.setTimeout(() => setLienCopie(false), 2200);
  };

  const handleChangerMotDePasse = async (e) => {
    e.preventDefault();
    setMdpMessage('');
    setMdpErreur('');

    if (nouveauMdp.length < 8) {
      setMdpErreur('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    if (nouveauMdp !== confirmationMdp) {
      setMdpErreur('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setUpdatingPassword(true);
    const { error } = await supabase.auth.updateUser({
      password: nouveauMdp,
      data: { doit_changer_mdp: false },
    });
    setUpdatingPassword(false);

    if (error) {
      setMdpErreur('Impossible de mettre à jour le mot de passe : ' + error.message);
      return;
    }

    setDoitChangerMdp(false);
    setNouveauMdp('');
    setConfirmationMdp('');
    setMdpMessage('Mot de passe mis à jour avec succès.');
  };

  const handleDeconnexion = async () => {
    await supabase.auth.signOut();
    navigate('/login', { replace: true });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-blue-700 animate-spin" />
          <span className="text-sm font-medium">Chargement de votre espace courtier...</span>
        </div>
      </div>
    );
  }

  const echeances = dossierActif
    ? calculerEcheances(dossierActif.date_reception_offre, dossierActif.date_signature_notaire)
    : null;

  const etapes = dossierActif ? normaliserEtapes(dossierActif.etapes_json) : [];
  const nbValideesActif = etapes.filter((e) => e.statut === 'valide').length;
  const pctActif = etapes.length > 0 ? Math.round((nbValideesActif / etapes.length) * 100) : 0;

  return (
    <div className="min-h-screen bg-slate-50/80 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-sm shadow-sm">
              SC
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                  Espace Courtier
                </h1>
                {savedBadge && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    Enregistré ✓
                  </span>
                )}
              </div>
              <p className="hidden sm:block text-[11px] text-slate-500">
                Pilotage des dossiers & suivi client en temps réel
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAfficherCreation((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-800 transition"
            >
              <span>{afficherCreation ? 'Fermer' : '+ Nouveau dossier'}</span>
            </button>
            <button
              type="button"
              onClick={() => setAfficherSecurite((v) => !v)}
              className={`px-3 py-2 rounded-xl border text-xs font-medium transition ${
                afficherSecurite
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Sécurité
            </button>
            <button
              type="button"
              onClick={handleDeconnexion}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition"
            >
              Déconnexion
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {doitChangerMdp && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800 flex flex-wrap items-center justify-between gap-2">
            <span>
              Vous utilisez un mot de passe temporaire. Pensez à le personnaliser ci-dessous.
            </span>
            <button
              type="button"
              onClick={() => setAfficherSecurite(true)}
              className="text-xs font-semibold underline hover:text-amber-950"
            >
              Modifier maintenant
            </button>
          </div>
        )}

        {messageErreur && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {messageErreur}
          </div>
        )}

        {messageSucces && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
            {messageSucces}
          </div>
        )}

        {afficherSecurite && (
          <form
            id="changer-mot-de-passe"
            onSubmit={handleChangerMotDePasse}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold text-slate-900 text-sm">
                  Changer mon mot de passe
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Recommandé dès votre première connexion si un mot de passe temporaire vous a
                  été remis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAfficherSecurite(false)}
                className="text-xs text-slate-400 hover:text-slate-700"
              >
                Fermer
              </button>
            </div>

            {mdpErreur && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {mdpErreur}
              </div>
            )}

            {mdpMessage && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
                {mdpMessage}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <input
                type="password"
                required
                minLength={8}
                placeholder="Nouveau mot de passe (8 car. min.)"
                value={nouveauMdp}
                onChange={(e) => setNouveauMdp(e.target.value)}
                className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Confirmer le mot de passe"
                value={confirmationMdp}
                onChange={(e) => setConfirmationMdp(e.target.value)}
                className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                disabled={updatingPassword}
                className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 transition"
              >
                {updatingPassword ? 'Mise à jour...' : 'Mettre à jour'}
              </button>
            </div>
          </form>
        )}

        {afficherCreation && (
          <form
            onSubmit={creerDossier}
            className="bg-white p-5 rounded-2xl border border-blue-200 shadow-sm space-y-3"
          >
            <div className="text-sm font-semibold text-slate-900">
              Créer un nouveau dossier de financement
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                placeholder="Référence (ex. DOS-2026-001)"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="text"
                required
                placeholder="Nom du client (ex. M. & Mme Dupont)"
                value={clientNom}
                onChange={(e) => setClientNom(e.target.value)}
                className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="email"
                required
                placeholder="Email du client"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                className="bg-blue-700 text-white rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-blue-800 transition"
              >
                Créer le dossier
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                Dossiers actifs
              </div>
              <div className="text-3xl font-bold text-slate-900 mt-1">{kpis.actifs}</div>
            </div>
            <div className="h-11 w-11 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center text-lg">
              📁
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                En attente banque / offre
              </div>
              <div className="text-3xl font-bold text-blue-700 mt-1">
                {kpis.enAttenteBanque}
              </div>
            </div>
            <div className="h-11 w-11 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center text-lg">
              🏦
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                Scrivener / signatures (≤ 7j)
              </div>
              <div className="text-3xl font-bold text-amber-600 mt-1">{kpis.echeances7j}</div>
            </div>
            <div className="h-11 w-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-lg">
              ⏳
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-4 space-y-3 lg:sticky lg:top-20">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
              <div className="relative flex items-center">
                <input
                  type="text"
                  placeholder="Rechercher un client, réf., email..."
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                  className="w-full border border-slate-200 bg-slate-50 rounded-xl pl-3.5 pr-16 py-2 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600 transition"
                />
                {recherche && (
                  <button
                    type="button"
                    onClick={() => setRecherche('')}
                    className="absolute right-2 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-500 hover:bg-slate-200/60"
                  >
                    Effacer
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'tous', label: 'Tous' },
                  { id: 'en_cours', label: 'En cours' },
                  { id: 'echeance', label: 'Échéance ≤ 7j' },
                  { id: 'archives', label: 'Archivés' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFiltre(item.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      filtre === item.id
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 max-h-[calc(100vh-260px)] overflow-y-auto pr-1">
              {dossiersFiltres.length === 0 ? (
                <div className="bg-white p-6 rounded-2xl border border-slate-200/80 text-center text-sm text-slate-500">
                  Aucun dossier ne correspond à ce filtre.
                </div>
              ) : (
                dossiersFiltres.map((d) => {
                  const proche = !d.archive && aEcheanceProche(d);
                  const relance = aBesoinRelance(d);
                  const etapesDossier = normaliserEtapes(d.etapes_json);
                  const validees = etapesDossier.filter((e) => e.statut === 'valide').length;
                  const pct =
                    etapesDossier.length > 0
                      ? Math.round((validees / etapesDossier.length) * 100)
                      : 0;
                  const etapeEnCours = etapesDossier.find((e) => e.statut === 'en_cours');
                  const actif = d.id === selectedId;

                  return (
                    <div
                      key={d.id}
                      onClick={() => {
                        setSelectedId(d.id);
                        setMessageSucces('');
                      }}
                      className={`w-full cursor-pointer text-left p-4 rounded-2xl border transition space-y-2.5 ${
                        actif
                          ? 'bg-blue-50/70 border-blue-500 shadow-sm ring-1 ring-blue-100'
                          : 'bg-white border-slate-200/80 hover:border-slate-300 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold tracking-wide text-blue-700">
                            {d.reference_dossier}
                          </div>
                          <div className="font-semibold text-slate-900 truncate">
                            {d.client_nom}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          {proche && (
                            <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                              Échéance ≤ 7j
                            </span>
                          )}
                          {relance && (
                            <span className="rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                              Relance
                            </span>
                          )}
                          {d.archive && (
                            <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              Archivé
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>Progression</span>
                          <span className="font-semibold text-slate-700">
                            {validees}/{etapesDossier.length} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              d.archive ? 'bg-slate-400' : 'bg-blue-600'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {etapeEnCours && !d.archive && (
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <span className="text-[11px] text-slate-600 truncate">
                            {etapeEnCours.titre}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => avancerEtapeRapide(d, e)}
                            disabled={saving}
                            className="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition"
                          >
                            Valider →
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          <section className="lg:col-span-8">
            {!dossierActif ? (
              <div className="bg-white p-12 rounded-2xl border border-slate-200/80 text-center text-slate-500">
                Créez ou sélectionnez un dossier dans la liste pour afficher son suivi.
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-slate-100 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-blue-50 border border-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                          {dossierActif.reference_dossier}
                        </span>
                        {dossierActif.archive && (
                          <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                            Archivé
                          </span>
                        )}
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1.5">
                        {dossierActif.client_nom}
                      </h2>
                      <p className="text-xs text-slate-500">{dossierActif.client_email}</p>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-medium text-slate-500">Avancement global</div>
                      <div className="text-xl font-bold text-blue-700">{pctActif}%</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => avancerEtapeRapide(dossierActif)}
                      disabled={saving}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 transition"
                    >
                      Valider & avancer →
                    </button>
                    <a
                      href={`/suivi?token=${dossierActif.access_token}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                    >
                      Voir comme le client
                    </a>
                    <button
                      type="button"
                      onClick={() => copierLienClient(dossierActif.access_token)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                    >
                      {lienCopie ? 'Lien copié ✓' : 'Copier lien'}
                    </button>
                    <button
                      type="button"
                      onClick={() => basculerArchive(dossierActif)}
                      disabled={saving}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition"
                    >
                      {dossierActif.archive ? 'Désarchiver' : 'Archiver'}
                    </button>
                    <button
                      type="button"
                      onClick={supprimerDossier}
                      disabled={deleting}
                      className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-medium hover:bg-red-100 disabled:opacity-50 transition"
                    >
                      {deleting ? 'Suppression...' : 'Supprimer'}
                    </button>
                    <button
                      type="button"
                      onClick={sauvegarderDossier}
                      disabled={saving}
                      className="ml-auto px-5 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 shadow-sm transition"
                    >
                      {saving ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-8">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
                      <label className="block text-xs font-semibold text-slate-700">
                        Réception offre de prêt
                      </label>
                      <input
                        type="date"
                        value={dossierActif.date_reception_offre || ''}
                        onChange={(e) =>
                          mettreAJourLocal((d) => ({
                            ...d,
                            date_reception_offre: e.target.value,
                          }))
                        }
                        className="w-full border border-slate-200 bg-white rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      {echeances?.dateScrivener && (
                        <p className="text-[11px] font-medium text-blue-700">
                          Scrivener (+11j) : {formatDateFr(echeances.dateScrivener)} • Fin (30j) :{' '}
                          {formatDateFr(echeances.dateValiditeOffre)}
                        </p>
                      )}
                    </div>

                    <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
                      <label className="block text-xs font-semibold text-slate-700">
                        Signature chez le notaire
                      </label>
                      <input
                        type="date"
                        value={dossierActif.date_signature_notaire || ''}
                        onChange={(e) =>
                          mettreAJourLocal((d) => ({
                            ...d,
                            date_signature_notaire: e.target.value,
                          }))
                        }
                        className="w-full border border-slate-200 bg-white rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      {echeances?.limiteApportJ4 && (
                        <p className="text-[11px] font-medium text-slate-600">
                          Appel fonds (J-6) : {formatDateFr(echeances.limiteAppelFondsJ6)} •
                          Apport (J-4) : {formatDateFr(echeances.limiteApportJ4)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900">
                        Suivi du dossier ({etapes.length} étapes)
                      </h3>
                      <span className="text-xs font-semibold text-slate-500">
                        {nbValideesActif} / {etapes.length} validées
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {etapes.map((etape, index) => (
                        <div
                          key={etape.id}
                          className={`rounded-2xl border p-4 space-y-2.5 transition ${styleEtapeCard(
                            etape.statut
                          )}`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                              <span
                                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold ${
                                  etape.statut === 'valide'
                                    ? 'bg-emerald-600 text-white'
                                    : etape.statut === 'en_cours'
                                    ? 'bg-blue-700 text-white'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {index + 1}
                              </span>
                              <span>{etape.titre}</span>
                            </div>

                            <select
                              value={etape.statut ?? ''}
                              onChange={(e) => setStatutEtape(etape.id, e.target.value)}
                              className={`border rounded-xl px-3 py-1.5 text-xs font-semibold self-start sm:self-auto focus:outline-none focus:ring-2 focus:ring-blue-600 ${styleSelectStatut(
                                etape.statut
                              )}`}
                            >
                              <option value="">— Aucun statut —</option>
                              <option value="a_faire">À faire</option>
                              <option value="en_cours">En cours</option>
                              <option value="valide">Validé</option>
                            </select>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {SNIPPETS_COMMENTAIRES.map((s) => (
                              <button
                                key={s.label}
                                type="button"
                                onClick={() => setCommentaireEtape(etape.id, s.texte)}
                                className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition"
                              >
                                + {s.label}
                              </button>
                            ))}
                          </div>

                          <input
                            type="text"
                            placeholder="Ajouter un commentaire pour cette étape (visible côté client)..."
                            value={etape.commentaire || ''}
                            onChange={(e) => setCommentaireEtape(etape.id, e.target.value)}
                            className="w-full border border-slate-200 bg-white rounded-xl px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 space-y-2">
                    <h3 className="font-bold text-sm text-slate-900">Message / Note au client</h3>
                    <textarea
                      rows={3}
                      placeholder="Information affichée sur l'espace de suivi client..."
                      value={dossierActif.note_courtier || ''}
                      onChange={(e) =>
                        mettreAJourLocal((d) => ({ ...d, note_courtier: e.target.value }))
                      }
                      className="w-full border border-slate-200 bg-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}