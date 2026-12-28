import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileSignature,
  FolderOpen,
  Calculator,
  Building2,
  Send,
  Handshake,
  ShieldCheck,
  FileCheck2,
  Clock,
  CheckCircle2,
  Landmark,
  Banknote,
  KeyRound,
  Home,
  Briefcase,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Calendar,
  MessageSquare,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { normaliserEtapes } from '../lib/dossierSchema';
import { calculerEcheances, formatDateFr } from '../lib/delaisImmo';

const ICONES_PAR_ETAPE = [
  Handshake,
  Calculator,
  FolderOpen,
  FileCheck2,
  Briefcase,
  Building2,
  Send,
  Clock,
  Sparkles,
  ShieldCheck,
  Landmark,
  FileSignature,
  CheckCircle2,
  Banknote,
  Home,
  KeyRound,
];

function getIconeEtape(index) {
  return ICONES_PAR_ETAPE[index] || CheckCircle2;
}

function badgeStatut(statut) {
  if (statut === 'valide') {
    return {
      label: 'Validé',
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    };
  }
  if (statut === 'en_cours') {
    return {
      label: 'En cours',
      classes: 'bg-amber-50 text-amber-800 border-amber-300',
    };
  }
  if (statut === 'a_faire') {
    return {
      label: 'À faire',
      classes: 'bg-slate-100 text-slate-600 border-slate-200',
    };
  }
  return null;
}

function trouverIndexInitial(etapes) {
  if (!Array.isArray(etapes) || etapes.length === 0) return 0;

  const idxEnCours = etapes.findIndex((e) => e.statut === 'en_cours');
  if (idxEnCours !== -1) return idxEnCours;

  const idxAFaire = etapes.findIndex((e) => e.statut === 'a_faire');
  if (idxAFaire !== -1) return idxAFaire;

  return 0;
}

