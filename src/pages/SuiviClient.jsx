import { useEffect, useMemo, useRef, useState } from 'react';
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
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { normaliserEtapes, normaliserCorrespondants } from '../lib/dossierSchema';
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
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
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

  const corr = useMemo(
    () => (dossier ? normaliserCorrespondants(dossier.correspondants_json) : null),
    [dossier]
  );

  const echeances = useMemo(
    () =>
      dossier
        ? calculerEcheances(dossier.date_reception_offre, dossier.date_signature_notaire)
        : null,
    [dossier]
  );

  useEffect(() => {
    if (etapes.length === 0 || initialisationFaiteRef.current) return;

    const depart = trouverIndexInitial(etapes);
    setIndexActif(depart);
    initialisationFaiteRef.current = true;

    requestAnimationFrame(() => {
      cartesRefs.current[depart]?.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    });
  }, [etapes]);

  const allerVersEtape = (nouvelIndex) => {
    if (etapes.length === 0) return;
    const borne = Math.max(0, Math.min(etapes.length - 1, nouvelIndex));
    setIndexActif(borne);

    cartesRefs.current[borne]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  };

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
        <div className="max-w-md w-full bg-white rounded-2xl border p-6 shadow-sm space-y-2">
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
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* En-tête et progression */}
        <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                Référence {dossier.reference_dossier}
              </div>
              <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
                Suivi de financement — {dossier.client_nom}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Vue en lecture seule mise à jour par votre courtier.
              </p>
            </div>

            <div className="text-right bg-slate-50 border rounded-xl px-4 py-2.5">
              <div className="text-xs text-slate-500">Progression</div>
              <div className="text-lg font-bold text-slate-900">
                {pourcentage} %{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({nbValidees}/{etapes.length})
                </span>
              </div>
            </div>
          </div>

          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-all duration-300"
              style={{ width: `${pourcentage}%` }}
            />
          </div>

          {(dossier.date_reception_offre || dossier.date_signature_notaire) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t text-xs">
              {dossier.date_reception_offre && (
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-1">
                  <div className="font-semibold text-slate-700">Offre de prêt</div>
                  <div className="text-slate-600">
                    Réception : {formatDateFr(dossier.date_reception_offre)}
                  </div>
                  {echeances?.dateScrivener && (
                    <div className="text-blue-700">
                      Fin délai Scrivener (+11j) : {formatDateFr(echeances.dateScrivener)}
                    </div>
                  )}
                  {echeances?.dateValiditeOffre && (
                    <div className="text-slate-600">
                      Fin validité (30j) : {formatDateFr(echeances.dateValiditeOffre)}
                    </div>
                  )}
                </div>
              )}

              {dossier.date_signature_notaire && (
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-1">
                  <div className="font-semibold text-slate-700">Signature notaire</div>
                  <div className="text-slate-600">
                    Date prévue : {formatDateFr(dossier.date_signature_notaire)}
                  </div>
                  {echeances?.limiteAppelFondsJ6 && (
                    <div className="text-slate-600">
                      Appel de fonds (J-6 ouvrés) : {formatDateFr(echeances.limiteAppelFondsJ6)}
                    </div>
                  )}
                  {echeances?.limiteApportJ4 && (
                    <div className="text-slate-600">
                      Apport (J-4 ouvrés) : {formatDateFr(echeances.limiteApportJ4)}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Message global du courtier */}
        {dossier.note_courtier?.trim() && (
          <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-5 space-y-1">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-blue-800">
              Message de votre courtier
            </h2>
            <p className="text-sm text-slate-800 whitespace-pre-line">
              {dossier.note_courtier}
            </p>
          </div>
        )}

        {/* Frise horizontale interactive des 16 étapes */}
        <div className="bg-white rounded-2xl border shadow-sm p-5 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Votre parcours ({etapes.length} étapes)
              </h2>
              <p className="text-xs text-slate-500">
                Étape {indexActif + 1} sur {etapes.length} — utilisez les flèches ou cliquez sur une étape
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => allerVersEtape(indexActif - 1)}
                disabled={indexActif <= 0}
                aria-label="Étape précédente"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition"
              >
                <ChevronLeft className="w-4 h-4" />
                Gauche
              </button>
              <button
                type="button"
                onClick={() => allerVersEtape(indexActif + 1)}
                disabled={indexActif >= etapes.length - 1}
                aria-label="Étape suivante"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition"
              >
                Droite
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mini-piste horizontale des 16 étapes */}
          <div className="overflow-x-auto pb-2">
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
                      type="button"
                      onClick={() => allerVersEtape(idx)}
                      title={`Étape ${idx + 1} : ${etape.titre}`}
                      className={`w-8 h-8 rounded-full border text-xs font-bold flex items-center justify-center transition ${pastilleClasses} ${
                        estSelectionnee
                          ? 'ring-2 ring-blue-600 ring-offset-2 ring-offset-white scale-110'
                          : ''
                      }`}
                    >
                      {idx + 1}
                    </button>
                    {idx < etapes.length - 1 && (
                      <div
                        className={`w-5 sm:w-7 h-0.5 ${
                          estValide ? 'bg-emerald-400' : 'bg-slate-200'
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Carte détaillée de l'étape sélectionnée */}
          {etapeCourante && (
            <div
              className={`rounded-2xl border p-5 sm:p-6 transition-all duration-300 ${
                etapeCourante.statut === 'en_cours'
                  ? 'bg-amber-50/40 border-2 border-amber-400 shadow-lg shadow-amber-100/70'
                  : etapeCourante.statut === 'valide'
                  ? 'bg-emerald-50/30 border-emerald-200 shadow-sm'
                  : 'bg-slate-50/60 border-slate-200 shadow-sm'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <div
                    className={`shrink-0 rounded-2xl flex items-center justify-center ${
                      etapeCourante.statut === 'en_cours'
                        ? 'w-14 h-14 sm:w-16 sm:h-16 bg-amber-500 text-white shadow-md ring-4 ring-amber-100'
                        : etapeCourante.statut === 'valide'
                        ? 'w-12 h-12 sm:w-14 sm:h-14 bg-emerald-500 text-white'
                        : 'w-12 h-12 sm:w-14 sm:h-14 bg-white border border-slate-200 text-slate-500'
                    }`}
                  >
                    <IconeCourante
                      className={
                        etapeCourante.statut === 'en_cours'
                          ? 'w-7 h-7 sm:w-8 sm:h-8'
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
                          ? 'text-lg sm:text-xl'
                          : 'text-base sm:text-lg'
                      }`}
                    >
                      {etapeCourante.titre}
                    </h3>
                  </div>
                </div>

                {badgeCourant && (
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border self-start sm:self-auto shrink-0 ${badgeCourant.classes}`}
                  >
                    {etapeCourante.statut === 'en_cours' && (
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                    )}
                    {badgeCourant.label}
                  </span>
                )}
              </div>

              {etapeCourante.commentaire?.trim() && (
                <div className="mt-4 text-xs sm:text-sm rounded-xl px-4 py-3 bg-white border border-slate-200/90 text-slate-700">
                  <span className="font-semibold text-slate-900">Commentaire : </span>
                  {etapeCourante.commentaire}
                </div>
              )}
            </div>
          )}

          {/* Rail horizontal scrollable de toutes les cartes d'étapes */}
          <div className="pt-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
              Aperçu horizontal du parcours
            </div>
            <div className="flex items-stretch gap-4 overflow-x-auto px-1 py-3 snap-x snap-mandatory">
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

                    <div className="flex items-center justify-between gap-2 pt-1">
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

        {/* Correspondants */}
        {corr &&
          (corr.notaire.notaire ||
            corr.notaire.telephone ||
            corr.banque.conseiller ||
            corr.banque.telephone) && (
            <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-3">
              <h2 className="text-base font-bold text-slate-900">Vos correspondants</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                {(corr.notaire.notaire || corr.notaire.telephone) && (
                  <div className="border rounded-xl p-3.5 bg-slate-50 space-y-1">
                    <div className="text-xs font-semibold uppercase text-slate-500">Notaire</div>
                    {corr.notaire.notaire && (
                      <div className="font-medium text-slate-900">{corr.notaire.notaire}</div>
                    )}
                    {corr.notaire.telephone && (
                      <div className="text-xs text-slate-600">{corr.notaire.telephone}</div>
                    )}
                  </div>
                )}

                {(corr.banque.conseiller || corr.banque.telephone) && (
                  <div className="border rounded-xl p-3.5 bg-slate-50 space-y-1">
                    <div className="text-xs font-semibold uppercase text-slate-500">Banque</div>
                    {corr.banque.conseiller && (
                      <div className="font-medium text-slate-900">{corr.banque.conseiller}</div>
                    )}
                    {corr.banque.telephone && (
                      <div className="text-xs text-slate-600">{corr.banque.telephone}</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
      </div>
    </div>
  );
}