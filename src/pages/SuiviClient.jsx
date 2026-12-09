import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { normaliserEtapes, normaliserCorrespondants } from '../lib/dossierSchema';
import { calculerEcheances, formatDateFr } from '../lib/delaisImmo';

function badgeStatut(statut) {
  if (statut === 'valide') return { texte: 'Validé', cls: 'bg-emerald-100 text-emerald-800' };
  if (statut === 'en_cours') return { texte: 'En cours', cls: 'bg-blue-100 text-blue-800' };
  return { texte: 'À venir', cls: 'bg-slate-100 text-slate-600' };
}

function LigneEtat({ fait, label }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      <span>{fait ? '✅' : '⏳'}</span>
      <span className={fait ? 'text-slate-900 font-medium' : 'text-slate-600'}>{label}</span>
    </li>
  );
}

function DetailsEtape({ cleEtape, sec }) {
  if (cleEtape === 'montage' && sec.sousEtapes) {
    return (
      <ul className="space-y-1.5 pt-1">
        {Object.entries(sec.sousEtapes).map(([key, item]) => (
          <LigneEtat key={key} fait={Boolean(item.fait)} label={item.label} />
        ))}
      </ul>
    );
  }

  if (cleEtape === 'assurances') {
    const pret = sec.assurancePret || {};
    const biens = sec.assuranceBiens || {};
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        <div className="bg-slate-50 rounded-lg p-3 space-y-1.5">
          <div className="text-xs font-semibold text-slate-800">
            {pret.label || 'Assurance de prêt'}
          </div>
          <ul className="space-y-1">
            <LigneEtat fait={Boolean(pret.proposition)} label="Proposition remise" />
            <LigneEtat fait={Boolean(pret.adhesionSignee)} label="Adhésion signée" />
            <LigneEtat fait={Boolean(pret.accordAssureur)} label="Accord assureur" />
          </ul>
        </div>

        <div className="bg-slate-50 rounded-lg p-3 space-y-1.5">
          <div className="text-xs font-semibold text-slate-800">
            {biens.label || 'Assurance habitation'}
          </div>
          <ul className="space-y-1">
            <LigneEtat fait={Boolean(biens.proposition)} label="Proposition remise" />
            <LigneEtat fait={Boolean(biens.souscrite)} label="Contrat souscrit" />
            <LigneEtat fait={Boolean(biens.priseEffetSignature)} label="Effet à la signature" />
          </ul>
        </div>
      </div>
    );
  }

  if (cleEtape === 'offrePret') {
    return (
      <ul className="space-y-1.5 pt-1">
        <LigneEtat fait={Boolean(sec.offreEmise)} label="Offre émise par la banque" />
        <LigneEtat
          fait={Boolean(sec.conformiteConfirmee)}
          label="Délai 11j / conformité confirmée"
        />
      </ul>
    );
  }

  if (cleEtape === 'notaire') {
    return (
      <ul className="space-y-1.5 pt-1">
        <LigneEtat fait={Boolean(sec.appelFondsJ6Recu)} label="Appel de fonds reçu (J-6)" />
        <LigneEtat fait={Boolean(sec.apportJ4Effectue)} label="Apport versé au notaire (J-4)" />
      </ul>
    );
  }

  if (cleEtape === 'signature') {
    return (
      <ul className="space-y-1.5 pt-1">
        <LigneEtat fait={Boolean(sec.fondsDisponibles)} label="Fonds débloqués chez le notaire" />
        <LigneEtat fait={Boolean(sec.acteSigne)} label="Acte authentique signé" />
      </ul>
    );
  }

  return null;
}