export default function SuiviClient() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [dossier, setDossier] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erreur, setErreur] = useState('');
  const [indexActif, setIndexActif] = useState(0);

  const cartesRefs = useRef([]);
  const pastillesRefs = useRef([]);
  const initialisationFaiteRef = useRef(false);

  useEffect(() => {
    let actif = true;
    initialisationFaiteRef.current = false;

    const chargerDossierClient = async () => {
      setLoading(true);
      setErreur('');

      if (!token.trim()) {
        if (actif) {
          setErreur('Lien de suivi invalide ou incomplet (jeton manquant).');
          setLoading(false);
        }
        return;
      }

      const { data, error } = await supabase.rpc('lire_dossier_client', {
        p_token: token.trim(),
      });

      if (!actif) return;

      if (error) {
        setErreur('Impossible de charger le dossier : ' + error.message);
        setLoading(false);
        return;
      }

      const ligne = Array.isArray(data) ? data[0] : data;
      if (!ligne) {
        setErreur('Aucun dossier trouvé pour ce lien de suivi.');
        setLoading(false);
        return;
      }

      setDossier(ligne);
      setLoading(false);
    };

    chargerDossierClient();

    return () => {
      actif = false;
    };
  }, [token]);

  const etapes = useMemo(
    () => (dossier ? normaliserEtapes(dossier.etapes_json) : []),
    [dossier]
  );

  const echeances = useMemo(
    () =>
      dossier
        ? calculerEcheances(dossier.date_reception_offre, dossier.date_signature_notaire)
        : null,
    [dossier]
  );

  const centrerElement = useCallback((idx, behavior = 'smooth') => {
    cartesRefs.current[idx]?.scrollIntoView({
      behavior,
      inline: 'center',
      block: 'nearest',
    });
    pastillesRefs.current[idx]?.scrollIntoView({
      behavior,
      inline: 'center',
      block: 'nearest',
    });
  }, []);

  useEffect(() => {
    if (etapes.length === 0 || initialisationFaiteRef.current) return;

    const depart = trouverIndexInitial(etapes);
    setIndexActif(depart);
    initialisationFaiteRef.current = true;

    requestAnimationFrame(() => {
      centrerElement(depart, 'smooth');
    });
  }, [etapes, centrerElement]);

  const allerVersEtape = useCallback(
    (nouvelIndex) => {
      if (etapes.length === 0) return;
      const borne = Math.max(0, Math.min(etapes.length - 1, nouvelIndex));
      setIndexActif(borne);
      centrerElement(borne, 'smooth');
    },
    [etapes.length, centrerElement]
  );

  // Navigation au clavier via les flèches Gauche / Droite
  useEffect(() => {
    if (loading || erreur || etapes.length === 0) return;

    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        allerVersEtape(indexActif - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        allerVersEtape(indexActif + 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loading, erreur, etapes.length, indexActif, allerVersEtape]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-slate-600 text-sm">
        Chargement de votre suivi de dossier...
      </div>
    );
  }

  if (erreur || !dossier) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-7 shadow-sm space-y-2">
          <h1 className="text-lg font-bold text-slate-900">Suivi indisponible</h1>
          <p className="text-sm text-red-700">{erreur || 'Dossier introuvable.'}</p>
        </div>
      </div>
    );
  }

  const nbValidees = etapes.filter((e) => e.statut === 'valide').length;
  const pourcentage = etapes.length > 0 ? Math.round((nbValidees / etapes.length) * 100) : 0;
  const etapeCourante = etapes[indexActif] || etapes[0];
  const IconeCourante = getIconeEtape(indexActif);
  const badgeCourant = etapeCourante ? badgeStatut(etapeCourante.statut) : null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100/80 via-slate-50 to-slate-100/60 py-8 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* En-tête premium */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 text-white text-[11px] font-semibold tracking-wider uppercase">
                Dossier {dossier.reference_dossier}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Suivi de financement — {dossier.client_nom}
              </h1>
              <p className="text-sm text-slate-500">
                Consultez en temps réel l’avancement de votre projet immobilier.
              </p>
            </div>

            <div className="shrink-0 bg-slate-50 border border-slate-200/80 rounded-2xl px-5 py-3.5 min-w-[170px]">
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                Avancement global
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-bold tracking-tight text-slate-900">
                  {pourcentage}%
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {nbValidees}/{etapes.length} validées
                </span>
              </div>
            </div>
          </div>

          {/* Barre de progression */}
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${pourcentage}%` }}
            />
          </div>

          {/* Échéances clés */}
          {(dossier.date_reception_offre || dossier.date_signature_notaire) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
              {dossier.date_reception_offre && (
                <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/70 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    Offre de prêt
                  </div>
                  <div className="text-sm text-slate-700">
                    Réception : <span className="font-semibold text-slate-900">{formatDateFr(dossier.date_reception_offre)}</span>
                  </div>
                  {echeances?.dateScrivener && (
                    <div className="text-xs text-blue-700 font-medium">
                      Fin délai Scrivener (+11j) : {formatDateFr(echeances.dateScrivener)}
                    </div>
                  )}
                  {echeances?.dateValiditeOffre && (
                    <div className="text-xs text-slate-500">
                      Fin de validité (30j) : {formatDateFr(echeances.dateValiditeOffre)}
                    </div>
                  )}
                </div>
              )}

              {dossier.date_signature_notaire && (
                <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/70 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                    <Home className="w-4 h-4 text-emerald-600" />
                    Signature notaire
                  </div>
                  <div className="text-sm text-slate-700">
                    Date prévue : <span className="font-semibold text-slate-900">{formatDateFr(dossier.date_signature_notaire)}</span>
                  </div>
                  {echeances?.limiteAppelFondsJ6 && (
                    <div className="text-xs text-slate-600">
                      Appel de fonds (J-6 ouvrés) : {formatDateFr(echeances.limiteAppelFondsJ6)}
                    </div>
                  )}
                  {echeances?.limiteApportJ4 && (
                    <div className="text-xs text-slate-500">
                      Apport personnel (J-4 ouvrés) : {formatDateFr(echeances.limiteApportJ4)}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Note globale du courtier */}
        {dossier.note_courtier?.trim() && (
          <div className="bg-blue-50/80 border border-blue-200/80 rounded-3xl p-5 sm:p-6 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xs font-bold uppercase tracking-wider text-blue-800">
                Message de votre courtier
              </h2>
              <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {dossier.note_courtier}
              </p>
            </div>
          </div>
        )}

        {/* Parcours horizontal interactif des 16 étapes */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                Votre parcours ({etapes.length} étapes)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Étape {indexActif + 1} sur {etapes.length} — cliquez ou utilisez les flèches du clavier (← / →)
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => allerVersEtape(indexActif - 1)}
                disabled={indexActif <= 0}
                aria-label="Étape précédente"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 hover:border-slate-300 disabled:opacity-35 disabled:pointer-events-none transition"
              >
                <ChevronLeft className="w-4 h-4" />
                Précédente
              </button>
              <button
                type="button"
                onClick={() => allerVersEtape(indexActif + 1)}
                disabled={indexActif >= etapes.length - 1}
                aria-label="Étape suivante"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 hover:border-slate-300 disabled:opacity-35 disabled:pointer-events-none transition"
              >
                Suivante
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mini-piste horizontale des 16 étapes */}
          <div className="overflow-x-auto">
            <div className="flex items-center min-w-max px-3 py-4">
              {etapes.map((etape, idx) => {
                const estSelectionnee = idx === indexActif;
                const estEnCours = etape.statut === 'en_cours';
                const estValide = etape.statut === 'valide';

                let pastilleClasses =
                  'bg-slate-100 text-slate-500 border-slate-200 hover:border-slate-300';
                if (estValide) {
                  pastilleClasses =
                    'bg-emerald-500 text-white border-emerald-500';
                } else if (estEnCours) {
                  pastilleClasses =
                    'bg-amber-500 text-white border-amber-500';
                }

                return (
                  <div key={etape.id} className="flex items-center">
                    <button
                      ref={(el) => {
                        pastillesRefs.current[idx] = el;
                      }}
                      type="button"
                      onClick={() => allerVersEtape(idx)}
                      title={`Étape ${idx + 1} : ${etape.titre}`}
                      className={`w-9 h-9 rounded-full border text-xs font-bold flex items-center justify-center transition-all duration-200 ${pastilleClasses} ${
                        estSelectionnee
                          ? 'ring-2 ring-blue-600 ring-offset-2 ring-offset-white scale-110 shadow-sm'
                          : ''
                      }`}
                    >
                      {idx + 1}
                    </button>
                    {idx < etapes.length - 1 && (
                      <div
                        className={`w-5 sm:w-7 h-0.5 transition-colors ${
                          estValide ? 'bg-emerald-400' : 'bg-slate-200'
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Carte focus de l'étape active */}
          {etapeCourante && (
            <div
              className={`rounded-3xl border p-6 sm:p-7 transition-all duration-300 ${
                etapeCourante.statut === 'en_cours'
                  ? 'bg-gradient-to-br from-amber-50/80 via-white to-amber-50/40 border-2 border-amber-400 shadow-lg shadow-amber-100/70'
                  : etapeCourante.statut === 'valide'
                  ? 'bg-gradient-to-br from-emerald-50/50 to-white border-emerald-200 shadow-sm'
                  : 'bg-slate-50/70 border-slate-200/90 shadow-sm'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div
                    className={`shrink-0 rounded-2xl flex items-center justify-center transition-all ${
                      etapeCourante.statut === 'en_cours'
                        ? 'w-16 h-16 bg-amber-500 text-white shadow-md ring-4 ring-amber-100'
                        : etapeCourante.statut === 'valide'
                        ? 'w-14 h-14 bg-emerald-500 text-white shadow-sm'
                        : 'w-14 h-14 bg-white border border-slate-200 text-slate-500'
                    }`}
                  >
                    <IconeCourante
                      className={
                        etapeCourante.statut === 'en_cours'
                          ? 'w-8 h-8'
                          : 'w-6 h-6'
                      }
                      strokeWidth={2}
                    />
                  </div>

                  <div>
                    <div
                      className={`text-xs font-bold uppercase tracking-wider ${
                        etapeCourante.statut === 'en_cours'
                          ? 'text-amber-700'
                          : etapeCourante.statut === 'valide'
                          ? 'text-emerald-700'
                          : 'text-slate-500'
                      }`}
                    >
                      Étape {indexActif + 1} sur {etapes.length}
                    </div>
                    <h3
                      className={`font-bold text-slate-900 mt-0.5 ${
                        etapeCourante.statut === 'en_cours'
                          ? 'text-xl sm:text-2xl'
                          : 'text-lg sm:text-xl'
                      }`}
                    >
                      {etapeCourante.titre}
                    </h3>
                  </div>
                </div>

                {badgeCourant && (
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-full border self-start sm:self-auto shrink-0 ${badgeCourant.classes}`}
                  >
                    {etapeCourante.statut === 'en_cours' && (
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                    )}
                    {badgeCourant.label}
                  </span>
                )}
              </div>

              {etapeCourante.commentaire?.trim() && (
                <div className="mt-5 text-sm rounded-2xl px-4 py-3.5 bg-white border border-slate-200/80 text-slate-700 leading-relaxed">
                  <span className="font-semibold text-slate-900">Commentaire : </span>
                  {etapeCourante.commentaire}
                </div>
              )}
            </div>
          )}

          {/* Rail horizontal scrollable des 16 cartes */}
          <div className="pt-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Aperçu horizontal du parcours
            </div>
            <div className="flex items-stretch gap-4 overflow-x-auto px-2 py-3 snap-x snap-mandatory">
              {etapes.map((etape, idx) => {
                const Icone = getIconeEtape(idx);
                const badge = badgeStatut(etape.statut);
                const estEnCours = etape.statut === 'en_cours';
                const estValide = etape.statut === 'valide';
                const estSelectionnee = idx === indexActif;

                let railCarteClasses =
                  'bg-slate-50/70 border-slate-200 w-56 sm:w-64 p-4 opacity-85 hover:opacity-100';
                if (estValide) {
                  railCarteClasses =
                    'bg-emerald-50/40 border-emerald-200 w-56 sm:w-64 p-4';
                }
                if (estEnCours) {
                  railCarteClasses =
                    'bg-amber-50/60 border-2 border-amber-400 w-64 sm:w-72 p-5 shadow-md';
                }

                return (
                  <div
                    key={etape.id}
                    ref={(el) => {
                      cartesRefs.current[idx] = el;
                    }}
                    onClick={() => allerVersEtape(idx)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        allerVersEtape(idx);
                      }
                    }}
                    className={`shrink-0 snap-center rounded-2xl border cursor-pointer transition-all duration-200 flex flex-col justify-between gap-3 ${railCarteClasses} ${
                      estSelectionnee
                        ? 'ring-2 ring-blue-600 ring-offset-2 ring-offset-white opacity-100'
                        : ''
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`rounded-xl flex items-center justify-center ${
                            estEnCours
                              ? 'w-11 h-11 bg-amber-500 text-white shadow-sm'
                              : estValide
                              ? 'w-9 h-9 bg-emerald-500 text-white'
                              : 'w-9 h-9 bg-white border border-slate-200 text-slate-500'
                          }`}
                        >
                          <Icone
                            className={estEnCours ? 'w-6 h-6' : 'w-4 h-4'}
                            strokeWidth={2}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-slate-400">
                          #{idx + 1}
                        </span>
                      </div>

                      <div
                        className={`font-semibold text-slate-900 leading-snug ${
                          estEnCours ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'
                        }`}
                      >
                        {etape.titre}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 min-h-[24px]">
                      {badge ? (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${badge.classes}`}
                        >
                          {estEnCours && (
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                          )}
                          {badge.label}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Non renseigné</span>
                      )}

                      {etape.commentaire?.trim() && (
                        <span className="text-[11px] font-medium text-blue-700">
                          Note
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}