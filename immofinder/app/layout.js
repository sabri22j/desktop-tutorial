import 'leaflet/dist/leaflet.css';
import './globals.css';
import Link from 'next/link';
import { currentUser } from '@/lib/admin';
import Logo from '@/components/Logo';
import UserMenu from '@/components/UserMenu';

export const metadata = {
  title: 'ImmoFinder — recherche immobilière',
  description: 'Les meilleures opportunités immobilières, selon le prix, la localisation et les commodités.',
};

export default async function RootLayout({ children }) {
  const user = await currentUser();
  return (
    <html lang="fr">
      <body>
        <header className="topbar">
          <div className="wrap nav">
            <Link href="/" className="brand" aria-label="ImmoFinder, accueil">
              <Logo />
              <span>ImmoFinder</span>
            </Link>
            <nav className="navlinks">
              <Link href="/recherche">Rechercher</Link>
              <Link href="/publier">Publier</Link>
              {user?.role === 'admin' && <Link href="/admin">Administration</Link>}
              <UserMenu user={user ? { name: user.name, role: user.role } : null} />
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="footer">
          <div className="wrap">
            <p>Données de démonstration : annonces, photos et points d’intérêt fictifs. Les estimations de prix sont indicatives et ne constituent pas une évaluation.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
