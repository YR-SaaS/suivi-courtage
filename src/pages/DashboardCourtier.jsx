import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import {
  ETAPES_DEFAUT,
  CORRESPONDANTS_DEFAUT,
  normaliserEtapes,
  normaliserCorrespondants,
} from '../lib/dossierSchema';
import { calculerEcheances, formatDateFr } from '../lib/delaisImmo';

export default function DashboardCourtier() {
  const navigate = useNavigate();

  const [cabinetId, setCabinetId] = useState(null);
  const [dossiers, setDossiers] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [recherche, setRecherche] = useState('');
  const [clientNom, setClientNom] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [messageErreur, setMessageErreur] = useState('');
  const [messageSucces, setMessageSucces] = useState('');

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
      etapes_json: normaliserEtapes(d.etapes_json),
      correspondants_json: normaliserCorrespondants(d.correspondants_json),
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

  const dossiersFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();
    if (!terme) return dossiers;
    return dossiers.filter(
      (d) =>
        (d.client_nom || '').toLowerCase().includes(terme) ||
        (d.reference_dossier || '').toLowerCase().includes(terme) ||
        (d.client_email || '').toLowerCase().includes(terme)
    );
  }, [dossiers, recherche]);

  const dossierActif = dossiers.find((d) => d.id === selectedId) || null;

  const mettreAJourLocal = (updaterFn) => {
    if (!dossierActif) return;
    setMessageSucces('');
    setDossiers((prev) =>
      prev.map((d) => (d.id === dossierActif.id ? updaterFn(d) : d))
    );
  };

  const setStatutEtape = (cleEtape, nouveauStatut) => {
    mettreAJourLocal((d) => ({
      ...d,
      etapes_json: {
        ...d.etapes_json,
        [cleEtape]: {
          ...d.etapes_json[cleEtape],
          statut: nouveauStatut,
        },
      },
    }));
  };

  const sauvegarderDossier = async () => {
    if (!dossierActif) return;
    setSaving(true);
    setMessageErreur('');
    setMessageSucces('');

    const { error } = await supabase
      .from('dossiers')
      .update({
        date_reception_offre: dossierActif.date_reception_offre || null,
        date_signature_notaire: dossierActif.date_signature_notaire || null,
        etapes_json: dossierActif.etapes_json,
        correspondants_json: dossierActif.correspondants_json,
        note_courtier: dossierActif.note_courtier || '',
      })
      .eq('id', dossierActif.id);

    setSaving(false);
    if (error) {
      setMessageErreur('Erreur lors de la sauvegarde : ' + error.message);
      return;
    }

    setMessageSucces('Dossier enregistré.');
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
      await chargerDossiers(cabinetId, created.id);
      setMessageSucces('Nouveau dossier créé.');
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
    alert('Lien client copié : ' + url);
  };

  const handleDeconnexion = async () => {
    await supabase.auth.signOut();
    navigate('/login', { replace: true });
  };

  if (loading) {
    return <div className="p-8 text-slate-600">Chargement de l'espace courtier...</div>;
  }

  const echeances = dossierActif
    ? calculerEcheances(dossierActif.date_reception_offre, dossierActif.date_signature_notaire)
    : null;

  const etapes = dossierActif?.etapes_json;
  const corr = dossierActif?.correspondants_json;

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900">Espace Courtier</h1>
          <button
            onClick={handleDeconnexion}
            className="px-3 py-1.5 rounded-lg border bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Déconnexion
          </button>
        </div>

        {messageErreur && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {messageErreur}
          </div>
        )}

        {messageSucces && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
            {messageSucces}
          </div>
        )}

        <form
          onSubmit={creerDossier}
          className="bg-white p-4 rounded-xl border shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3"
        >
          <input
            type="text"
            placeholder="Référence (ex. DOS-2026-001)"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Nom du client"
            value={clientNom}
            onChange={(e) => setClientNom(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email du client"
            value={clientEmail}
            onChange={(e) => setClientEmail(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="bg-blue-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-blue-800"
          >
            + Créer le dossier
          </button>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Colonne gauche : recherche + liste des dossiers */}
          <div className="lg:col-span-4 space-y-3">
            <div className="bg-white p-3 rounded-xl border shadow-sm space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Rechercher par client ou référence..."
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
                {recherche && (
                  <button
                    type="button"
                    onClick={() => setRecherche('')}
                    className="px-2.5 py-2 rounded-lg border text-xs text-slate-600 hover:bg-slate-50"
                  >
                    Effacer
                  </button>
                )}
              </div>
              <div className="text-xs text-slate-500">
                {dossiersFiltres.length} dossier{dossiersFiltres.length > 1 ? 's' : ''} affiché
                {dossiersFiltres.length > 1 ? 's' : ''}
                {recherche ? ` sur ${dossiers.length}` : ''}
              </div>
            </div>

            <div className="space-y-2">
              {dossiersFiltres.length === 0 ? (
                <div className="bg-white p-4 rounded-xl border text-sm text-slate-500">
                  {recherche
                    ? 'Aucun dossier ne correspond à cette recherche.'
                    : 'Aucun dossier pour le moment.'}
                </div>
              ) : (
                dossiersFiltres.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => {
                      setSelectedId(d.id);
                      setMessageSucces('');
                    }}
                    className={`w-full text-left p-4 rounded-xl border transition ${
                      d.id === selectedId
                        ? 'bg-blue-50 border-blue-500'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-semibold text-blue-700">{d.reference_dossier}</div>
                    <div className="font-semibold text-slate-900">{d.client_nom}</div>
                    <div className="text-xs text-slate-500">{d.client_email}</div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Colonne droite : détail du dossier actif */}
          <div className="lg:col-span-8">
            {!dossierActif ? (
              <div className="bg-white p-8 rounded-xl border text-slate-500">
                Créez ou sélectionnez un dossier pour commencer.
              </div>
            ) : (
              <div className="bg-white p-6 rounded-xl border shadow-sm space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{dossierActif.client_nom}</h2>
                    <p className="text-xs text-slate-500">Réf. {dossierActif.reference_dossier}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copierLienClient(dossierActif.access_token)}
                      className="px-3 py-2 rounded-lg border text-xs font-medium hover:bg-slate-50"
                    >
                      Copier lien client
                    </button>
                    <button
                      type="button"
                      onClick={supprimerDossier}
                      disabled={deleting}
                      className="px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-medium hover:bg-red-100 disabled:opacity-50"
                    >
                      {deleting ? 'Suppression...' : 'Supprimer'}
                    </button>
                    <button
                      type="button"
                      onClick={sauvegarderDossier}
                      disabled={saving}
                      className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 disabled:opacity-50"
                    >
                      {saving ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                  </div>
                </div>

                {/* Dates clés */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Réception offre de prêt
                    </label>
                    <input
                      type="date"
                      value={dossierActif.date_reception_offre || ''}
                      onChange={(e) =>
                        mettreAJourLocal((d) => ({ ...d, date_reception_offre: e.target.value }))
                      }
                      className="w-full border rounded-lg px-3 py-2 text-sm"
                    />
                    {echeances?.dateScrivener && (
                      <p className="text-xs text-blue-700 mt-1">
                        Scrivener (+11j) : {formatDateFr(echeances.dateScrivener)} • Fin validité (30j) :{' '}
                        {formatDateFr(echeances.dateValiditeOffre)}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Signature chez le notaire
                    </label>
                    <input
                      type="date"
                      value={dossierActif.date_signature_notaire || ''}
                      onChange={(e) =>
                        mettreAJourLocal((d) => ({ ...d, date_signature_notaire: e.target.value }))
                      }
                      className="w-full border rounded-lg px-3 py-2 text-sm"
                    />
                    {echeances?.limiteApportJ4 && (
                      <p className="text-xs text-slate-600 mt-1">
                        Appel de fonds (J-6 ouvrés) : {formatDateFr(echeances.limiteAppelFondsJ6)} • Apport (J-4 ouvrés) :{' '}
                        {formatDateFr(echeances.limiteApportJ4)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Étape 1 : Montage */}
                <div className="border rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">{etapes.montage.titre}</h3>
                    <select
                      value={etapes.montage.statut}
                      onChange={(e) => setStatutEtape('montage', e.target.value)}
                      className="border rounded px-2 py-1 text-xs"
                    >
                      <option value="a_faire">À faire</option>
                      <option value="en_cours">En cours</option>
                      <option value="valide">Validé</option>
                    </select>
                  </div>

                  {Object.entries(etapes.montage.sousEtapes).map(([key, item]) => (
                    <label key={key} className="flex items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={Boolean(item.fait)}
                        onChange={(e) =>
                          mettreAJourLocal((d) => ({
                            ...d,
                            etapes_json: {
                              ...d.etapes_json,
                              montage: {
                                ...d.etapes_json.montage,
                                sousEtapes: {
                                  ...d.etapes_json.montage.sousEtapes,
                                  [key]: { ...item, fait: e.target.checked },
                                },
                              },
                            },
                          }))
                        }
                      />
                      {item.label}
                    </label>
                  ))}
                </div>

                {/* Étape 2 : Assurances */}
                <div className="border rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">{etapes.assurances.titre}</h3>
                    <select
                      value={etapes.assurances.statut}
                      onChange={(e) => setStatutEtape('assurances', e.target.value)}
                      className="border rounded px-2 py-1 text-xs"
                    >
                      <option value="a_faire">À faire</option>
                      <option value="en_cours">En cours</option>
                      <option value="valide">Validé</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-slate-700">
                    <div className="space-y-2 bg-slate-50 p-3 rounded-lg">
                      <div className="font-medium text-slate-900">
                        {etapes.assurances.assurancePret.label}
                      </div>
                      {[
                        ['proposition', 'Proposition remise'],
                        ['adhesionSignee', 'Adhésion signée'],
                        ['accordAssureur', 'Accord assureur'],
                      ].map(([champ, libelle]) => (
                        <label key={champ} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={Boolean(etapes.assurances.assurancePret[champ])}
                            onChange={(e) =>
                              mettreAJourLocal((d) => ({
                                ...d,
                                etapes_json: {
                                  ...d.etapes_json,
                                  assurances: {
                                    ...d.etapes_json.assurances,
                                    assurancePret: {
                                      ...d.etapes_json.assurances.assurancePret,
                                      [champ]: e.target.checked,
                                    },
                                  },
                                },
                              }))
                            }
                          />
                          {libelle}
                        </label>
                      ))}
                    </div>

                    <div className="space-y-2 bg-slate-50 p-3 rounded-lg">
                      <div className="font-medium text-slate-900">
                        {etapes.assurances.assuranceBiens.label}
                      </div>
                      {[
                        ['proposition', 'Proposition remise'],
                        ['souscrite', 'Contrat souscrit'],
                        ['priseEffetSignature', 'Effet à la signature'],
                      ].map(([champ, libelle]) => (
                        <label key={champ} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={Boolean(etapes.assurances.assuranceBiens[champ])}
                            onChange={(e) =>
                              mettreAJourLocal((d) => ({
                                ...d,
                                etapes_json: {
                                  ...d.etapes_json,
                                  assurances: {
                                    ...d.etapes_json.assurances,
                                    assuranceBiens: {
                                      ...d.etapes_json.assurances.assuranceBiens,
                                      [champ]: e.target.checked,
                                    },
                                  },
                                },
                              }))
                            }
                          />
                          {libelle}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Étape 3 : Offre de prêt (Loi Scrivener) */}
                <div className="border rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">{etapes.offrePret.titre}</h3>
                    <select
                      value={etapes.offrePret.statut}
                      onChange={(e) => setStatutEtape('offrePret', e.target.value)}
                      className="border rounded px-2 py-1 text-xs"
                    >
                      <option value="a_faire">À faire</option>
                      <option value="en_cours">En cours</option>
                      <option value="valide">Validé</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-6 text-sm text-slate-700">
                    {[
                      ['offreEmise', 'Offre émise par la banque'],
                      ['conformiteConfirmee', 'Délai 11j / conformité confirmée'],
                    ].map(([champ, libelle]) => (
                      <label key={champ} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(etapes.offrePret[champ])}
                          onChange={(e) =>
                            mettreAJourLocal((d) => ({
                              ...d,
                              etapes_json: {
                                ...d.etapes_json,
                                offrePret: {
                                  ...d.etapes_json.offrePret,
                                  [champ]: e.target.checked,
                                },
                              },
                            }))
                          }
                        />
                        {libelle}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Étape 4 : Préparation notaire */}
                <div className="border rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">{etapes.notaire.titre}</h3>
                    <select
                      value={etapes.notaire.statut}
                      onChange={(e) => setStatutEtape('notaire', e.target.value)}
                      className="border rounded px-2 py-1 text-xs"
                    >
                      <option value="a_faire">À faire</option>
                      <option value="en_cours">En cours</option>
                      <option value="valide">Validé</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-6 text-sm text-slate-700">
                    {[
                      ['appelFondsJ6Recu', 'Appel de fonds reçu (J-6)'],
                      ['apportJ4Effectue', 'Apport versé au notaire (J-4)'],
                    ].map(([champ, libelle]) => (
                      <label key={champ} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(etapes.notaire[champ])}
                          onChange={(e) =>
                            mettreAJourLocal((d) => ({
                              ...d,
                              etapes_json: {
                                ...d.etapes_json,
                                notaire: {
                                  ...d.etapes_json.notaire,
                                  [champ]: e.target.checked,
                                },
                              },
                            }))
                          }
                        />
                        {libelle}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Étape 5 : Déblocage des fonds et signature */}
                <div className="border rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">{etapes.signature.titre}</h3>
                    <select
                      value={etapes.signature.statut}
                      onChange={(e) => setStatutEtape('signature', e.target.value)}
                      className="border rounded px-2 py-1 text-xs"
                    >
                      <option value="a_faire">À faire</option>
                      <option value="en_cours">En cours</option>
                      <option value="valide">Validé</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-6 text-sm text-slate-700">
                    {[
                      ['fondsDisponibles', 'Fonds débloqués chez le notaire'],
                      ['acteSigne', 'Acte authentique signé'],
                    ].map(([champ, libelle]) => (
                      <label key={champ} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(etapes.signature[champ])}
                          onChange={(e) =>
                            mettreAJourLocal((d) => ({
                              ...d,
                              etapes_json: {
                                ...d.etapes_json,
                                signature: {
                                  ...d.etapes_json.signature,
                                  [champ]: e.target.checked,
                                },
                              },
                            }))
                          }
                        />
                        {libelle}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Correspondants */}
                <div className="border rounded-xl p-4 space-y-3">
                  <h3 className="font-semibold text-sm text-slate-900">Correspondants (visible côté client)</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-500 uppercase">Notaire</div>
                      <input
                        type="text"
                        placeholder="Nom du notaire / étude"
                        value={corr.notaire.notaire || ''}
                        onChange={(e) =>
                          mettreAJourLocal((d) => ({
                            ...d,
                            correspondants_json: {
                              ...d.correspondants_json,
                              notaire: { ...d.correspondants_json.notaire, notaire: e.target.value },
                            },
                          }))
                        }
                        className="w-full border rounded px-2.5 py-1.5 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Téléphone notaire"
                        value={corr.notaire.telephone || ''}
                        onChange={(e) =>
                          mettreAJourLocal((d) => ({
                            ...d,
                            correspondants_json: {
                              ...d.correspondants_json,
                              notaire: { ...d.correspondants_json.notaire, telephone: e.target.value },
                            },
                          }))
                        }
                        className="w-full border rounded px-2.5 py-1.5 text-sm"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-500 uppercase">Banque</div>
                      <input
                        type="text"
                        placeholder="Nom du conseiller banque"
                        value={corr.banque.conseiller || ''}
                        onChange={(e) =>
                          mettreAJourLocal((d) => ({
                            ...d,
                            correspondants_json: {
                              ...d.correspondants_json,
                              banque: { ...d.correspondants_json.banque, conseiller: e.target.value },
                            },
                          }))
                        }
                        className="w-full border rounded px-2.5 py-1.5 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Téléphone banque"
                        value={corr.banque.telephone || ''}
                        onChange={(e) =>
                          mettreAJourLocal((d) => ({
                            ...d,
                            correspondants_json: {
                              ...d.correspondants_json,
                              banque: { ...d.correspondants_json.banque, telephone: e.target.value },
                            },
                          }))
                        }
                        className="w-full border rounded px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Note client */}
                <div className="border rounded-xl p-4 space-y-2">
                  <h3 className="font-semibold text-sm text-slate-900">Message / Note au client</h3>
                  <textarea
                    rows={3}
                    value={dossierActif.note_courtier || ''}
                    onChange={(e) =>
                      mettreAJourLocal((d) => ({ ...d, note_courtier: e.target.value }))
                    }
                    className="w-full border rounded px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}