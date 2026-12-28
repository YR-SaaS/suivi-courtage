import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const destination = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [erreur, setErreur] = useState('');
  const [infoReset, setInfoReset] = useState('');

  const handleConnexion = async (e) => {
    e.preventDefault();
    setErreur('');
    setInfoReset('');
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setLoading(false);
    if (error) {
      setErreur('Identifiants invalides ou compte non confirmé.');
      return;
    }

    navigate(destination, { replace: true });
  };

  const handleMotDePasseOublie = async () => {
    setErreur('');
    setInfoReset('');

    if (!email.trim()) {
      setErreur('Saisissez votre adresse e-mail puis cliquez sur "Mot de passe oublié ?".');
      return;
    }

    setResetLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setResetLoading(false);

    if (error) {
      setErreur("Impossible d'envoyer l'e-mail de réinitialisation : " + error.message);
      return;
    }

    setInfoReset(
      'Si un compte existe avec cet e-mail, un lien de réinitialisation vient d’être envoyé.'
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border shadow-sm p-6 space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Connexion Courtier</h1>
          <p className="text-xs text-slate-500 mt-1">
            Accédez à votre espace de suivi des dossiers de financement.
          </p>
        </div>

        {erreur && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {erreur}
          </div>
        )}

        {infoReset && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
            {infoReset}
          </div>
        )}

        <form onSubmit={handleConnexion} className="space-y-3">
          <input
            type="email"
            required
            placeholder="Adresse e-mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            placeholder="Mot de passe"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-700 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-800 disabled:opacity-50"
          >
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>

        <div className="pt-1 text-right">
          <button
            type="button"
            onClick={handleMotDePasseOublie}
            disabled={resetLoading}
            className="text-xs font-medium text-blue-700 hover:underline disabled:opacity-50"
          >
            {resetLoading ? 'Envoi en cours...' : 'Mot de passe oublié ?'}
          </button>
        </div>
      </div>
    </div>
  );
}