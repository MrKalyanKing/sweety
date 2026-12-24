import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Input } from '../../../shared/components/Input';
import { Button } from '../../../shared/components/Button';
import { ErrorBanner } from '../../../shared/components/Feedback';
import { loginSchema, registerSchema } from '../schemas/authSchema';
import { useAuth } from '../hooks/useAuth';
import { apiErrorMessage } from '../../../lib/axios';
export function AuthForm({ registerMode = false }: { registerMode?: boolean }) {
  const [name, setName] = useState(''),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [errors, setErrors] = useState<Record<string, string>>({}),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    const result = (registerMode ? registerSchema : loginSchema).safeParse({
      name,
      email,
      password,
    });
    if (!result.success) {
      setErrors(
        Object.fromEntries(
          result.error.issues.map((issue) => [String(issue.path[0]), issue.message])
        )
      );
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      if (registerMode) await register(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
      navigate('/readings', { replace: true });
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="auth-form" onSubmit={submit} noValidate>
      <div className="eyebrow">Your health journal</div>
      <h1>{registerMode ? 'Start your journal.' : 'Welcome back.'}</h1>
      <p className="muted">
        {registerMode ? 'A little awareness goes a long way.' : 'Take a moment to track your day.'}
      </p>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {registerMode && (
        <Input
          label="Full name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
      )}
      <Input
        label="Email address"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email}
      />
      <Input
        label="Password"
        type="password"
        autoComplete={registerMode ? 'new-password' : 'current-password'}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password}
      />
      <Button type="submit" busy={busy}>
        {registerMode ? 'Create account' : 'Sign in'} <span aria-hidden="true">→</span>
      </Button>
      <p className="auth-switch">
        {registerMode ? 'Already have an account?' : 'New to Sweety?'}{' '}
        <Link to={registerMode ? '/login' : '/register'}>
          {registerMode ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </form>
  );
}
