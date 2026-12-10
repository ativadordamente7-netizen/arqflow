import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { ArrowRight, CheckCircle2, Mail, RefreshCw } from 'lucide-react';
import { auth } from '../lib/firebase';

type AuthMode = 'login' | 'register' | 'reset';

function mapAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha incorretos.';
    case 'auth/email-already-in-use':
      return 'Este e-mail já está cadastrado. Tente entrar ou recuperar sua senha.';
    case 'auth/weak-password':
      return 'A senha deve ter pelo menos 6 caracteres.';
    case 'auth/invalid-email':
      return 'Informe um endereço de e-mail válido.';
    case 'auth/popup-closed-by-user':
      return 'A janela de login do Google foi fechada antes da conclusão.';
    case 'auth/operation-not-allowed':
      return 'Login por e-mail/senha não habilitado no projeto Firebase. Entre com o Google abaixo ou ative o provedor E-mail/Senha no Console do Firebase (Authentication > Sign-in method).';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.';
    default:
      return error instanceof Error ? error.message : 'Não foi possível autenticar. Tente novamente.';
  }
}

export function EmailVerificationGate({
  user,
  onVerified,
}: {
  user: User;
  onVerified: () => void;
}) {
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [feedback, setFeedback] = useState('');

  const handleCheck = async () => {
    setChecking(true);
    setFeedback('');
    try {
      await user.reload();
      if (auth.currentUser?.emailVerified) {
        onVerified();
      } else {
        setFeedback('O e-mail ainda não foi confirmado. Verifique sua caixa de entrada e spam.');
      }
    } catch {
      setFeedback('Erro ao verificar status. Tente novamente.');
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setFeedback('');
    try {
      await sendEmailVerification(user);
      setFeedback('Novo link de confirmação enviado com sucesso.');
    } catch (err) {
      setFeedback(mapAuthError(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#E8E0D3] rounded-2xl p-8 shadow-[0_1px_3px_rgba(23,23,23,0.04)]">
        <div className="w-11 h-11 rounded-xl bg-[#F7F5F0] border border-[#E8E0D3] flex items-center justify-center mb-5">
          <Mail className="w-5 h-5 text-[#171717]" />
        </div>
        <h1 className="text-xl font-semibold text-[#171717] mb-2 tracking-tight">
          Confirme seu endereço de e-mail
        </h1>
        <p className="text-sm text-[#77736D] leading-relaxed mb-6">
          Enviamos um link de confirmação para <strong className="text-[#171717]">{user.email}</strong>.
          Confirme sua conta para acessar seus projetos com segurança.
        </p>

        {feedback && (
          <div className="mb-4 p-3.5 rounded-xl bg-[#F7F5F0] border border-[#E8E0D3] text-xs text-[#171717]">
            {feedback}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            onClick={handleCheck}
            disabled={checking}
            className="w-full h-11 px-4 flex items-center justify-center gap-2 text-sm font-medium text-white bg-[#171717] rounded-xl hover:bg-[#292929] disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Verificando...' : 'Já confirmei meu e-mail'}</span>
          </button>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="w-full h-11 px-4 text-sm font-medium text-[#171717] bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl hover:bg-[#E8E0D3]/45 disabled:opacity-50 transition-colors"
          >
            {resending ? 'Reenviando...' : 'Reenviar e-mail de confirmação'}
          </button>

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full h-10 text-xs font-medium text-[#77736D] hover:text-[#171717] transition-colors"
          >
            Sair e usar outra conta
          </button>
        </div>
      </div>
    </div>
  );
}

export function AuthView() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleGoogleSignIn = async () => {
    setError('');
    setSuccessMessage('');
    setGoogleLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Informe seu e-mail.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        if (!password) {
          setError('Informe sua senha.');
          setLoading(false);
          return;
        }
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      } else if (mode === 'register') {
        if (!name.trim()) {
          setError('Informe seu nome completo.');
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setError('A senha deve ter pelo menos 6 caracteres.');
          setLoading(false);
          return;
        }
        const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(credential.user, { displayName: name.trim() });
        await sendEmailVerification(credential.user);
      } else {
        await sendPasswordResetEmail(auth, cleanEmail);
        setSuccessMessage('Enviamos um e-mail com as instruções para redefinir sua senha.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Architectural Showcase (Desktop) */}
      <div className="hidden lg:block lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-[#E8E0D3]">
        <img
          src="/src/assets/images/studio_architecture_interior_1796909946924.jpg"
          alt="Estúdio de arquitetura minimalista com maquete em madeira e mesa em travertino"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#171717]/85 via-[#171717]/25 to-[#171717]/15" />

        <div className="relative z-10 h-full flex flex-col justify-between p-14 text-white">
          <div className="flex items-center gap-3">
            <span className="text-xl font-semibold tracking-tight">ARQFLOW</span>
            <span className="w-6 h-[1.5px] bg-[#B69A70]" aria-hidden="true" />
          </div>

          <div className="max-w-xl space-y-4">
            <div className="w-10 h-[2px] bg-[#B69A70]" aria-hidden="true" />
            <h1 className="text-4xl font-semibold tracking-[-0.02em] leading-[1.12]">
              Projetos organizados. Clientes sempre atualizados.
            </h1>
            <p className="text-base text-white/85 leading-relaxed">
              Centralize obras, galerias fotográficas por data, prazos e links exclusivos de acompanhamento com apresentação sob medida para o seu escritório.
            </p>
          </div>
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 bg-[#F7F5F0]">
        <div className="w-full max-w-md mx-auto">
          <div className="lg:hidden mb-8 flex items-center gap-2.5">
            <span className="text-xl font-semibold tracking-tight text-[#171717]">ARQFLOW</span>
            <span className="w-5 h-[1.5px] bg-[#B69A70]" aria-hidden="true" />
          </div>

          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#171717] tracking-[-0.02em]">
              {mode === 'login' && 'Acesse seu escritório'}
              {mode === 'register' && 'Crie sua conta no ARQFLOW'}
              {mode === 'reset' && 'Recuperar senha'}
            </h2>
            <p className="text-sm text-[#77736D] mt-2 leading-relaxed">
              {mode === 'login' && 'Entre para gerenciar projetos, galerias fotográficas e links para clientes.'}
              {mode === 'register' && 'Organize seus projetos residenciais e comerciais em um só lugar.'}
              {mode === 'reset' && 'Informe seu e-mail cadastrado para receber o link de redefinição.'}
            </p>
          </div>

          {mode !== 'reset' && (
            <>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || loading}
                className="w-full h-12 px-4 flex items-center justify-center gap-3 bg-white border border-[#E8E0D3] rounded-xl text-sm font-medium text-[#171717] hover:border-[#B69A70] hover:bg-white shadow-[0_1px_2px_rgba(23,23,23,0.03)] disabled:opacity-50 transition-all duration-150"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>{googleLoading ? 'Conectando...' : 'Continuar com Google'}</span>
              </button>

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[#E8E0D3]" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="px-3 bg-[#F7F5F0] text-[#77736D]">ou com e-mail e senha</span>
                </div>
              </div>
            </>
          )}

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] leading-relaxed">
              {error}
            </div>
          )}

          {successMessage && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534] flex items-start gap-2.5 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#77736D] mb-1.5">
                  Nome completo
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Rafael Mendes"
                  className="w-full h-11 px-3.5 text-sm bg-white border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717] transition-colors"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#77736D] mb-1.5">
                E-mail profissional
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@escritorio.com.br"
                className="w-full h-11 px-3.5 text-sm bg-white border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717] transition-colors"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#77736D]">Senha</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setError('');
                        setSuccessMessage('');
                      }}
                      className="text-xs text-[#77736D] hover:text-[#171717] underline underline-offset-2"
                    >
                      Esqueci minha senha
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full h-11 px-3.5 text-sm bg-white border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717] transition-colors"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full h-12 px-4 flex items-center justify-center gap-2 text-sm font-medium text-white bg-[#171717] rounded-xl hover:bg-[#292929] disabled:opacity-50 transition-colors"
            >
              <span>
                {loading
                  ? 'Aguarde...'
                  : mode === 'login'
                    ? 'Entrar'
                    : mode === 'register'
                      ? 'Criar conta'
                      : 'Enviar link de recuperação'}
              </span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#E8E0D3] text-center text-sm text-[#77736D]">
            {mode === 'login' && (
              <>
                Ainda não tem conta?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setSuccessMessage('');
                  }}
                  className="font-medium text-[#171717] hover:underline underline-offset-2"
                >
                  Cadastre-se
                </button>
              </>
            )}
            {mode === 'register' && (
              <>
                Já possui conta?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setSuccessMessage('');
                  }}
                  className="font-medium text-[#171717] hover:underline underline-offset-2"
                >
                  Entrar
                </button>
              </>
            )}
            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setSuccessMessage('');
                }}
                className="font-medium text-[#171717] hover:underline underline-offset-2"
              >
                Voltar para o login
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
