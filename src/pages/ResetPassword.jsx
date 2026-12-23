import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function ResetPassword() {
  const navigate = useNavigate();

  const [nouveauMdp, setNouveauMdp] = useState('');
  const [confirmationMdp, setConfirmationMdp] = useState('');
  const [sessionPrete, setSessionPrete] = useState(false);
  const [verificationEnCours, setVerificationEnCours] = useState(true);
  const [saving, setSaving] = useState(false);
  const [erreur, setErreur] = useState('');
  const [succes, setSucces] = useState('');

  useEffect(() => {
    let actif = true;

    const verifierSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (actif && data?.session) {
        setSessionPrete(true);
      }
      if (actif) {
        setVerificationEnCours(false);
      }
    };

    verifierSession();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!actif) return;
      if (event === 'PASSWORD_RECOVERY' || session) {
        setSessionPrete(true);
        setVerificationEnCours(false);
      }
    });

    return () => {
      actif = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const handleEnregistrer = async (e) => {
    e.preventDefault();
    setErreur('');
    setSucces('');

    if (nouveauMdp.length < 8) {
      setErreur('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    if (nouveauMdp !== confirmationMdp) {
      setErreur('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setSaving(true);
    const { error } = await supabase.auth.updateUser({
      password: nouveauMdp,
      data: { doit_changer_mdp: false },
    });
    setSaving(false);

    if (error) {
      setErreur('Erreur lors de la mise à jour : ' + error.message);
      return;
    }

    setSucces('Votre mot de passe a bien été mis à jour. Redirection vers l’espace courtier...');
    setTimeout(() => {
      navigate('/dashboard', { replace: true });
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border shadow-sm p-6 space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Nouveau mot de passe</h1>

        {verificationEnCours ? (
          <p className="text-sm text-slate-500">Vérification du lien de réinitialisation...</p>
        ) : !sessionPrete ? (
          <div className="space-y-3">
            <p className="text-sm text-red-600">
              Lien invalide ou expiré. Demandez un nouveau lien depuis la page de connexion.
            </p>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800"
            >
              Retour à la connexion
            </button>
          </div>
        ) : (
          <form onSubmit={handleEnregistrer} className="space-y-3">
            {erreur && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {erreur}
              </div>
            )}

            {succes && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
                {succes}
              </div>
            )}

            <input
              type="password"
              required
              minLength={8}
              placeholder="Nouveau mot de passe (8 car. min.)"
              value={nouveauMdp}
              onChange={(e) => setNouveauMdp(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Confirmer le nouveau mot de passe"
              value={confirmationMdp}
              onChange={(e) => setConfirmationMdp(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full bg-blue-700 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-800 disabled:opacity-50"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer le mot de passe'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}