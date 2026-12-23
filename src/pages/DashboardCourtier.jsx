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

  // États pour le changement de mot de passe
  const [doitChangerMdp, setDoitChangerMdp] = useState(false);
  const [nouveauMdp, setNouveauMdp] = useState('');
  const [confirmationMdp, setConfirmationMdp] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [mdpMessage, setMdpMessage] = useState('');
  const [mdpErreur, setMdpErreur] = useState('');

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

      setDoitChangerMdp(Boolean(userData.user.user_metadata?.doit_changer_mdp));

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
    return <div className="p-8 text-slate-600">Chargement de l'espace courtier...</div>;
  }

  const echeances = dossierActif
    ? calculerEcheances(dossierActif.date_reception_offre, dossierActif.date_signature_notaire)
    : null;

  const etapes = dossierActif ? normaliserEtapes(dossierActif.etapes_json) : [];
  const corr = dossierActif?.correspondants_json;

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900">Espace Courtier</h1>
          <div className="flex items-center gap-2">
            <a
              href="#changer-mot-de-passe"
              className="px-3 py-1.5 rounded-lg border bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Mot de passe
            </a>
            <button
              onClick={handleDeconnexion}
              className="px-3 py-1.5 rounded-lg border bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Déconnexion
            </button>
          </div>
        </div>

        {doitChangerMdp && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800 flex flex-wrap items-center justify-between gap-2">
            <span>
              Vous utilisez un mot de passe temporaire. Pensez à le personnaliser ci-dessous.
            </span>
            <a
              href="#changer-mot-de-passe"
              className="text-xs font-semibold underline hover:text-amber-950"
            >
              Modifier maintenant
            </a>
          </div>
        )}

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

                {/* Parcours en 16 étapes */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-slate-900">
                      Suivi du dossier ({etapes.length} étapes)
                    </h3>
                    <span className="text-xs text-slate-500">
                      {etapes.filter((e) => e.statut === 'valide').length} / {etapes.length} validées
                    </span>
                  </div>

                  {etapes.map((etape, index) => (
                    <div key={etape.id} className="border rounded-xl p-4 space-y-2.5 bg-white">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="font-medium text-sm text-slate-900">
                          <span className="text-xs font-semibold text-blue-700 mr-2">
                            Étape {index + 1} :
                          </span>
                          {etape.titre}
                        </div>

                        <select
                          value={etape.statut ?? ''}
                          onChange={(e) => setStatutEtape(etape.id, e.target.value)}
                          className="border rounded-lg px-2.5 py-1.5 text-xs font-medium bg-slate-50 self-start sm:self-auto"
                        >
                          <option value="">— Aucun statut —</option>
                          <option value="a_faire">À faire</option>
                          <option value="en_cours">En cours</option>
                          <option value="valide">Validé</option>
                        </select>
                      </div>

                      <div>
                        <input
                          type="text"
                          placeholder="Ajouter un commentaire pour cette étape (visible côté client)..."
                          value={etape.commentaire || ''}
                          onChange={(e) => setCommentaireEtape(etape.id, e.target.value)}
                          className="w-full border rounded-lg px-3 py-1.5 text-xs text-slate-700"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Correspondants */}
                <div className="border rounded-xl p-4 space-y-3">
                  <h3 className="font-semibold text-sm text-slate-900">
                    Correspondants (visible côté client)
                  </h3>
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
                              notaire: {
                                ...d.correspondants_json.notaire,
                                notaire: e.target.value,
                              },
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
                              notaire: {
                                ...d.correspondants_json.notaire,
                                telephone: e.target.value,
                              },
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
                              banque: {
                                ...d.correspondants_json.banque,
                                conseiller: e.target.value,
                              },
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
                              banque: {
                                ...d.correspondants_json.banque,
                                telephone: e.target.value,
                              },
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
                    placeholder="Information affichée sur l'espace de suivi client..."
                    value={dossierActif.note_courtier || ''}
                    onChange={(e) =>
                      mettreAJourLocal((d) => ({ ...d, note_courtier: e.target.value }))
                    }
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sécurité : changement de mot de passe */}
        <form
          id="changer-mot-de-passe"
          onSubmit={handleChangerMotDePasse}
          className="bg-white p-5 rounded-xl border shadow-sm space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-slate-900">Changer mon mot de passe</h2>
              <p className="text-xs text-slate-500">
                Recommandé dès votre première connexion si un mot de passe temporaire vous a été remis.
              </p>
            </div>
          </div>

          {mdpErreur && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {mdpErreur}
            </div>
          )}

          {mdpMessage && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
              {mdpMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="password"
              required
              minLength={8}
              placeholder="Nouveau mot de passe (8 car. min.)"
              value={nouveauMdp}
              onChange={(e) => setNouveauMdp(e.target.value)}
              className="border rounded-lg px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Confirmer le nouveau mot de passe"
              value={confirmationMdp}
              onChange={(e) => setConfirmationMdp(e.target.value)}
              className="border rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={updatingPassword}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50"
          >
            {updatingPassword ? 'Mise à jour...' : 'Mettre à jour le mot de passe'}
          </button>
        </form>
      </div>
    </div>
  );
}