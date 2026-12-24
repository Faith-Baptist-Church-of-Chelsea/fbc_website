import './updates.css';

export const metadata = { title: 'Church Updates', robots: { index: false, follow: false } };

export default function UpdatesLayout({ children }) {
  return <div className="updates">{children}</div>;
}
