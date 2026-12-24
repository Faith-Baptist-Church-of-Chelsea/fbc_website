import { LoginForm } from '@/components/updates/Forms.js';

export default function Login() {
  return (
    <div className="login">
      <div className="top"><img src="/images/logo-header.png" alt="Faith Baptist Church" style={{ height: 44 }} /></div>
      <h1>Church <span>Updates</span></h1>
      <LoginForm />
    </div>
  );
}
