import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, CalendarCheck2, Check, GraduationCap, LockKeyhole } from 'lucide-react';
import { useAuth } from '../auth';
import { ErrorNotice, Field } from '../components/ui';
const schema = z.object({ username: z.string().trim().min(1, 'Enter your username.'), password: z.string().min(1, 'Enter your password.') });
type Values = z.infer<typeof schema>;
export function LoginPage() {
  const auth = useAuth(); const navigate = useNavigate(); const [error, setError] = useState<unknown>();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });
  if (auth.user) return <Navigate replace to={auth.user.role === 'STAFF' ? '/my-duties' : '/'} />;
  const submit = handleSubmit(async data => { setError(undefined); try { const user = await auth.login(data.username, data.password); navigate(user.role === 'STAFF' ? '/my-duties' : '/', { replace: true }); } catch (e) { setError(e); } });
  return <div className="login-page"><section className="login-story"><div className="brand"><span className="brand-mark"><GraduationCap /></span><div>Exam Duties<small>ACADEMIC OPERATIONS</small></div></div><div className="login-story-body"><span className="pill light"><CalendarCheck2 size={14} /> A considered approach to exam season</span><h1>Every duty.<br /> A clear plan.</h1><p>Bring people, rooms, and exam schedules together in one dependable workspace.</p><div className="login-promises">{['Fair, availability-aware allocation', 'A complete publication history', 'The latest duties, always in view'].map(text => <div key={text}><Check size={16} />{text}</div>)}</div><div className="login-art" aria-hidden="true"><div className="art-label">EXAM SEASON / AT A GLANCE</div><div className="art-schedule"><span /><span /><span /><span /><span /><span /><span /><span /><span /></div><div className="art-caption"><span className="status-dot" /> A little more clarity. A lot less paperwork.</div></div></div><footer>Purpose-built for your department.</footer></section><section className="login-form-wrap"><div className="login-form"><span className="login-lock"><LockKeyhole size={23} /></span><div className="eyebrow">YOUR DEPARTMENT WORKSPACE</div><h2>Welcome back</h2><p>Sign in to manage exams or view your assigned duties.</p><ErrorNotice error={error} /><form onSubmit={submit} noValidate><Field label="Username" error={errors.username?.message}><input autoComplete="username" placeholder="Enter your username" {...register('username')} /></Field><Field label="Password" error={errors.password?.message}><input autoComplete="current-password" type="password" placeholder="Enter your password" {...register('password')} /></Field><button className="button primary full" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Signing in…' : 'Sign in'}<ArrowRight size={17} /></button></form><div className="login-help"><LockKeyhole size={15} /><span>Accounts are provided by your exam coordinator.<br />Contact your department if you need access.</span></div></div><footer>All schedule times are displayed in Pakistan Standard Time.</footer></section></div>;
}