export default function SuiviClient() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const charger = async () => {
      if (!token) {
        setError('Lien de suivi manquant.');
        return;
      }
      const { data: res, error: rpcError } = await supabase.rpc('lire_dossier_client', {
        p_token: token,
      });
      if (rpcError || !res) {
        setError('Dossier introuvable ou lien invalide.');
        return;
      }
      setData(res);
    };
    charger();
  }, [token]);

  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;
  if (!data) {
    return <div className="p-8 text-center text-slate-500">Chargement de votre projet...</div>;
  }

  const { dossier, cabinet } = data;
  const etapes = normaliserEtapes(dossier.etapes_json);
  const correspondants = normaliserCorrespondants(dossier.correspondants_json);
  const echeances = calculerEcheances(
    dossier.date_reception_offre,
    dossier.date_signature_notaire
  );
  const couleur = cabinet?.couleur_primaire || '#1D4ED8';

  const sectionsEntrees = [
    ['montage', etapes.montage],
    ['assurances', etapes.assurances],
    ['offrePret', etapes.offrePret],
    ['notaire', etapes.notaire],
    ['signature', etapes.signature],
  ];

  const nbValidees = sectionsEntrees.filter(([, s]) => s.statut === 'valide').length;
  const progressionPct = Math.round((nbValidees / sectionsEntrees.length) * 100);

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: couleur }}
            >
              {cabinet?.nom} • Dossier {dossier.reference_dossier}
            </span>
            <span className="text-xs font-semibold text-slate-600">
              Progression : {progressionPct}% ({nbValidees}/{sectionsEntrees.length} étapes validées)
            </span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900">
            Votre projet immobilier — {dossier.client_nom}
          </h1>

          {dossier.note_courtier && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
              <strong>Point de votre conseiller :</strong> {dossier.note_courtier}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border p-4 space-y-1">
            <div className="text-xs font-semibold uppercase text-slate-400">
              Offre de prêt & Délai Scrivener
            </div>
            <div className="text-sm font-semibold text-slate-900">
              {echeances.dateScrivener
                ? `Acceptation possible à partir du ${formatDateFr(echeances.dateScrivener)}`
                : 'En attente de la date de réception de l’offre'}
            </div>
            {echeances.dateValiditeOffre && (
              <div className="text-xs text-slate-500">
                Validité de l’offre (30 jours) : jusqu’au {formatDateFr(echeances.dateValiditeOffre)}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border p-4 space-y-1">
            <div className="text-xs font-semibold uppercase text-slate-400">
              Rétroplanning Notaire
            </div>
            <div className="text-sm font-semibold text-slate-900">
              {dossier.date_signature_notaire
                ? `Signature prévue le ${formatDateFr(
                    new Date(`${dossier.date_signature_notaire}T12:00:00`)
                  )}`
                : 'Date de signature à confirmer'}
            </div>
            {echeances.limiteApportJ4 && (
              <div className="text-xs text-slate-500">
                Appel de fonds (J-6 ouvrés) : {formatDateFr(echeances.limiteAppelFondsJ6)} • Apport
                (J-4 ouvrés) : {formatDateFr(echeances.limiteApportJ4)}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          {sectionsEntrees.map(([cleEtape, sec]) => {
            const badge = badgeStatut(sec.statut);
            return (
              <div key={cleEtape} className="bg-white rounded-xl border p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold text-slate-900">{sec.titre}</h2>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full ${badge.cls}`}
                  >
                    {badge.texte}
                  </span>
                </div>

                <DetailsEtape cleEtape={cleEtape} sec={sec} />
              </div>
            );
          })}
        </div>

        <div className="bg-white rounded-xl border p-5 space-y-2">
          <h2 className="font-bold text-slate-900">Vos correspondants</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-700">
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase">Notaire</div>
              <div>{correspondants.notaire.notaire || 'À renseigner'}</div>
              <div className="text-xs text-slate-500">{correspondants.notaire.telephone || ''}</div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase">
                Banque / Service crédit
              </div>
              <div>{correspondants.banque.conseiller || correspondants.banque.service}</div>
              <div className="text-xs text-slate-500">{correspondants.banque.telephone || ''}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}