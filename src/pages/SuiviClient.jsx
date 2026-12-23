import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { normaliserEtapes, normaliserCorrespondants } from '../lib/dossierSchema';
import { calculerEcheances, formatDateFr } from '../lib/delaisImmo';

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
      classes: 'bg-amber-50 text-amber-800 border-amber-200',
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

export default function SuiviClient() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [dossier, setDossier] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    let actif = true;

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

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6">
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

        <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">
            Étapes de votre dossier ({etapes.length})
          </h2>

          <div className="space-y-3">
            {etapes.map((etape, index) => {
              const badge = badgeStatut(etape.statut);
              return (
                <div
                  key={etape.id}
                  className="border rounded-xl p-4 space-y-2 bg-white"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="text-sm font-medium text-slate-900">
                      <span className="text-xs font-semibold text-blue-700 mr-2">
                        Étape {index + 1} :
                      </span>
                      {etape.titre}
                    </div>
                    {badge && (
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-full border self-start sm:self-auto shrink-0 ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                    )}
                  </div>

                  {etape.commentaire?.trim() && (
                    <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2">
                      <span className="font-semibold text-slate-800">Commentaire : </span>
                      {etape.commentaire}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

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