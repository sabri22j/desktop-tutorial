import Link from 'next/link';
import PublishForm from '@/components/PublishForm';
import { currentUser } from '@/lib/admin';
import { CITIES } from '@/lib/data/cities';

export default async function Publier() {
  const user = await currentUser();
  if (!user) {
    return (
      <section className="wrap page narrow">
        <h1 className="h2">Publier une annonce</h1>
        <p className="notice">Connectez-vous pour publier une annonce gratuitement.</p>
        <p><Link href="/connexion" className="btn primary">Se connecter</Link></p>
      </section>
    );
  }
  return (
    <section className="wrap page narrow">
      <h1 className="h2">Publier une annonce gratuite</h1>
      <p className="muted">Votre annonce apparaît dans les résultats de recherche avec sa valeur d’emplacement. Villes couvertes : {CITIES.map((c) => c.name).join(', ')}.</p>
      <p className="notice">Démonstration : les annonces publiées sont conservées en mémoire et disparaissent au redémarrage du serveur. Les photos sont des illustrations.</p>
      <PublishForm />
    </section>
  );
}
